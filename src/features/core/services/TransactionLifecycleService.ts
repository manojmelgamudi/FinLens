import { v4 as uuidv4 } from "uuid";
import { db, getDbUserId } from "@/src/features/core/db/db";
import {
  AuditLogEntry,
  DebtRepayment,
  Investment,
  InvestmentStatus,
  LifecycleActionType,
  Loan,
  LoanStatus,
  ModuleIdentifier,
  NotificationRecord,
  PaymentHistoryEntry,
  PersonAgreement,
  PersonRepayment,
  RecurringItem,
  RecurringOccurrence,
  RecurringStatus,
  RepaymentKind,
  SavingsContribution,
  SavingsGoal,
  SavingsGoalStatus,
  Transaction,
} from "@/src/features/core/types/types";
import { EventBus } from "@/src/features/core/services/EventBus";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { validateCompletedTransactionDate } from "@/src/features/core/utils/date-policy";
import { FinancialEngine, round2 } from "@/src/features/core/utils/FinancialEngine";
import {
  analyzeRepayment,
  agreementToRepaymentTerms,
  loanToRepaymentTerms,
} from "@/src/features/core/utils/RepaymentEngine";
import {
  calculateNextDueDate,
  computeOccurrenceStatus,
  resolveOccurrenceDeadline,
} from "@/src/features/recurring/services/RecurringOccurrenceService";

export interface LifecycleResult<T = any> {
  success: boolean;
  deduplicated?: boolean;
  recordId: string;
  module: ModuleIdentifier;
  action: LifecycleActionType;
  previousStatus?: string;
  newStatus?: string;
  paymentId?: string;
  remainingAmount?: number;
  paidAmount?: number;
  data?: T;
}

export interface ArchiveSafetyCheck {
  hasActiveObligation: boolean;
  outstandingAmount: number;
  reason?: string;
}

export interface RecordPaymentInput {
  module: ModuleIdentifier;
  recordId: string;
  recordType?: "occurrence" | "template" | "agreement" | "debt" | "transaction" | "goal" | "investment";
  amount: number;
  date: string;
  note?: string;
  receiptUrl?: string;
  paymentKind?: RepaymentKind;
  principalAmount?: number;
  interestAmount?: number;
  monthIndex?: number;
  contributionKind?: "contribution" | "withdrawal";
  customFields?: Record<string, any>;
  idempotencyKey?: string;
  isPartialIntent?: boolean;
}

export interface ArchiveInput {
  module: ModuleIdentifier;
  recordId: string;
  recordType?: "occurrence" | "template" | "agreement" | "debt" | "transaction" | "goal" | "investment" | "person" | "group" | "budget";
  allowActiveArchive?: boolean;
  idempotencyKey?: string;
}

const inFlightOperations = new Map<string, Promise<LifecycleResult>>();

async function triggerReminderSyncSafe(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const mod = await import("@/src/features/notifications/services/PaymentReminderSync");
    await mod.PaymentReminderSync.syncUpcomingPaymentReminders();
  } catch (err) {
    console.warn("[TransactionLifecycleService] Reminder sync warning:", err);
  }
}

function resolveTxStatus(tx: Transaction): string {
  if (tx.isArchived) return "archived";
  if (tx.status) return tx.status;
  return tx.isPending ? "pending" : "completed";
}

function computeNormalizedSplit(
  amount: number,
  paymentKind: RepaymentKind,
  principalAmount?: number,
  interestAmount?: number,
): { principal: number; interest: number } {
  const amt = round2(Math.max(0, amount));
  let principal = round2(Math.max(0, principalAmount ?? 0));
  let interest = round2(Math.max(0, interestAmount ?? 0));

  if (paymentKind === "interest_only") {
    return { principal: 0, interest: amt };
  }

  if (paymentKind === "principal_and_interest") {
    if (principalAmount === undefined) {
      principal = round2(Math.max(0, amt - interest));
    }
    if (Math.abs(principal + interest - amt) > 0.02) {
      throw new Error("Principal and interest split must equal payment amount");
    }
    return { principal, interest };
  }

  if (principalAmount === undefined && interestAmount === undefined) {
    return { principal: amt, interest: 0 };
  }
  return { principal, interest };
}

async function runWithIdempotency<T>(
  module: ModuleIdentifier,
  recordId: string,
  action: LifecycleActionType,
  idempotencyKey: string | undefined,
  tables: any[],
  executor: (now: number, uid: string, effKey?: string) => Promise<LifecycleResult<T>>,
): Promise<LifecycleResult<T>> {
  const lockKey = idempotencyKey
    ? `idem:${idempotencyKey}`
    : `op:${module}:${recordId}:${action}`;

  if (idempotencyKey && inFlightOperations.has(lockKey)) {
    return inFlightOperations.get(lockKey)!;
  }

  const runPromise = (async () => {
    const now = Date.now();
    const uid = getDbUserId();
    const allTables = Array.from(
      new Set([
        ...tables,
        db.auditLogs,
        db.idempotencyRecords,
        db.notificationRecords,
      ]),
    );

    const result = await db.transaction("rw", allTables, async () => {
      if (idempotencyKey) {
        const existingIdem = await db.idempotencyRecords.get(idempotencyKey);
        if (existingIdem && existingIdem.status === "completed") {
          const parsed = existingIdem.resultJson
            ? JSON.parse(existingIdem.resultJson)
            : null;
          return {
            ...(parsed || {
              success: true,
              recordId,
              module,
              action,
            }),
            deduplicated: true,
          } as LifecycleResult<T>;
        }
      }

      const execResult = await executor(now, uid, idempotencyKey);

      if (idempotencyKey) {
        await db.idempotencyRecords.put({
          key: idempotencyKey,
          recordId,
          module,
          action,
          status: "completed",
          resultJson: JSON.stringify(execResult),
          createdAt: now,
          updatedAt: now,
        });
      }

      return execResult;
    });

    if (!result.deduplicated) {
      EventBus.emit("lifecycle:changed", {
        module: result.module,
        recordId: result.recordId,
        action: result.action,
        previousStatus: result.previousStatus,
        newStatus: result.newStatus,
        data: result.data,
      });

      if (result.module === "recurring" && (result.action === "mark_paid" || result.action === "partial_payment")) {
        EventBus.emit("recurring_bill_paid", result.data);
      } else if (result.module === "people" || result.module === "debts") {
        EventBus.emit("repayment_logged", result);
      } else if (result.module === "transactions" || result.module === "groups") {
        EventBus.emit("transaction_updated", result.data || { id: result.recordId });
      }

      await triggerReminderSyncSafe();
    }

    return result;
  })();

  if (idempotencyKey) {
    inFlightOperations.set(lockKey, runPromise);
  }

  try {
    return await runPromise;
  } finally {
    if (idempotencyKey) {
      inFlightOperations.delete(lockKey);
    }
  }
}

async function appendAuditLog(entry: {
  recordId: string;
  module: ModuleIdentifier;
  recordType: string;
  action: LifecycleActionType;
  actorUserId: string;
  previousStatus?: string;
  newStatus?: string;
  amount?: number;
  metadata?: Record<string, any>;
  idempotencyKey?: string;
  timestamp: number;
}) {
  const row: AuditLogEntry = {
    id: uuidv4(),
    recordId: entry.recordId,
    module: entry.module,
    recordType: entry.recordType,
    action: entry.action,
    actorUserId: entry.actorUserId,
    userId: entry.actorUserId,
    previousStatus: entry.previousStatus,
    newStatus: entry.newStatus,
    amount: entry.amount,
    metadata: entry.metadata,
    idempotencyKey: entry.idempotencyKey,
    timestamp: entry.timestamp,
    createdAt: entry.timestamp,
    updatedAt: entry.timestamp,
    isDeleted: false,
  };
  await db.auditLogs.add(row);
}

async function upsertNotificationEvent(params: {
  id?: string;
  sourceKey: string;
  module: ModuleIdentifier;
  recordId: string;
  title: string;
  subtitle?: string;
  status: NotificationRecord["status"];
  amount?: number;
  dueDate?: string;
  actionDate?: string;
  isArchived?: boolean;
  now: number;
  uid: string;
}) {
  const recId = params.id || `notif_${params.sourceKey}`;
  const existing = await db.notificationRecords.get(recId);
  await db.notificationRecords.put({
    ...(existing || {}),
    id: recId,
    sourceKey: params.sourceKey,
    module: params.module,
    recordId: params.recordId,
    title: params.title,
    subtitle: params.subtitle,
    status: params.status,
    amount: params.amount,
    dueDate: params.dueDate,
    actionDate: params.actionDate,
    isArchived: params.isArchived ?? existing?.isArchived ?? false,
    archivedAt: params.isArchived ? params.now : undefined,
    stateChangedAt: params.now,
    userId: params.uid,
    createdAt: existing?.createdAt || params.now,
    updatedAt: params.now,
    isDeleted: false,
  });
}

export const TransactionLifecycleService = {
  /**
   * Checks if archiving a record would hide an active financial obligation.
   */
  async checkArchiveSafety(
    module: ModuleIdentifier,
    recordId: string,
  ): Promise<ArchiveSafetyCheck> {
    if (module === "people") {
      const ag = await db.peopleAgreements.get(recordId);
      if (!ag || ag.isDeleted) {
        return { hasActiveObligation: false, outstandingAmount: 0 };
      }
      const reps = await db.peopleRepayments
        .where("agreementId")
        .equals(recordId)
        .filter((r) => !r.isDeleted)
        .toArray();
      const analysis = analyzeRepayment(agreementToRepaymentTerms(ag), reps);
      if (ag.status === "active" && analysis.outstandingPrincipal > 0.01) {
        return {
          hasActiveObligation: true,
          outstandingAmount: analysis.outstandingPrincipal,
          reason: `This agreement still has an outstanding balance of ${round2(analysis.outstandingPrincipal)}.`,
        };
      }
    }

    if (module === "debts") {
      const loan = await db.loans.get(recordId);
      if (!loan || loan.isDeleted) {
        return { hasActiveObligation: false, outstandingAmount: 0 };
      }
      const reps = await db.debtRepayments
        .where("loanId")
        .equals(recordId)
        .filter((r) => !r.isDeleted)
        .toArray();
      const analysis = analyzeRepayment(loanToRepaymentTerms(loan), reps);
      if (loan.status === "active" && analysis.outstandingPrincipal > 0.01) {
        return {
          hasActiveObligation: true,
          outstandingAmount: analysis.outstandingPrincipal,
          reason: `This debt still has an outstanding principal of ${round2(analysis.outstandingPrincipal)}.`,
        };
      }
    }

    if (module === "recurring") {
      const item = await db.recurringItems.get(recordId);
      if (item && !item.isDeleted && item.status === "active") {
        const unpaidCount = await db.recurringOccurrences
          .where("recurringId")
          .equals(recordId)
          .filter(
            (o) =>
              !o.isDeleted &&
              o.status !== "paid" &&
              o.status !== "skipped" &&
              o.status !== "cancelled",
          )
          .count();
        if (unpaidCount > 0 || item.status === "active") {
          return {
            hasActiveObligation: true,
            outstandingAmount: item.amount,
            reason: "This recurring bill/subscription is still active and may have upcoming due occurrences.",
          };
        }
      }
    }

    return { hasActiveObligation: false, outstandingAmount: 0 };
  },

  /**
   * Mark as Paid (full settlement of occurrence, pending tx, installment, or one-time obligation).
   */
  async markPaid(input: RecordPaymentInput): Promise<LifecycleResult> {
    return this.recordPayment({
      ...input,
      isPartialIntent: false,
    });
  },

  /**
   * Record Partial Payment explicitly.
   */
  async partialPayment(input: RecordPaymentInput): Promise<LifecycleResult> {
    return this.recordPayment({
      ...input,
      isPartialIntent: true,
    });
  },

  /**
   * Unified Payment Recorder across Recurring, People, Debts, Transactions, and Savings Goals.
   * Rejects Investments (simple register only) and enforces completed-date <= today & idempotency.
   */
  async recordPayment(input: RecordPaymentInput): Promise<LifecycleResult> {
    if (input.module === "investments") {
      throw new Error("Investments are a simple register and do not support payment status actions.");
    }

    const amt = round2(Number(input.amount));
    if (!Number.isFinite(amt) || amt <= 0) {
      throw new Error("Payment amount must be greater than zero.");
    }

    const calDate = DateUtils.getCalendarDate(input.date || DateUtils.todayCalendarDate());
    validateCompletedTransactionDate(calDate);

    // ------------------------------------------------------------------
    // A. Recurring Occurrence Payment (Full or Partial, ZERO duplicate db.transactions)
    // ------------------------------------------------------------------
    if (input.module === "recurring") {
      const action: LifecycleActionType = input.isPartialIntent ? "partial_payment" : "mark_paid";
      return runWithIdempotency(
        "recurring",
        input.recordId,
        action,
        input.idempotencyKey,
        [db.recurringOccurrences, db.recurringItems],
        async (now, uid, effKey) => {
          const occ = await db.recurringOccurrences.get(input.recordId);
          if (!occ || occ.isDeleted || occ.isArchived) {
            throw new Error("Recurring occurrence not found or archived.");
          }
          if (occ.status === "paid") {
            return {
              success: true,
              deduplicated: true,
              recordId: occ.id,
              module: "recurring",
              action,
              previousStatus: "paid",
              newStatus: "paid",
              paidAmount: occ.paidAmount ?? occ.actualAmount ?? occ.amount,
              remainingAmount: 0,
              data: occ,
            };
          }
          if (occ.status === "cancelled" || occ.status === "skipped") {
            throw new Error(`Cannot pay a recurring occurrence that is ${occ.status}.`);
          }

          const item = await db.recurringItems.get(occ.recurringId);
          if (!item || item.isDeleted) {
            throw new Error("Parent recurring template not found.");
          }

          const previousPaid = round2(
            occ.paidAmount ??
              (occ.paymentHistory || []).reduce((sum, p) => sum + (p.amount || 0), 0),
          );
          const totalTarget = round2(Math.max(0, occ.amount || item.amount || 0));
          const isExplicitFullMarkPaid = !input.isPartialIntent && previousPaid === 0 && amt >= totalTarget;
          const newPaidAmount = round2(previousPaid + amt);
          const remaining = isExplicitFullMarkPaid
            ? 0
            : round2(Math.max(0, totalTarget - newPaidAmount));

          // Treat as fully paid if remaining <= 0.01 OR user explicitly confirmed full settlement via markPaid when >= existing remaining
          const effectiveRemaining = !input.isPartialIntent && amt >= round2(Math.max(0, totalTarget - previousPaid)) - 0.01
            ? 0
            : remaining;
          const becomesPaid = effectiveRemaining <= 0.01;
          const nextStatus = becomesPaid ? "paid" : "partial";
          const actualAction: LifecycleActionType = becomesPaid ? "mark_paid" : "partial_payment";

          const paymentEntry: PaymentHistoryEntry = {
            id: uuidv4(),
            amount: amt,
            date: calDate,
            note: input.note?.trim() || undefined,
            receiptUrl: input.receiptUrl || undefined,
            recordedAt: now,
            idempotencyKey: effKey,
          };

          const updatedHistory = [...(occ.paymentHistory || []), paymentEntry];

          await db.recurringOccurrences.update(occ.id, {
            status: nextStatus,
            paidAmount: newPaidAmount,
            remainingAmount: becomesPaid ? 0 : effectiveRemaining,
            paymentHistory: updatedHistory,
            paidAt: now,
            actualAmount: becomesPaid ? newPaidAmount : undefined,
            actualDate: calDate,
            notes: input.note?.trim() ?? occ.notes ?? item.notes,
            receiptUrl: input.receiptUrl ?? occ.receiptUrl,
            customFields: input.customFields ?? occ.customFields,
            userId: occ.userId || uid,
            module: "recurring",
            recordType: "occurrence",
            updatedAt: now,
          });

          // Advance parent nextDueDate ONLY once when transitioning to fully Paid
          if (becomesPaid && item.status === "active") {
            const currentNext = DateUtils.getCalendarDate(item.nextDueDate || occ.occurrenceDate);
            const occYmd = DateUtils.getCalendarDate(occ.occurrenceDate);
            if (currentNext <= occYmd) {
              const nextDate = calculateNextDueDate(
                item.nextDueDate || occ.occurrenceDate,
                item.frequency,
                item.customIntervalDays,
              );
              const nextDeadline =
                item.deadlineDays && item.deadlineDays > 0
                  ? DateUtils.addCalendarDays(DateUtils.getCalendarDate(nextDate), item.deadlineDays)
                  : undefined;

              await db.recurringItems.update(item.id, {
                nextDueDate: DateUtils.getCalendarDate(nextDate),
                ...(nextDeadline ? { paymentDeadline: nextDeadline } : {}),
                updatedAt: now,
              });
            }
          }

          await upsertNotificationEvent({
            id: `notif_occ_${occ.id}`,
            sourceKey: `occ_${occ.id}`,
            module: "recurring",
            recordId: occ.id,
            title: item.name,
            subtitle: becomesPaid
              ? `Paid • ${item.category}`
              : `Partial (${round2(newPaidAmount)} / ${totalTarget}) • ${item.category}`,
            status: becomesPaid ? "paid" : "partial",
            amount: amt,
            dueDate: occ.occurrenceDate,
            actionDate: calDate,
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: occ.id,
            module: "recurring",
            recordType: "occurrence",
            action: actualAction,
            actorUserId: uid,
            previousStatus: occ.status,
            newStatus: nextStatus,
            amount: amt,
            metadata: {
              recurringId: item.id,
              paidAmount: newPaidAmount,
              remainingAmount: becomesPaid ? 0 : effectiveRemaining,
            },
            idempotencyKey: effKey,
            timestamp: now,
          });

          const updatedOcc = await db.recurringOccurrences.get(occ.id);
          return {
            success: true,
            recordId: occ.id,
            module: "recurring",
            action: actualAction,
            previousStatus: occ.status,
            newStatus: nextStatus,
            paymentId: paymentEntry.id,
            paidAmount: newPaidAmount,
            remainingAmount: becomesPaid ? 0 : effectiveRemaining,
            data: updatedOcc,
          };
        },
      );
    }

    // ------------------------------------------------------------------
    // B. People Agreement Repayment (One-time, EMI, Interest-only, Partial)
    // ------------------------------------------------------------------
    if (input.module === "people") {
      const action: LifecycleActionType = input.isPartialIntent ? "partial_payment" : "record_payment";
      return runWithIdempotency(
        "people",
        input.recordId,
        action,
        input.idempotencyKey,
        [db.peopleAgreements, db.peopleRepayments, db.people],
        async (now, uid, effKey) => {
          const ag = await db.peopleAgreements.get(input.recordId);
          if (!ag || ag.isDeleted || ag.isArchived) {
            throw new Error("People agreement not found or archived.");
          }
          if (ag.status === "cancelled") {
            throw new Error("Cannot record repayment for a cancelled agreement.");
          }
          if (ag.status === "settled") {
            throw new Error("Agreement is already settled.");
          }

          const paymentKind: RepaymentKind =
            input.paymentKind ||
            (ag.repaymentType === "interest"
              ? "interest_only"
              : ag.repaymentType === "emi"
                ? "emi_installment"
                : "one_time");

          const { principal, interest } = computeNormalizedSplit(
            amt,
            paymentKind,
            input.principalAmount,
            input.interestAmount,
          );

          const repId = uuidv4();
          const repayment: PersonRepayment = {
            id: repId,
            agreementId: ag.id,
            personId: ag.personId,
            direction: ag.direction,
            amount: amt,
            principalAmount: principal,
            interestAmount: interest,
            paymentKind,
            monthIndex: input.monthIndex,
            date: calDate,
            notes: input.note?.trim() || undefined,
            receiptUrl: input.receiptUrl || undefined,
            customFields: input.customFields,
            userId: uid,
            module: "people",
            recordType: "repayment",
            parentRecordId: ag.id,
            idempotencyKey: effKey,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
          };

          await db.peopleRepayments.add(repayment);

          const allReps = await db.peopleRepayments
            .where("agreementId")
            .equals(ag.id)
            .filter((r) => !r.isDeleted)
            .toArray();

          const analysis = analyzeRepayment(agreementToRepaymentTerms(ag), allReps);
          const isNowSettled = analysis.outstandingPrincipal <= 0.01;
          const nextStatus = isNowSettled ? "settled" : "active";

          if (isNowSettled) {
            await db.peopleAgreements.update(ag.id, {
              status: "settled",
              settledAt: now,
              updatedAt: now,
            });
          }

          const person = await db.people.get(ag.personId);
          const notifTitle =
            ag.direction === "lent"
              ? `Receive from ${person?.name || "Person"}`
              : `Pay ${person?.name || "Person"}`;
          const cycleTag = input.monthIndex != null ? `m${input.monthIndex}` : calDate;
          const notifStatus: NotificationRecord["status"] =
            isNowSettled || (!input.isPartialIntent && paymentKind !== "interest_only" && amt >= (analysis.nextDueAmount ?? 0))
              ? "paid"
              : "partial";

          await upsertNotificationEvent({
            id: `notif_pag_${ag.id}_${cycleTag}_${repId.slice(0, 8)}`,
            sourceKey: `pag_${ag.id}`,
            module: "people",
            recordId: ag.id,
            title: notifTitle,
            subtitle:
              ag.title ||
              (paymentKind === "interest_only"
                ? "Interest Payment"
                : input.monthIndex != null
                  ? `EMI ${input.monthIndex}`
                  : "Repayment"),
            status: notifStatus,
            amount: amt,
            dueDate: ag.dueDate || ag.startDate,
            actionDate: calDate,
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: ag.id,
            module: "people",
            recordType: "agreement",
            action,
            actorUserId: uid,
            previousStatus: ag.status,
            newStatus: nextStatus,
            amount: amt,
            metadata: {
              repaymentId: repId,
              paymentKind,
              principalAmount: principal,
              interestAmount: interest,
              monthIndex: input.monthIndex,
              outstandingPrincipal: analysis.outstandingPrincipal,
            },
            idempotencyKey: effKey,
            timestamp: now,
          });

          return {
            success: true,
            recordId: ag.id,
            module: "people",
            action,
            previousStatus: ag.status,
            newStatus: nextStatus,
            paymentId: repId,
            remainingAmount: analysis.outstandingPrincipal,
            paidAmount: analysis.totalPaid,
            data: repayment,
          };
        },
      );
    }

    // ------------------------------------------------------------------
    // C. Debts Repayment (Strictly independent of People & Cash Flow)
    // ------------------------------------------------------------------
    if (input.module === "debts") {
      const action: LifecycleActionType = input.isPartialIntent ? "partial_payment" : "record_payment";
      return runWithIdempotency(
        "debts",
        input.recordId,
        action,
        input.idempotencyKey,
        [db.loans, db.debtRepayments],
        async (now, uid, effKey) => {
          const loan = await db.loans.get(input.recordId);
          if (!loan || loan.isDeleted || loan.isArchived) {
            throw new Error("Debt record not found or archived.");
          }
          if (loan.status === "cancelled") {
            throw new Error("Cannot record payment for a cancelled debt.");
          }
          if (loan.status === "closed") {
            throw new Error("Debt is already closed.");
          }

          const terms = loanToRepaymentTerms(loan);
          const paymentKind: RepaymentKind =
            input.paymentKind ||
            (terms.repaymentType === "interest"
              ? "interest_only"
              : terms.repaymentType === "emi"
                ? "emi_installment"
                : "one_time");

          const { principal, interest } = computeNormalizedSplit(
            amt,
            paymentKind,
            input.principalAmount,
            input.interestAmount,
          );

          const repId = uuidv4();
          const repayment: DebtRepayment = {
            id: repId,
            loanId: loan.id,
            amount: amt,
            principalAmount: principal,
            interestAmount: interest,
            paymentKind,
            monthIndex: input.monthIndex,
            date: calDate,
            notes: input.note?.trim() || undefined,
            receiptUrl: input.receiptUrl || undefined,
            customFields: input.customFields,
            userId: uid,
            module: "debts",
            recordType: "debt_repayment",
            parentRecordId: loan.id,
            idempotencyKey: effKey,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
          };

          await db.debtRepayments.add(repayment);

          const allReps = await db.debtRepayments
            .where("loanId")
            .equals(loan.id)
            .filter((r) => !r.isDeleted)
            .toArray();

          const analysis = analyzeRepayment(terms, allReps);
          const isClosed = analysis.outstandingPrincipal <= 0.01;
          const nextStatus: LoanStatus = isClosed ? "closed" : "active";

          if (isClosed) {
            await db.loans.update(loan.id, {
              status: "closed",
              settledAt: now,
              updatedAt: now,
            });
          }

          const cycleTag = input.monthIndex != null ? `m${input.monthIndex}` : calDate;
          await upsertNotificationEvent({
            id: `notif_debt_${loan.id}_${cycleTag}_${repId.slice(0, 8)}`,
            sourceKey: `debt_${loan.id}`,
            module: "debts",
            recordId: loan.id,
            title: loan.name || loan.creditorName || "Debt Payment",
            subtitle:
              paymentKind === "interest_only"
                ? "Interest Payment"
                : input.monthIndex != null
                  ? `EMI ${input.monthIndex}`
                  : "Debt Repayment",
            status: isClosed || !input.isPartialIntent ? "paid" : "partial",
            amount: amt,
            dueDate: loan.dueDate || loan.startDate,
            actionDate: calDate,
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: loan.id,
            module: "debts",
            recordType: "debt",
            action,
            actorUserId: uid,
            previousStatus: loan.status,
            newStatus: nextStatus,
            amount: amt,
            metadata: {
              repaymentId: repId,
              paymentKind,
              principalAmount: principal,
              interestAmount: interest,
              monthIndex: input.monthIndex,
              outstandingPrincipal: analysis.outstandingPrincipal,
            },
            idempotencyKey: effKey,
            timestamp: now,
          });

          return {
            success: true,
            recordId: loan.id,
            module: "debts",
            action,
            previousStatus: loan.status,
            newStatus: nextStatus,
            paymentId: repId,
            remainingAmount: analysis.outstandingPrincipal,
            paidAmount: analysis.totalPaid,
            data: repayment,
          };
        },
      );
    }

    // ------------------------------------------------------------------
    // D. Savings Goal Contribution / Withdrawal (Never Paid/Overdue)
    // ------------------------------------------------------------------
    if (input.module === "savings") {
      return runWithIdempotency(
        "savings",
        input.recordId,
        "record_payment",
        input.idempotencyKey,
        [db.savingsGoals, db.savingsContributions],
        async (now, uid, effKey) => {
          const goal = await db.savingsGoals.get(input.recordId);
          if (!goal || goal.isDeleted || goal.isArchived) {
            throw new Error("Savings goal not found or archived.");
          }
          if (goal.status === "cancelled") {
            throw new Error("Cannot contribute to a cancelled savings goal.");
          }

          const kind = input.contributionKind || "contribution";
          const contribId = uuidv4();
          const entry: SavingsContribution = {
            id: contribId,
            goalId: goal.id,
            amount: amt,
            date: calDate,
            kind,
            notes: input.note?.trim() || undefined,
            receiptUrl: input.receiptUrl || undefined,
            customFields: input.customFields,
            userId: uid,
            module: "savings",
            recordType: "savings_contribution",
            parentRecordId: goal.id,
            idempotencyKey: effKey,
            createdAt: now,
            updatedAt: now,
            isDeleted: false,
          };
          await db.savingsContributions.add(entry);

          const allContribs = await db.savingsContributions
            .where("goalId")
            .equals(goal.id)
            .filter((c) => !c.isDeleted)
            .toArray();
          let totalSaved = 0;
          for (const c of allContribs) {
            totalSaved += c.kind === "withdrawal" ? -Math.abs(c.amount) : Math.abs(c.amount);
          }
          totalSaved = round2(Math.max(0, totalSaved));
          const isReached = goal.targetAmount > 0 && totalSaved >= goal.targetAmount - 0.01;
          const nextStatus: SavingsGoalStatus = isReached
            ? "reached"
            : goal.status === "reached"
              ? "active"
              : goal.status;

          await db.savingsGoals.update(goal.id, {
            currentAmount: totalSaved,
            status: nextStatus,
            completedAt: isReached ? goal.completedAt || now : undefined,
            updatedAt: now,
          });

          await appendAuditLog({
            recordId: goal.id,
            module: "savings",
            recordType: "savings_goal",
            action: "record_payment",
            actorUserId: uid,
            previousStatus: goal.status,
            newStatus: nextStatus,
            amount: amt,
            metadata: { contribId, kind, totalSaved },
            idempotencyKey: effKey,
            timestamp: now,
          });

          return {
            success: true,
            recordId: goal.id,
            module: "savings",
            action: "record_payment",
            previousStatus: goal.status,
            newStatus: nextStatus,
            paymentId: contribId,
            paidAmount: totalSaved,
            remainingAmount: round2(Math.max(0, goal.targetAmount - totalSaved)),
            data: entry,
          };
        },
      );
    }

    // ------------------------------------------------------------------
    // E. Pending Daily Transaction Payment (Full or Partial)
    // ------------------------------------------------------------------
    if (input.module === "transactions" || input.module === "groups") {
      const action: LifecycleActionType = input.isPartialIntent ? "partial_payment" : "mark_paid";
      return runWithIdempotency(
        input.module,
        input.recordId,
        action,
        input.idempotencyKey,
        [db.transactions],
        async (now, uid, effKey) => {
          const tx = await db.transactions.get(input.recordId);
          if (!tx || tx.isDeleted || tx.isArchived) {
            throw new Error("Transaction not found or archived.");
          }
          const prevStatus = resolveTxStatus(tx);
          if (prevStatus === "completed") {
            return {
              success: true,
              deduplicated: true,
              recordId: tx.id,
              module: input.module,
              action,
              previousStatus: prevStatus,
              newStatus: "completed",
              data: tx,
            };
          }
          if (prevStatus === "cancelled" || prevStatus === "skipped") {
            throw new Error(`Cannot pay a ${prevStatus} transaction.`);
          }

          const totalTarget = round2(Math.abs(tx.amount || 0));
          const prevPaid = round2(tx.paidAmount || 0);
          const newPaid = round2(prevPaid + amt);
          const rem = round2(Math.max(0, totalTarget - newPaid));
          const becomesPaid =
            (!input.isPartialIntent && amt >= round2(Math.max(0, totalTarget - prevPaid)) - 0.01) ||
            rem <= 0.01;
          const nextStatus = becomesPaid ? "completed" : "partial";
          const actualAction: LifecycleActionType = becomesPaid ? "mark_paid" : "partial_payment";

          const paymentEntry: PaymentHistoryEntry = {
            id: uuidv4(),
            amount: amt,
            date: calDate,
            note: input.note?.trim() || undefined,
            receiptUrl: input.receiptUrl || undefined,
            recordedAt: now,
            idempotencyKey: effKey,
          };

          const updatedHistory = [...(tx.paymentHistory || []), paymentEntry];

          await db.transactions.update(tx.id, {
            amount: becomesPaid ? newPaid : tx.amount,
            paidAmount: newPaid,
            remainingAmount: becomesPaid ? 0 : rem,
            paymentHistory: updatedHistory,
            isPending: !becomesPaid,
            status: nextStatus,
            date: calDate,
            dueDate: becomesPaid ? undefined : tx.dueDate,
            completedAt: becomesPaid ? now : undefined,
            note: input.note?.trim() || tx.note,
            receiptUrl: input.receiptUrl || tx.receiptUrl,
            updatedAt: now,
          });

          await upsertNotificationEvent({
            id: `notif_tx_${tx.id}`,
            sourceKey: `tx_${tx.id}`,
            module: input.module,
            recordId: tx.id,
            title: tx.title || tx.category || "Scheduled Payment",
            subtitle: tx.category,
            status: becomesPaid ? "paid" : "partial",
            amount: amt,
            dueDate: tx.dueDate || tx.date,
            actionDate: calDate,
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: tx.id,
            module: input.module,
            recordType: "transaction",
            action: actualAction,
            actorUserId: uid,
            previousStatus: prevStatus,
            newStatus: nextStatus,
            amount: amt,
            metadata: { paidAmount: newPaid, remainingAmount: becomesPaid ? 0 : rem },
            idempotencyKey: effKey,
            timestamp: now,
          });

          const updated = await db.transactions.get(tx.id);
          return {
            success: true,
            recordId: tx.id,
            module: input.module,
            action: actualAction,
            previousStatus: prevStatus,
            newStatus: nextStatus,
            paymentId: paymentEntry.id,
            paidAmount: newPaid,
            remainingAmount: becomesPaid ? 0 : rem,
            data: updated,
          };
        },
      );
    }

    throw new Error(`Unsupported module for payment recording: ${input.module}`);
  },

  /**
   * Skip an unpaid occurrence, scheduled EMI/interest cycle, or pending transaction.
   * Preserves balances and repayment history; blocks Savings Goals & Investments.
   */
  async skip(params: {
    module: ModuleIdentifier;
    recordId: string;
    monthIndex?: number;
    idempotencyKey?: string;
  }): Promise<LifecycleResult> {
    if (params.module === "savings" || params.module === "investments") {
      throw new Error(`${params.module} records do not support Skip.`);
    }

    if (params.module === "recurring") {
      return runWithIdempotency(
        "recurring",
        params.recordId,
        "skip",
        params.idempotencyKey,
        [db.recurringOccurrences, db.recurringItems],
        async (now, uid, effKey) => {
          const occ = await db.recurringOccurrences.get(params.recordId);
          if (!occ || occ.isDeleted) throw new Error("Occurrence not found.");
          if (occ.status === "paid" || occ.status === "cancelled") {
            throw new Error(`Cannot skip a recurring occurrence that is ${occ.status}.`);
          }
          if (occ.status === "skipped") {
            return {
              success: true,
              deduplicated: true,
              recordId: occ.id,
              module: "recurring",
              action: "skip",
              previousStatus: "skipped",
              newStatus: "skipped",
              data: occ,
            };
          }

          const item = await db.recurringItems.get(occ.recurringId);
          await db.recurringOccurrences.update(occ.id, {
            status: "skipped",
            remainingAmount: 0,
            skippedAt: now,
            updatedAt: now,
          });

          if (item && item.status === "active") {
            const currentNext = DateUtils.getCalendarDate(item.nextDueDate || occ.occurrenceDate);
            const occYmd = DateUtils.getCalendarDate(occ.occurrenceDate);
            if (currentNext <= occYmd) {
              const nextDate = calculateNextDueDate(
                item.nextDueDate || occ.occurrenceDate,
                item.frequency,
                item.customIntervalDays,
              );
              await db.recurringItems.update(item.id, {
                nextDueDate: DateUtils.getCalendarDate(nextDate),
                updatedAt: now,
              });
            }
          }

          await upsertNotificationEvent({
            id: `notif_occ_${occ.id}`,
            sourceKey: `occ_${occ.id}`,
            module: "recurring",
            recordId: occ.id,
            title: item?.name || "Recurring Payment",
            subtitle: `Skipped • ${item?.category || "Recurring"}`,
            status: "skipped",
            amount: occ.amount,
            dueDate: occ.occurrenceDate,
            actionDate: DateUtils.todayCalendarDate(),
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: occ.id,
            module: "recurring",
            recordType: "occurrence",
            action: "skip",
            actorUserId: uid,
            previousStatus: occ.status,
            newStatus: "skipped",
            amount: occ.amount,
            idempotencyKey: effKey,
            timestamp: now,
          });

          return {
            success: true,
            recordId: occ.id,
            module: "recurring",
            action: "skip",
            previousStatus: occ.status,
            newStatus: "skipped",
            data: await db.recurringOccurrences.get(occ.id),
          };
        },
      );
    }

    if (params.module === "people") {
      return runWithIdempotency(
        "people",
        params.recordId,
        "skip",
        params.idempotencyKey,
        [db.peopleAgreements, db.peopleRepayments, db.people],
        async (now, uid, effKey) => {
          const ag = await db.peopleAgreements.get(params.recordId);
          if (!ag || ag.isDeleted || ag.status !== "active") {
            throw new Error("Active people agreement not found.");
          }
          const reps = await db.peopleRepayments
            .where("agreementId")
            .equals(ag.id)
            .filter((r) => !r.isDeleted)
            .toArray();
          const analysis = analyzeRepayment(agreementToRepaymentTerms(ag), reps);
          const nextRow = analysis.schedule.find(
            (s) => s.status !== "Paid" && s.status !== "Skipped",
          );
          const targetIdx = params.monthIndex ?? nextRow?.monthIndex ?? 1;
          const existingSkipped = new Set(ag.skippedInstallments || []);
          existingSkipped.add(targetIdx);

          await db.peopleAgreements.update(ag.id, {
            skippedInstallments: Array.from(existingSkipped),
            updatedAt: now,
          });

          const person = await db.people.get(ag.personId);
          await upsertNotificationEvent({
            id: `notif_pag_${ag.id}_skip_m${targetIdx}`,
            sourceKey: `pag_${ag.id}`,
            module: "people",
            recordId: ag.id,
            title:
              ag.direction === "lent"
                ? `Receive from ${person?.name || "Person"}`
                : `Pay ${person?.name || "Person"}`,
            subtitle: `Skipped Installment ${targetIdx}`,
            status: "skipped",
            amount: nextRow?.remainingAmount || ag.emiAmount || ag.principalAmount,
            dueDate: nextRow?.date || ag.dueDate || ag.startDate,
            actionDate: DateUtils.todayCalendarDate(),
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: ag.id,
            module: "people",
            recordType: "agreement",
            action: "skip",
            actorUserId: uid,
            previousStatus: "active",
            newStatus: "active",
            metadata: { skippedInstallment: targetIdx },
            idempotencyKey: effKey,
            timestamp: now,
          });

          return {
            success: true,
            recordId: ag.id,
            module: "people",
            action: "skip",
            previousStatus: "active",
            newStatus: "skipped",
            data: await db.peopleAgreements.get(ag.id),
          };
        },
      );
    }

    if (params.module === "debts") {
      return runWithIdempotency(
        "debts",
        params.recordId,
        "skip",
        params.idempotencyKey,
        [db.loans, db.debtRepayments],
        async (now, uid, effKey) => {
          const loan = await db.loans.get(params.recordId);
          if (!loan || loan.isDeleted || loan.status !== "active") {
            throw new Error("Active debt not found.");
          }
          const reps = await db.debtRepayments
            .where("loanId")
            .equals(loan.id)
            .filter((r) => !r.isDeleted)
            .toArray();
          const analysis = analyzeRepayment(loanToRepaymentTerms(loan), reps);
          const nextRow = analysis.schedule.find(
            (s) => s.status !== "Paid" && s.status !== "Skipped",
          );
          const targetIdx = params.monthIndex ?? nextRow?.monthIndex ?? 1;
          const existingSkipped = new Set(loan.skippedInstallments || []);
          existingSkipped.add(targetIdx);

          await db.loans.update(loan.id, {
            skippedInstallments: Array.from(existingSkipped),
            updatedAt: now,
          });

          await upsertNotificationEvent({
            id: `notif_debt_${loan.id}_skip_m${targetIdx}`,
            sourceKey: `debt_${loan.id}`,
            module: "debts",
            recordId: loan.id,
            title: loan.name || loan.creditorName || "Debt Payment",
            subtitle: `Skipped Installment ${targetIdx}`,
            status: "skipped",
            amount: nextRow?.remainingAmount || loan.emiAmount || loan.principalAmount,
            dueDate: nextRow?.date || loan.dueDate || loan.startDate,
            actionDate: DateUtils.todayCalendarDate(),
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: loan.id,
            module: "debts",
            recordType: "debt",
            action: "skip",
            actorUserId: uid,
            previousStatus: "active",
            newStatus: "active",
            metadata: { skippedInstallment: targetIdx },
            idempotencyKey: effKey,
            timestamp: now,
          });

          return {
            success: true,
            recordId: loan.id,
            module: "debts",
            action: "skip",
            previousStatus: "active",
            newStatus: "skipped",
            data: await db.loans.get(loan.id),
          };
        },
      );
    }

    if (params.module === "transactions") {
      return runWithIdempotency(
        "transactions",
        params.recordId,
        "skip",
        params.idempotencyKey,
        [db.transactions],
        async (now, uid, effKey) => {
          const tx = await db.transactions.get(params.recordId);
          if (!tx || tx.isDeleted) throw new Error("Transaction not found.");
          const prev = resolveTxStatus(tx);
          if (prev === "completed") throw new Error("Cannot skip a completed transaction.");

          await db.transactions.update(tx.id, {
            status: "skipped",
            isPending: false,
            remainingAmount: 0,
            skippedAt: now,
            updatedAt: now,
          });

          await upsertNotificationEvent({
            id: `notif_tx_${tx.id}`,
            sourceKey: `tx_${tx.id}`,
            module: "transactions",
            recordId: tx.id,
            title: tx.title || tx.category || "Scheduled Payment",
            subtitle: tx.category,
            status: "skipped",
            amount: tx.amount,
            dueDate: tx.dueDate || tx.date,
            actionDate: DateUtils.todayCalendarDate(),
            isArchived: false,
            now,
            uid,
          });

          await appendAuditLog({
            recordId: tx.id,
            module: "transactions",
            recordType: "transaction",
            action: "skip",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "skipped",
            idempotencyKey: effKey,
            timestamp: now,
          });

          return {
            success: true,
            recordId: tx.id,
            module: "transactions",
            action: "skip",
            previousStatus: prev,
            newStatus: "skipped",
            data: await db.transactions.get(tx.id),
          };
        },
      );
    }

    throw new Error(`Skip not supported for module ${params.module}`);
  },

  /**
   * Mark a record or agreement as Complete / Settled / Closed / Reached.
   */
  async complete(params: {
    module: ModuleIdentifier;
    recordId: string;
    idempotencyKey?: string;
  }): Promise<LifecycleResult> {
    if (params.module === "recurring") {
      return this.setRecurringTemplateStatus(params.recordId, "stopped", params.idempotencyKey);
    }

    if (params.module === "people") {
      return runWithIdempotency(
        "people",
        params.recordId,
        "complete",
        params.idempotencyKey,
        [db.peopleAgreements, db.people],
        async (now, uid, effKey) => {
          const ag = await db.peopleAgreements.get(params.recordId);
          if (!ag || ag.isDeleted) throw new Error("Agreement not found.");
          const prev = ag.status;
          await db.peopleAgreements.update(ag.id, {
            status: "settled",
            settledAt: ag.settledAt || now,
            completedAt: now,
            updatedAt: now,
          });
          const person = await db.people.get(ag.personId);
          await upsertNotificationEvent({
            id: `notif_pag_${ag.id}_complete`,
            sourceKey: `pag_${ag.id}`,
            module: "people",
            recordId: ag.id,
            title: ag.title || person?.name || "People Agreement",
            subtitle: "Settled",
            status: "completed",
            amount: ag.principalAmount,
            actionDate: DateUtils.todayCalendarDate(),
            now,
            uid,
          });
          await appendAuditLog({
            recordId: ag.id,
            module: "people",
            recordType: "agreement",
            action: "complete",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "settled",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: ag.id,
            module: "people",
            action: "complete",
            previousStatus: prev,
            newStatus: "settled",
            data: await db.peopleAgreements.get(ag.id),
          };
        },
      );
    }

    if (params.module === "debts") {
      return runWithIdempotency(
        "debts",
        params.recordId,
        "complete",
        params.idempotencyKey,
        [db.loans],
        async (now, uid, effKey) => {
          const loan = await db.loans.get(params.recordId);
          if (!loan || loan.isDeleted) throw new Error("Debt not found.");
          const prev = loan.status;
          await db.loans.update(loan.id, {
            status: "closed",
            settledAt: loan.settledAt || now,
            completedAt: now,
            updatedAt: now,
          });
          await upsertNotificationEvent({
            id: `notif_debt_${loan.id}_complete`,
            sourceKey: `debt_${loan.id}`,
            module: "debts",
            recordId: loan.id,
            title: loan.name,
            subtitle: "Debt Closed",
            status: "completed",
            amount: loan.principalAmount,
            actionDate: DateUtils.todayCalendarDate(),
            now,
            uid,
          });
          await appendAuditLog({
            recordId: loan.id,
            module: "debts",
            recordType: "debt",
            action: "complete",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "closed",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: loan.id,
            module: "debts",
            action: "complete",
            previousStatus: prev,
            newStatus: "closed",
            data: await db.loans.get(loan.id),
          };
        },
      );
    }

    if (params.module === "savings") {
      return runWithIdempotency(
        "savings",
        params.recordId,
        "complete",
        params.idempotencyKey,
        [db.savingsGoals],
        async (now, uid, effKey) => {
          const goal = await db.savingsGoals.get(params.recordId);
          if (!goal || goal.isDeleted) throw new Error("Savings goal not found.");
          const prev = goal.status;
          await db.savingsGoals.update(goal.id, {
            status: "reached",
            completedAt: goal.completedAt || now,
            updatedAt: now,
          });
          await appendAuditLog({
            recordId: goal.id,
            module: "savings",
            recordType: "savings_goal",
            action: "complete",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "reached",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: goal.id,
            module: "savings",
            action: "complete",
            previousStatus: prev,
            newStatus: "reached",
            data: await db.savingsGoals.get(goal.id),
          };
        },
      );
    }

    if (params.module === "investments") {
      return runWithIdempotency(
        "investments",
        params.recordId,
        "complete",
        params.idempotencyKey,
        [db.investments],
        async (now, uid, effKey) => {
          const inv = await db.investments.get(params.recordId);
          if (!inv || inv.isDeleted) throw new Error("Investment not found.");
          const prev = inv.status;
          await db.investments.update(inv.id, {
            status: "closed",
            completedAt: now,
            updatedAt: now,
          });
          await appendAuditLog({
            recordId: inv.id,
            module: "investments",
            recordType: "investment",
            action: "complete",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "closed",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: inv.id,
            module: "investments",
            action: "complete",
            previousStatus: prev,
            newStatus: "closed",
            data: await db.investments.get(inv.id),
          };
        },
      );
    }

    if (params.module === "transactions" || params.module === "groups") {
      const tx = await db.transactions.get(params.recordId);
      if (!tx) throw new Error("Transaction not found.");
      const remaining = round2(Math.max(0, tx.remainingAmount ?? Math.abs(tx.amount) - (tx.paidAmount || 0)));
      return this.markPaid({
        module: params.module,
        recordId: tx.id,
        amount: remaining > 0 ? remaining : Math.abs(tx.amount),
        date: DateUtils.getCalendarDate(tx.date) > DateUtils.todayCalendarDate()
          ? DateUtils.todayCalendarDate()
          : DateUtils.getCalendarDate(tx.date),
        idempotencyKey: params.idempotencyKey,
      });
    }

    throw new Error(`Complete not supported for module ${params.module}`);
  },

  /**
   * Cancel a record, recurring template/occurrence, agreement, debt, goal, or transaction.
   * Retains historical payment records & audit history while stripping from Upcoming & active obligations.
   */
  async cancel(params: {
    module: ModuleIdentifier;
    recordId: string;
    recordType?: "occurrence" | "template" | "agreement" | "debt" | "transaction" | "goal" | "investment";
    idempotencyKey?: string;
  }): Promise<LifecycleResult> {
    if (params.module === "recurring") {
      if (params.recordType === "occurrence") {
        return runWithIdempotency(
          "recurring",
          params.recordId,
          "cancel",
          params.idempotencyKey,
          [db.recurringOccurrences, db.recurringItems],
          async (now, uid, effKey) => {
            const occ = await db.recurringOccurrences.get(params.recordId);
            if (!occ || occ.isDeleted) throw new Error("Occurrence not found.");
            if (occ.status === "paid") throw new Error("Cannot cancel an already paid occurrence.");
            const prev = occ.status;
            await db.recurringOccurrences.update(occ.id, {
              status: "cancelled",
              remainingAmount: 0,
              cancelledAt: now,
              updatedAt: now,
            });
            const item = await db.recurringItems.get(occ.recurringId);
            await upsertNotificationEvent({
              id: `notif_occ_${occ.id}`,
              sourceKey: `occ_${occ.id}`,
              module: "recurring",
              recordId: occ.id,
              title: item?.name || "Recurring Payment",
              subtitle: `Cancelled • ${item?.category || "Recurring"}`,
              status: "cancelled",
              amount: occ.amount,
              dueDate: occ.occurrenceDate,
              actionDate: DateUtils.todayCalendarDate(),
              now,
              uid,
            });
            await appendAuditLog({
              recordId: occ.id,
              module: "recurring",
              recordType: "occurrence",
              action: "cancel",
              actorUserId: uid,
              previousStatus: prev,
              newStatus: "cancelled",
              idempotencyKey: effKey,
              timestamp: now,
            });
            return {
              success: true,
              recordId: occ.id,
              module: "recurring",
              action: "cancel",
              previousStatus: prev,
              newStatus: "cancelled",
              data: await db.recurringOccurrences.get(occ.id),
            };
          },
        );
      }

      return this.setRecurringTemplateStatus(params.recordId, "cancelled", params.idempotencyKey);
    }

    if (params.module === "people") {
      return runWithIdempotency(
        "people",
        params.recordId,
        "cancel",
        params.idempotencyKey,
        [db.peopleAgreements, db.people],
        async (now, uid, effKey) => {
          const ag = await db.peopleAgreements.get(params.recordId);
          if (!ag || ag.isDeleted) throw new Error("Agreement not found.");
          const prev = ag.status;
          await db.peopleAgreements.update(ag.id, {
            status: "cancelled",
            cancelledAt: now,
            updatedAt: now,
          });
          const person = await db.people.get(ag.personId);
          await upsertNotificationEvent({
            id: `notif_pag_${ag.id}_cancel`,
            sourceKey: `pag_${ag.id}`,
            module: "people",
            recordId: ag.id,
            title: ag.title || person?.name || "People Agreement",
            subtitle: "Cancelled",
            status: "cancelled",
            amount: ag.principalAmount,
            actionDate: DateUtils.todayCalendarDate(),
            now,
            uid,
          });
          await appendAuditLog({
            recordId: ag.id,
            module: "people",
            recordType: "agreement",
            action: "cancel",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "cancelled",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: ag.id,
            module: "people",
            action: "cancel",
            previousStatus: prev,
            newStatus: "cancelled",
            data: await db.peopleAgreements.get(ag.id),
          };
        },
      );
    }

    if (params.module === "debts") {
      return runWithIdempotency(
        "debts",
        params.recordId,
        "cancel",
        params.idempotencyKey,
        [db.loans],
        async (now, uid, effKey) => {
          const loan = await db.loans.get(params.recordId);
          if (!loan || loan.isDeleted) throw new Error("Debt not found.");
          const prev = loan.status;
          await db.loans.update(loan.id, {
            status: "cancelled",
            cancelledAt: now,
            updatedAt: now,
          });
          await upsertNotificationEvent({
            id: `notif_debt_${loan.id}_cancel`,
            sourceKey: `debt_${loan.id}`,
            module: "debts",
            recordId: loan.id,
            title: loan.name,
            subtitle: "Cancelled",
            status: "cancelled",
            amount: loan.principalAmount,
            actionDate: DateUtils.todayCalendarDate(),
            now,
            uid,
          });
          await appendAuditLog({
            recordId: loan.id,
            module: "debts",
            recordType: "debt",
            action: "cancel",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "cancelled",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: loan.id,
            module: "debts",
            action: "cancel",
            previousStatus: prev,
            newStatus: "cancelled",
            data: await db.loans.get(loan.id),
          };
        },
      );
    }

    if (params.module === "transactions" || params.module === "groups") {
      return runWithIdempotency(
        params.module,
        params.recordId,
        "cancel",
        params.idempotencyKey,
        [db.transactions],
        async (now, uid, effKey) => {
          const tx = await db.transactions.get(params.recordId);
          if (!tx || tx.isDeleted) throw new Error("Transaction not found.");
          const prev = resolveTxStatus(tx);
          await db.transactions.update(tx.id, {
            status: "cancelled",
            isPending: false,
            remainingAmount: 0,
            cancelledAt: now,
            updatedAt: now,
          });
          await upsertNotificationEvent({
            id: `notif_tx_${tx.id}`,
            sourceKey: `tx_${tx.id}`,
            module: params.module,
            recordId: tx.id,
            title: tx.title || tx.category || "Transaction",
            subtitle: "Cancelled",
            status: "cancelled",
            amount: tx.amount,
            dueDate: tx.dueDate || tx.date,
            actionDate: DateUtils.todayCalendarDate(),
            now,
            uid,
          });
          await appendAuditLog({
            recordId: tx.id,
            module: params.module,
            recordType: "transaction",
            action: "cancel",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "cancelled",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: tx.id,
            module: params.module,
            action: "cancel",
            previousStatus: prev,
            newStatus: "cancelled",
            data: await db.transactions.get(tx.id),
          };
        },
      );
    }

    if (params.module === "savings") {
      return runWithIdempotency(
        "savings",
        params.recordId,
        "cancel",
        params.idempotencyKey,
        [db.savingsGoals],
        async (now, uid, effKey) => {
          const goal = await db.savingsGoals.get(params.recordId);
          if (!goal || goal.isDeleted) throw new Error("Savings goal not found.");
          const prev = goal.status;
          await db.savingsGoals.update(goal.id, {
            status: "cancelled",
            cancelledAt: now,
            updatedAt: now,
          });
          await appendAuditLog({
            recordId: goal.id,
            module: "savings",
            recordType: "savings_goal",
            action: "cancel",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "cancelled",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: goal.id,
            module: "savings",
            action: "cancel",
            previousStatus: prev,
            newStatus: "cancelled",
            data: await db.savingsGoals.get(goal.id),
          };
        },
      );
    }

    if (params.module === "investments") {
      return runWithIdempotency(
        "investments",
        params.recordId,
        "cancel",
        params.idempotencyKey,
        [db.investments],
        async (now, uid, effKey) => {
          const inv = await db.investments.get(params.recordId);
          if (!inv || inv.isDeleted) throw new Error("Investment not found.");
          const prev = inv.status;
          await db.investments.update(inv.id, {
            status: "cancelled",
            cancelledAt: now,
            updatedAt: now,
          });
          await appendAuditLog({
            recordId: inv.id,
            module: "investments",
            recordType: "investment",
            action: "cancel",
            actorUserId: uid,
            previousStatus: prev,
            newStatus: "cancelled",
            idempotencyKey: effKey,
            timestamp: now,
          });
          return {
            success: true,
            recordId: inv.id,
            module: "investments",
            action: "cancel",
            previousStatus: prev,
            newStatus: "cancelled",
            data: await db.investments.get(inv.id),
          };
        },
      );
    }

    throw new Error(`Cancel not supported for module ${params.module}`);
  },

  /**
   * Archive any financial record with optional safety guard for active obligations.
   */
  async archive(input: ArchiveInput): Promise<LifecycleResult> {
    if (!input.allowActiveArchive) {
      const safety = await this.checkArchiveSafety(input.module, input.recordId);
      if (safety.hasActiveObligation) {
        throw new Error(safety.reason || "Cannot archive record with unpaid balance without confirmation.");
      }
    }

    const tableMap: Record<string, any> = {
      transactions: db.transactions,
      groups: input.recordType === "group" ? db.groups : db.transactions,
      recurring: input.recordType === "occurrence" ? db.recurringOccurrences : db.recurringItems,
      people: input.recordType === "person" ? db.people : db.peopleAgreements,
      debts: db.loans,
      savings: db.savingsGoals,
      investments: db.investments,
      budgets: db.budgets,
    };

    const targetTable = tableMap[input.module];
    if (!targetTable) throw new Error(`Archive not supported for module ${input.module}`);

    return runWithIdempotency(
      input.module,
      input.recordId,
      "archive",
      input.idempotencyKey,
      [targetTable, db.recurringOccurrences],
      async (now, uid, effKey) => {
        const record = await targetTable.get(input.recordId);
        if (!record || record.isDeleted) throw new Error("Record not found.");

        const prevStatus = record.isArchived ? "archived" : record.status || "active";
        const updates: Record<string, any> = {
          isArchived: true,
          archivedAt: input.module === "people" && input.recordType === "person"
            ? new Date(now).toISOString()
            : now,
          updatedAt: now,
        };
        if (input.module === "transactions" || input.module === "groups") {
          if (input.recordType !== "group") {
            updates.status = "archived";
          }
        } else if (input.module === "recurring" && input.recordType !== "occurrence") {
          updates.status = "archived";
          // Cancel/hide future unpaid occurrences cleanly while retaining paid occurrences
          const unpaid = await db.recurringOccurrences
            .where("recurringId")
            .equals(input.recordId)
            .filter((o) => !o.isDeleted && o.status !== "paid" && o.status !== "skipped" && o.status !== "cancelled")
            .toArray();
          for (const occ of unpaid) {
            await db.recurringOccurrences.update(occ.id, {
              isArchived: true,
              archivedAt: now,
              updatedAt: now,
            });
          }
        }

        await targetTable.update(input.recordId, updates);

        const sourcePrefix =
          input.module === "people"
            ? "pag_"
            : input.module === "debts"
              ? "debt_"
              : input.module === "recurring"
                ? input.recordType === "occurrence"
                  ? "occ_"
                  : "rec_"
                : "tx_";

        await upsertNotificationEvent({
          id: `notif_arch_${sourcePrefix}${input.recordId}`,
          sourceKey: `${sourcePrefix}${input.recordId}`,
          module: input.module,
          recordId: input.recordId,
          title: record.name || record.title || "Archived Record",
          subtitle: "Archived",
          status: "archived",
          amount: record.amount ?? record.principalAmount ?? record.amountInvested,
          actionDate: DateUtils.todayCalendarDate(),
          isArchived: true,
          now,
          uid,
        });

        await appendAuditLog({
          recordId: input.recordId,
          module: input.module,
          recordType: input.recordType || input.module,
          action: "archive",
          actorUserId: uid,
          previousStatus: prevStatus,
          newStatus: "archived",
          idempotencyKey: effKey,
          timestamp: now,
        });

        return {
          success: true,
          recordId: input.recordId,
          module: input.module,
          action: "archive",
          previousStatus: prevStatus,
          newStatus: "archived",
          data: await targetTable.get(input.recordId),
        };
      },
    );
  },

  /**
   * Restore any archived financial record back to active state and re-enable notifications/occurrences.
   */
  async restore(input: ArchiveInput): Promise<LifecycleResult> {
    const tableMap: Record<string, any> = {
      transactions: db.transactions,
      groups: input.recordType === "group" ? db.groups : db.transactions,
      recurring: input.recordType === "occurrence" ? db.recurringOccurrences : db.recurringItems,
      people: input.recordType === "person" ? db.people : db.peopleAgreements,
      debts: db.loans,
      savings: db.savingsGoals,
      investments: db.investments,
      budgets: db.budgets,
    };

    const targetTable = tableMap[input.module];
    if (!targetTable) throw new Error(`Restore not supported for module ${input.module}`);

    return runWithIdempotency(
      input.module,
      input.recordId,
      "restore",
      input.idempotencyKey,
      [targetTable, db.recurringOccurrences, db.peopleRepayments, db.debtRepayments, db.savingsContributions],
      async (now, uid, effKey) => {
        const record = await targetTable.get(input.recordId);
        if (!record || record.isDeleted) throw new Error("Record not found.");

        const updates: Record<string, any> = {
          isArchived: false,
          archivedAt: undefined,
          updatedAt: now,
        };

        let restoredStatus = record.status || "active";
        if (input.module === "recurring" && input.recordType !== "occurrence") {
          restoredStatus = "active";
          updates.status = "active";
          const occs = await db.recurringOccurrences
            .where("recurringId")
            .equals(input.recordId)
            .filter((o) => !o.isDeleted && !!o.isArchived)
            .toArray();
          for (const occ of occs) {
            await db.recurringOccurrences.update(occ.id, {
              isArchived: false,
              archivedAt: undefined,
              status: computeOccurrenceStatus(occ, DateUtils.todayCalendarDate(), record),
              updatedAt: now,
            });
          }
        } else if (input.module === "transactions" || input.module === "groups") {
          if (input.recordType !== "group") {
            restoredStatus = record.isPending ? "pending" : "completed";
            updates.status = restoredStatus;
          }
        } else if (input.module === "debts") {
          const reps = await db.debtRepayments
            .where("loanId")
            .equals(input.recordId)
            .filter((r) => !r.isDeleted)
            .toArray();
          const analysis = analyzeRepayment(loanToRepaymentTerms(record), reps);
          restoredStatus = analysis.outstandingPrincipal <= 0.01 ? "closed" : "active";
          updates.status = restoredStatus;
        } else if (input.module === "people" && input.recordType !== "person") {
          const reps = await db.peopleRepayments
            .where("agreementId")
            .equals(input.recordId)
            .filter((r) => !r.isDeleted)
            .toArray();
          const analysis = analyzeRepayment(agreementToRepaymentTerms(record), reps);
          restoredStatus = analysis.outstandingPrincipal <= 0.01 ? "settled" : "active";
          updates.status = restoredStatus;
        }

        await targetTable.update(input.recordId, updates);

        await appendAuditLog({
          recordId: input.recordId,
          module: input.module,
          recordType: input.recordType || input.module,
          action: "restore",
          actorUserId: uid,
          previousStatus: "archived",
          newStatus: restoredStatus,
          idempotencyKey: effKey,
          timestamp: now,
        });

        return {
          success: true,
          recordId: input.recordId,
          module: input.module,
          action: "restore",
          previousStatus: "archived",
          newStatus: restoredStatus,
          data: await targetTable.get(input.recordId),
        };
      },
    );
  },

  /**
   * Centralized edit for any record type with date validation and audit logging.
   */
  async edit(params: {
    module: ModuleIdentifier;
    recordId: string;
    recordType?: "occurrence" | "template" | "agreement" | "debt" | "transaction" | "goal" | "investment" | "budget" | "person" | "group";
    updates: Record<string, any>;
    idempotencyKey?: string;
  }): Promise<LifecycleResult> {
    if (params.updates.date) {
      validateCompletedTransactionDate(params.updates.date);
    }
    if (params.updates.startDate) {
      validateCompletedTransactionDate(params.updates.startDate);
    }
    if (params.updates.investmentDate) {
      validateCompletedTransactionDate(params.updates.investmentDate);
    }

    const tableMap: Record<string, any> = {
      transactions: db.transactions,
      groups: params.recordType === "group" ? db.groups : db.transactions,
      recurring: params.recordType === "occurrence" ? db.recurringOccurrences : db.recurringItems,
      people: params.recordType === "person" ? db.people : db.peopleAgreements,
      debts: db.loans,
      savings: db.savingsGoals,
      investments: db.investments,
      budgets: db.budgets,
    };

    const targetTable = tableMap[params.module];
    if (!targetTable) throw new Error(`Edit not supported for module ${params.module}`);

    return runWithIdempotency(
      params.module,
      params.recordId,
      "edit",
      params.idempotencyKey,
      [targetTable, db.recurringOccurrences, db.peopleRepayments, db.debtRepayments],
      async (now, uid, effKey) => {
        const existing = await targetTable.get(params.recordId);
        if (!existing || existing.isDeleted) throw new Error("Record not found.");

        const prevStatus = existing.status || "active";
        await targetTable.update(params.recordId, {
          ...params.updates,
          updatedAt: now,
        });

        const updated = await targetTable.get(params.recordId);

        // Safe propagation when editing a recurring template
        if (params.module === "recurring" && params.recordType !== "occurrence" && updated) {
          const todayIso = DateUtils.todayCalendarDate();
          const unpaid = await db.recurringOccurrences
            .where("recurringId")
            .equals(params.recordId)
            .filter(
              (o) =>
                !o.isDeleted &&
                o.status !== "paid" &&
                o.status !== "skipped" &&
                o.status !== "cancelled",
            )
            .toArray();
          for (const occ of unpaid) {
            const deadlineYmd = resolveOccurrenceDeadline(occ.occurrenceDate, updated);
            const paidAmt = occ.paidAmount || 0;
            const newRem = round2(Math.max(0, updated.amount - paidAmt));
            await db.recurringOccurrences.update(occ.id, {
              amount: updated.amount,
              remainingAmount: newRem,
              paymentDeadline: deadlineYmd,
              status:
                paidAmt > 0 && newRem > 0.01
                  ? "partial"
                  : computeOccurrenceStatus(
                      { status: occ.status, occurrenceDate: occ.occurrenceDate, paymentDeadline: deadlineYmd },
                      todayIso,
                      updated,
                    ),
              updatedAt: now,
            });
          }
        }

        await appendAuditLog({
          recordId: params.recordId,
          module: params.module,
          recordType: params.recordType || params.module,
          action: "edit",
          actorUserId: uid,
          previousStatus: prevStatus,
          newStatus: updated?.status || prevStatus,
          metadata: { changedKeys: Object.keys(params.updates) },
          idempotencyKey: effKey,
          timestamp: now,
        });

        return {
          success: true,
          recordId: params.recordId,
          module: params.module,
          action: "edit",
          previousStatus: prevStatus,
          newStatus: updated?.status || prevStatus,
          data: updated,
        };
      },
    );
  },

  /**
   * Recurring template status helper (active / paused / stopped / cancelled).
   */
  async setRecurringTemplateStatus(
    recurringId: string,
    status: RecurringStatus,
    idempotencyKey?: string,
  ): Promise<LifecycleResult> {
    const action: LifecycleActionType =
      status === "cancelled"
        ? "cancel"
        : status === "stopped"
          ? "complete"
          : status === "archived"
            ? "archive"
            : "edit";

    return runWithIdempotency(
      "recurring",
      recurringId,
      action,
      idempotencyKey,
      [db.recurringItems, db.recurringOccurrences],
      async (now, uid, effKey) => {
        const item = await db.recurringItems.get(recurringId);
        if (!item || item.isDeleted) throw new Error("Recurring template not found.");

        const prev = item.status;
        await db.recurringItems.update(recurringId, {
          status,
          ...(status === "cancelled" ? { cancelledAt: now } : {}),
          ...(status === "stopped" ? { completedAt: now } : {}),
          ...(status === "archived" ? { isArchived: true, archivedAt: now } : { isArchived: false }),
          updatedAt: now,
        });

        if (status === "stopped" || status === "cancelled") {
          const unpaid = await db.recurringOccurrences
            .where("recurringId")
            .equals(recurringId)
            .filter(
              (o) =>
                !o.isDeleted &&
                o.status !== "paid" &&
                o.status !== "skipped" &&
                o.status !== "cancelled",
            )
            .toArray();
          for (const occ of unpaid) {
            await db.recurringOccurrences.update(occ.id, {
              status: status === "cancelled" ? "cancelled" : "skipped",
              remainingAmount: 0,
              ...(status === "cancelled" ? { cancelledAt: now } : { skippedAt: now }),
              updatedAt: now,
            });
          }

          await upsertNotificationEvent({
            id: `notif_rec_${item.id}`,
            sourceKey: `rec_${item.id}`,
            module: "recurring",
            recordId: item.id,
            title: item.name,
            subtitle: status === "cancelled" ? "Recurring Cancelled" : "Recurring Stopped",
            status: status === "cancelled" ? "cancelled" : "completed",
            amount: item.amount,
            actionDate: DateUtils.todayCalendarDate(),
            now,
            uid,
          });
        }

        await appendAuditLog({
          recordId: recurringId,
          module: "recurring",
          recordType: "template",
          action,
          actorUserId: uid,
          previousStatus: prev,
          newStatus: status,
          idempotencyKey: effKey,
          timestamp: now,
        });

        return {
          success: true,
          recordId: recurringId,
          module: "recurring",
          action,
          previousStatus: prev,
          newStatus: status,
          data: await db.recurringItems.get(recurringId),
        };
      },
    );
  },

  /**
   * Synced Notification Dismissal / Restore (replaces localStorage-only notification archiving).
   */
  async dismissNotification(params: {
    sourceKey: string;
    module: ModuleIdentifier;
    recordId: string;
    title: string;
    subtitle?: string;
    amount?: number;
    dueDate?: string;
  }): Promise<LifecycleResult> {
    return runWithIdempotency(
      params.module,
      params.recordId,
      "dismiss_notification",
      undefined,
      [],
      async (now, uid) => {
        await upsertNotificationEvent({
          id: `notif_${params.sourceKey}`,
          sourceKey: params.sourceKey,
          module: params.module,
          recordId: params.recordId,
          title: params.title,
          subtitle: params.subtitle,
          status: "archived",
          amount: params.amount,
          dueDate: params.dueDate,
          actionDate: DateUtils.todayCalendarDate(),
          isArchived: true,
          now,
          uid,
        });

        await appendAuditLog({
          recordId: params.recordId,
          module: params.module,
          recordType: "notification",
          action: "dismiss_notification",
          actorUserId: uid,
          previousStatus: "active",
          newStatus: "archived",
          timestamp: now,
        });

        return {
          success: true,
          recordId: params.recordId,
          module: params.module,
          action: "dismiss_notification",
          previousStatus: "active",
          newStatus: "archived",
        };
      },
    );
  },

  async restoreNotification(sourceKey: string, module: ModuleIdentifier, recordId: string): Promise<LifecycleResult> {
    return runWithIdempotency(
      module,
      recordId,
      "restore_notification",
      undefined,
      [],
      async (now, uid) => {
        const rec = await db.notificationRecords.get(`notif_${sourceKey}`);
        if (rec) {
          await db.notificationRecords.update(rec.id, {
            isArchived: false,
            archivedAt: undefined,
            status: "active",
            stateChangedAt: now,
            updatedAt: now,
          });
        }
        await appendAuditLog({
          recordId,
          module,
          recordType: "notification",
          action: "restore_notification",
          actorUserId: uid,
          previousStatus: "archived",
          newStatus: "active",
          timestamp: now,
        });
        return {
          success: true,
          recordId,
          module,
          action: "restore_notification",
          previousStatus: "archived",
          newStatus: "active",
        };
      },
    );
  },
};
