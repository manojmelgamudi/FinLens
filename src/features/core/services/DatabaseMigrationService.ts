import { db, getDbUserId } from "@/src/features/core/db/db";
import {
  Transaction,
  PersonAgreement,
  PersonRepayment,
  DebtRepayment,
  SavingsContribution,
  Investment,
  Loan,
  RecurringOccurrence,
  MigrationSnapshot,
} from "@/src/features/core/types/types";
import { InvestmentEngine } from "@/src/features/investments/utils/investments";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { round2 } from "@/src/features/core/utils/FinancialEngine";

export const MIGRATION_FLAG_KEY = "finlens_schema_migration_v13";
export const MIGRATION_V15_FLAG_KEY = "finlens_schema_migration_v15";
export const CURRENT_MIGRATION_VERSION = 15;

export interface MigrationReport {
  version: number;
  executedAt: number;
  snapshotId: string;
  recurringDeduplicated: number;
  occurrencesNormalized: number;
  peopleAgreementsCreated: number;
  peopleRepaymentsCreated: number;
  debtsNormalized: number;
  debtRepaymentsCreated: number;
  savingsContributionsCreated: number;
  investmentsNormalized: number;
  legacyTransactionsArchived: number;
  groupsPreserved: number;
}

const SNAPSHOT_TABLES = [
  "transactions",
  "people",
  "loans",
  "recurringItems",
  "accounts",
  "budgets",
  "categories",
  "recurringRules",
  "reminders",
  "tags",
  "attachments",
  "savingsGoals",
  "investments",
  "learningCorrections",
  "recurringOccurrences",
  "groups",
  "peopleAgreements",
  "peopleRepayments",
  "debtRepayments",
  "savingsContributions",
  "formConfigs",
] as const;

export const DatabaseMigrationService = {
  async createSnapshot(idPrefix: string = "v13_pre_migration"): Promise<string> {
    const tables: Record<string, any[]> = {};
    for (const tableName of SNAPSHOT_TABLES) {
      tables[tableName] = await db.table(tableName).toArray();
    }
    const id = `${idPrefix}_${Date.now()}`;
    const snapshot: MigrationSnapshot = {
      id,
      version: CURRENT_MIGRATION_VERSION,
      createdAt: Date.now(),
      tables,
    };
    await db.migrationSnapshots.put(snapshot);
    return id;
  },

  async hasUnmigratedLegacyRecords(): Promise<boolean> {
    const legacyTypes = new Set([
      "bill_payment",
      "subscription",
      "loan_given",
      "loan_received",
      "loan_payment",
      "interest",
      "saving",
      "investment",
      "investment_buy",
      "investment_sell",
    ]);

    const txs = await db.transactions.toArray();
    const hasLegacyTx = txs.some(
      (t) =>
        !t.isDeleted &&
        !t.migratedTo &&
        !t.groupId &&
        legacyTypes.has(t.type),
    );
    if (hasLegacyTx) return true;

    const occs = await db.recurringOccurrences.toArray();
    if (occs.some((o) => !o.isDeleted && o.status === "due")) return true;

    const goals = await db.savingsGoals.toArray();
    for (const g of goals) {
      if (!g.isDeleted && (g.currentAmount || 0) > 0) {
        const count = await db.savingsContributions
          .where("goalId")
          .equals(g.id)
          .count();
        if (count === 0) return true;
      }
    }

    return false;
  },

  async migrateIfNeeded(): Promise<MigrationReport | null> {
    const alreadyDoneV13 =
      typeof localStorage !== "undefined" &&
      localStorage.getItem(MIGRATION_FLAG_KEY) === "completed";

    let report: MigrationReport | null = null;
    const needsV13 = !alreadyDoneV13 || (await this.hasUnmigratedLegacyRecords());
    if (needsV13) {
      report = await this.runMigration();
    }

    const alreadyDoneV15 =
      typeof localStorage !== "undefined" &&
      localStorage.getItem(MIGRATION_V15_FLAG_KEY) === "completed";

    if (!alreadyDoneV15) {
      await this.runLifecycleBackfill();
    }

    return report;
  },

  async runLifecycleBackfill(): Promise<void> {
    const now = Date.now();
    const uid = getDbUserId();
    const rwTables = [
      db.transactions,
      db.recurringItems,
      db.recurringOccurrences,
      db.peopleAgreements,
      db.peopleRepayments,
      db.loans,
      db.debtRepayments,
      db.savingsGoals,
      db.savingsContributions,
      db.investments,
      db.groups,
      db.notificationRecords,
    ];

    await db.transaction("rw", rwTables, async () => {
      const txs = await db.transactions.toArray();
      for (const tx of txs) {
        const mod = tx.groupId ? "groups" : "transactions";
        const expectedStatus = tx.isArchived
          ? "archived"
          : tx.status
            ? tx.status
            : tx.isPending
              ? "pending"
              : "completed";
        if (!tx.module || !tx.status || !tx.userId) {
          await db.transactions.update(tx.id, {
            module: tx.module || mod,
            status: expectedStatus,
            userId: tx.userId || uid,
            paidAmount:
              tx.paidAmount ?? (expectedStatus === "completed" ? Math.abs(tx.amount) : 0),
            remainingAmount:
              tx.remainingAmount ??
              (expectedStatus === "completed" ? 0 : Math.abs(tx.amount)),
            updatedAt: tx.updatedAt || now,
          });
        }
      }

      const occs = await db.recurringOccurrences.toArray();
      for (const occ of occs) {
        const paidAmt =
          occ.paidAmount ??
          (occ.status === "paid"
            ? round2(Math.abs(occ.actualAmount ?? occ.amount ?? 0))
            : 0);
        const remAmt =
          occ.remainingAmount ??
          (occ.status === "paid" || occ.status === "skipped" || occ.status === "cancelled"
            ? 0
            : round2(Math.max(0, (occ.amount || 0) - paidAmt)));

        if (
          !occ.module ||
          !occ.userId ||
          occ.paidAmount === undefined ||
          occ.remainingAmount === undefined
        ) {
          await db.recurringOccurrences.update(occ.id, {
            module: occ.module || "recurring",
            recordType: occ.recordType || "occurrence",
            userId: occ.userId || uid,
            paidAmount: paidAmt,
            remainingAmount: remAmt,
            updatedAt: occ.updatedAt || now,
          });
        }
      }

      const agreements = await db.peopleAgreements.toArray();
      for (const ag of agreements) {
        if (!ag.module || !ag.userId) {
          await db.peopleAgreements.update(ag.id, {
            module: ag.module || "people",
            recordType: ag.recordType || "agreement",
            userId: ag.userId || uid,
            updatedAt: ag.updatedAt || now,
          });
        }
      }

      const loans = await db.loans.toArray();
      for (const loan of loans) {
        if (!loan.module || !loan.userId) {
          await db.loans.update(loan.id, {
            module: loan.module || "debts",
            recordType: loan.recordType || "debt",
            userId: loan.userId || uid,
            updatedAt: loan.updatedAt || now,
          });
        }
      }

      const goals = await db.savingsGoals.toArray();
      for (const g of goals) {
        if (!g.module || !g.userId) {
          await db.savingsGoals.update(g.id, {
            module: g.module || "savings",
            recordType: g.recordType || "savings_goal",
            userId: g.userId || uid,
            updatedAt: g.updatedAt || now,
          });
        }
      }

      const invs = await db.investments.toArray();
      for (const inv of invs) {
        if (!inv.module || !inv.userId) {
          await db.investments.update(inv.id, {
            module: inv.module || "investments",
            recordType: inv.recordType || "investment",
            userId: inv.userId || uid,
            updatedAt: inv.updatedAt || now,
          });
        }
      }

      // Migrate any legacy localStorage notification archives to synced notificationRecords
      if (typeof localStorage !== "undefined") {
        try {
          const rawArchived = localStorage.getItem("finlens_archived_notification_ids");
          const archivedIds: string[] = rawArchived ? JSON.parse(rawArchived) : [];
          if (Array.isArray(archivedIds)) {
            for (const sourceKey of archivedIds) {
              if (!sourceKey) continue;
              const recId = `notif_${sourceKey}`;
              const existing = await db.notificationRecords.get(recId);
              if (!existing) {
                const mod = sourceKey.startsWith("pag_")
                  ? "people"
                  : sourceKey.startsWith("debt_")
                    ? "debts"
                    : sourceKey.startsWith("occ_")
                      ? "recurring"
                      : "transactions";
                const bareId = sourceKey.replace(/^(occ_|pag_|debt_|tx_)/, "");
                await db.notificationRecords.put({
                  id: recId,
                  sourceKey,
                  module: mod,
                  recordId: bareId,
                  title: "Archived Reminder",
                  status: "archived",
                  isArchived: true,
                  archivedAt: now,
                  stateChangedAt: now,
                  userId: uid,
                  createdAt: now,
                  updatedAt: now,
                  isDeleted: false,
                });
              }
            }
          }
        } catch {
          // ignore malformed localStorage
        }
      }
    });

    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MIGRATION_V15_FLAG_KEY, "completed");
    }
  },

  async runMigration(): Promise<MigrationReport> {
    const existingSnapshots = await db.migrationSnapshots.toArray();
    let snapshotId =
      existingSnapshots.length > 0
        ? existingSnapshots[existingSnapshots.length - 1].id
        : await this.createSnapshot("v13_pre_migration");

    const now = Date.now();
    const report: MigrationReport = {
      version: CURRENT_MIGRATION_VERSION,
      executedAt: now,
      snapshotId,
      recurringDeduplicated: 0,
      occurrencesNormalized: 0,
      peopleAgreementsCreated: 0,
      peopleRepaymentsCreated: 0,
      debtsNormalized: 0,
      debtRepaymentsCreated: 0,
      savingsContributionsCreated: 0,
      investmentsNormalized: 0,
      legacyTransactionsArchived: 0,
      groupsPreserved: 0,
    };

    const rwTables = [
      db.transactions,
      db.recurringItems,
      db.recurringOccurrences,
      db.loans,
      db.debtRepayments,
      db.peopleAgreements,
      db.peopleRepayments,
      db.savingsGoals,
      db.savingsContributions,
      db.investments,
      db.groups,
    ];

    await db.transaction("rw", rwTables, async () => {
      const allTx = await db.transactions.toArray();
      const allItems = await db.recurringItems.toArray();
      const allOccs = await db.recurringOccurrences.toArray();
      const allLoans = await db.loans.toArray();
      const allGoals = await db.savingsGoals.toArray();
      const allInvestments = await db.investments.toArray();
      const allGroups = await db.groups.toArray();

      report.groupsPreserved = allGroups.filter((g) => !g.isDeleted).length;

      const itemMap = new Map(allItems.map((i) => [i.id, i]));
      const occMap = new Map(allOccs.map((o) => [o.id, o]));
      const loanMap = new Map(allLoans.map((l) => [l.id, l]));
      const txById = new Map(allTx.map((t) => [t.id, t]));

      // ------------------------------------------------------------------
      // 1. Recurring items & occurrences normalization + deduplication
      // ------------------------------------------------------------------
      for (const item of allItems) {
        if (item.isDeleted) continue;
        const firstDueDate = item.firstDueDate || item.nextDueDate;
        const normalizedNext = DateUtils.getCalendarDate(item.nextDueDate);
        if (item.firstDueDate !== firstDueDate || item.nextDueDate !== normalizedNext) {
          await db.recurringItems.update(item.id, {
            firstDueDate: DateUtils.getCalendarDate(firstDueDate),
            nextDueDate: normalizedNext,
            updatedAt: now,
          });
        }
      }

      for (const occ of allOccs) {
        if (occ.isDeleted) continue;
        const updates: Partial<RecurringOccurrence> = {};
        let changed = false;

        if (occ.status === "due") {
          updates.status = "pending";
          changed = true;
        }
        if (!occ.paymentDeadline && occ.occurrenceDate) {
          updates.paymentDeadline = DateUtils.getCalendarDate(occ.occurrenceDate);
          changed = true;
        }

        // Copy linked transaction data onto Paid occurrence so transaction can be archived
        const linkedTx =
          (occ.transactionId ? txById.get(occ.transactionId) : undefined) ||
          allTx.find((t) => !t.isDeleted && t.occurrenceId === occ.id);

        if (linkedTx && !linkedTx.isDeleted && !linkedTx.migratedTo) {
          if (occ.status === "paid" || !linkedTx.isPending) {
            updates.status = "paid";
            updates.actualAmount = occ.actualAmount ?? linkedTx.amount;
            updates.actualDate =
              occ.actualDate ?? DateUtils.getCalendarDate(linkedTx.date);
            updates.notes = occ.notes ?? linkedTx.note;
            updates.receiptUrl = occ.receiptUrl ?? linkedTx.receiptUrl;
            changed = true;

            await db.transactions.update(linkedTx.id, {
              migratedTo: "recurringOccurrence",
              isDeleted: true,
              deletedAt: now,
              updatedAt: now,
            });
            report.recurringDeduplicated++;
            report.legacyTransactionsArchived++;
          }
        }

        if (changed) {
          await db.recurringOccurrences.update(occ.id, {
            ...updates,
            updatedAt: now,
          });
          report.occurrencesNormalized++;
        }
      }

      // Clean up pending recurring ghost txs or standalone bill_payment/subscription txs
      for (const tx of allTx) {
        if (tx.isDeleted || tx.migratedTo || tx.groupId) continue;

        if (tx.isPending && tx.recurringItemId) {
          await db.transactions.update(tx.id, {
            migratedTo: "recurringOccurrence_pending",
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
          report.recurringDeduplicated++;
          report.legacyTransactionsArchived++;
          continue;
        }

        if (
          (tx.type === "bill_payment" || tx.type === "subscription") &&
          tx.recurringItemId
        ) {
          const ymd = DateUtils.getCalendarDate(tx.date);
          const identity = `${tx.recurringItemId}_${ymd}`;
          if (!occMap.has(identity) && itemMap.has(tx.recurringItemId)) {
            const newOcc: RecurringOccurrence = {
              id: identity,
              recurringId: tx.recurringItemId,
              occurrenceDate: ymd,
              paymentDeadline: ymd,
              identity,
              status: "paid",
              amount: tx.amount,
              actualAmount: tx.amount,
              actualDate: ymd,
              paidAt: tx.createdAt || now,
              notes: tx.note,
              receiptUrl: tx.receiptUrl,
              createdAt: tx.createdAt || now,
              updatedAt: now,
              isDeleted: false,
            };
            await db.recurringOccurrences.put(newOcc);
            occMap.set(identity, newOcc);
            report.occurrencesNormalized++;
          }
          await db.transactions.update(tx.id, {
            migratedTo: "recurringOccurrence",
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
          report.recurringDeduplicated++;
          report.legacyTransactionsArchived++;
        }
      }

      // ------------------------------------------------------------------
      // 2. Migrate Person loans (`Loan` with `personId`) & People txs
      // ------------------------------------------------------------------
      const personLoanAgreementMap = new Map<string, string>(); // loanId -> agreementId

      for (const loan of allLoans) {
        if (loan.isDeleted) continue;

        if (loan.personId) {
          const agreementId = `ag_${loan.id}`;
          const existingAg = await db.peopleAgreements.get(agreementId);
          if (!existingAg) {
            const repType =
              loan.repaymentType ||
              (loan.template === "monthly_interest"
                ? "interest"
                : loan.template === "emi" || loan.template === "installment"
                  ? "emi"
                  : "one-time");
            const agreement: PersonAgreement = {
              id: agreementId,
              personId: loan.personId,
              direction: loan.type === "given" ? "lent" : "borrowed",
              title: loan.name,
              principalAmount: loan.principalAmount,
              startDate: DateUtils.getCalendarDate(loan.startDate),
              dueDate: loan.dueDate || loan.endDate
                ? DateUtils.getCalendarDate(loan.dueDate || loan.endDate)
                : undefined,
              repaymentType: repType,
              emiMethod:
                loan.emiMethod ||
                (loan.emiAmount && !loan.durationMonths
                  ? "fixed_emi"
                  : "installment_count"),
              tenureMonths: loan.durationMonths,
              emiAmount: loan.emiAmount,
              emiStartDate: loan.emiStartDate
                ? DateUtils.getCalendarDate(loan.emiStartDate)
                : undefined,
              monthlyInterestRate:
                loan.monthlyInterestRate ??
                (repType === "interest" ? loan.interestRate : undefined),
              status: loan.status === "closed" ? "settled" : "active",
              notes: loan.notes,
              receiptUrl: loan.receiptUrl,
              category: loan.category,
              createdAt: loan.createdAt || now,
              updatedAt: now,
              isDeleted: false,
            };
            await db.peopleAgreements.put(agreement);
            report.peopleAgreementsCreated++;
          }
          personLoanAgreementMap.set(loan.id, agreementId);

          // Archive migrated person Loan from Debts table so it doesn't show twice
          await db.loans.update(loan.id, {
            isArchived: true,
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
        } else {
          // Institutional / Standalone Debt
          const repType =
            loan.repaymentType ||
            (loan.template === "monthly_interest"
              ? "interest"
              : loan.template === "emi" || loan.template === "installment"
                ? "emi"
                : "one-time");
          await db.loans.update(loan.id, {
            repaymentType: repType,
            creditorType: loan.creditorType || "institution",
            monthlyInterestRate:
              loan.monthlyInterestRate ??
              (repType === "interest" ? loan.interestRate : loan.monthlyInterestRate),
            updatedAt: now,
          });
          report.debtsNormalized++;
        }
      }

      // First pass: create PersonAgreements for `loan_given` / `loan_received` transactions with `personId`
      const latestPersonAgreementByKey = new Map<string, string>();
      for (const tx of allTx) {
        if (tx.isDeleted || tx.migratedTo || tx.groupId) continue;
        if (
          (tx.type === "loan_given" || tx.type === "loan_received") &&
          tx.personId
        ) {
          const agreementId = tx.loanId && personLoanAgreementMap.has(tx.loanId)
            ? personLoanAgreementMap.get(tx.loanId)!
            : `ag_${tx.id}`;

          const existingAg = await db.peopleAgreements.get(agreementId);
          if (!existingAg) {
            const rp = tx.repaymentPlan;
            const repType =
              rp?.type === "interest"
                ? "interest"
                : rp?.type === "installments" || rp?.type === "standard-emi" || rp?.type === "emi"
                  ? "emi"
                  : "one-time";

            const agreement: PersonAgreement = {
              id: agreementId,
              personId: tx.personId,
              direction: tx.type === "loan_given" ? "lent" : "borrowed",
              title: tx.title || tx.note || (tx.type === "loan_given" ? "Lent Money" : "Borrowed Money"),
              principalAmount: tx.amount,
              startDate: DateUtils.getCalendarDate(tx.date),
              dueDate: rp?.dueDate || tx.dueDate
                ? DateUtils.getCalendarDate(rp?.dueDate || tx.dueDate)
                : undefined,
              repaymentType: repType,
              emiMethod:
                rp?.emiMethod ||
                (rp?.emiAmount && !rp?.tenureMonths
                  ? "fixed_emi"
                  : "installment_count"),
              tenureMonths: rp?.tenureMonths,
              emiAmount: rp?.emiAmount,
              emiStartDate: rp?.emiStartDate
                ? DateUtils.getCalendarDate(rp.emiStartDate)
                : undefined,
              monthlyInterestRate: rp?.interestRate,
              status: "active",
              notes: tx.note,
              receiptUrl: tx.receiptUrl,
              category: tx.category !== "Person Ledger" ? tx.category : undefined,
              createdAt: tx.createdAt || now,
              updatedAt: now,
              isDeleted: false,
            };
            await db.peopleAgreements.put(agreement);
            report.peopleAgreementsCreated++;
          }

          latestPersonAgreementByKey.set(
            `${tx.personId}_${tx.type === "loan_given" ? "lent" : "borrowed"}`,
            agreementId,
          );
          if (tx.loanId) {
            personLoanAgreementMap.set(tx.loanId, agreementId);
          }

          await db.transactions.update(tx.id, {
            migratedTo: "peopleAgreements",
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
          report.legacyTransactionsArchived++;
        }
      }

      // Second pass: migrate Person repayments & Debt repayments
      for (const tx of allTx) {
        if (tx.isDeleted || tx.migratedTo || tx.groupId) continue;

        const isLoanTx =
          tx.type === "loan_payment" ||
          tx.type === "interest" ||
          (tx.type === "refund" && (tx.personId || tx.loanId)) ||
          tx.type === "loan_given" ||
          tx.type === "loan_received";

        if (!isLoanTx) continue;

        const linkedLoan = tx.loanId ? loanMap.get(tx.loanId) : undefined;
        const isPersonScoped =
          Boolean(tx.personId) ||
          (tx.loanId && personLoanAgreementMap.has(tx.loanId));

        if (isPersonScoped && tx.personId) {
          if (tx.type === "loan_payment" || tx.type === "refund" || tx.type === "interest") {
            const inferredDir: "lent" | "borrowed" =
              linkedLoan?.type === "received"
                ? "borrowed"
                : linkedLoan?.type === "given"
                  ? "lent"
                  : tx.type === "refund"
                    ? "lent"
                    : "borrowed";

            let agreementId =
              (tx.loanId && personLoanAgreementMap.get(tx.loanId)) ||
              latestPersonAgreementByKey.get(`${tx.personId}_${inferredDir}`) ||
              latestPersonAgreementByKey.get(`${tx.personId}_lent`) ||
              latestPersonAgreementByKey.get(`${tx.personId}_borrowed`);

            if (!agreementId) {
              agreementId = `ag_legacy_${tx.personId}_${inferredDir}`;
              const existingFallback = await db.peopleAgreements.get(agreementId);
              if (!existingFallback) {
                await db.peopleAgreements.put({
                  id: agreementId,
                  personId: tx.personId,
                  direction: inferredDir,
                  title: "Legacy Balance",
                  principalAmount: tx.amount,
                  startDate: DateUtils.getCalendarDate(tx.date),
                  repaymentType: "one-time",
                  status: "active",
                  createdAt: tx.createdAt || now,
                  updatedAt: now,
                  isDeleted: false,
                });
                report.peopleAgreementsCreated++;
              }
            }

            const repId = `prep_${tx.id}`;
            if (!(await db.peopleRepayments.get(repId))) {
              const isInterestOnly = tx.type === "interest";
              const pAmt = isInterestOnly
                ? 0
                : tx.principalAmount ?? round2(Math.max(0, tx.amount - (tx.interestAmount || 0)));
              const iAmt = isInterestOnly ? tx.amount : tx.interestAmount ?? 0;

              const rep: PersonRepayment = {
                id: repId,
                agreementId,
                personId: tx.personId,
                direction: inferredDir,
                amount: tx.amount,
                principalAmount: pAmt,
                interestAmount: iAmt,
                paymentKind: isInterestOnly
                  ? "interest_only"
                  : tx.monthIndex
                    ? "emi_installment"
                    : iAmt > 0
                      ? "principal_and_interest"
                      : "one_time",
                monthIndex: tx.monthIndex,
                date: DateUtils.getCalendarDate(tx.date),
                notes: tx.note,
                receiptUrl: tx.receiptUrl,
                createdAt: tx.createdAt || now,
                updatedAt: now,
                isDeleted: false,
              };
              await db.peopleRepayments.put(rep);
              report.peopleRepaymentsCreated++;
            }
          }

          await db.transactions.update(tx.id, {
            migratedTo: "peopleRepayments",
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
          report.legacyTransactionsArchived++;
        } else if (tx.loanId && linkedLoan) {
          if (tx.type === "loan_payment" || tx.type === "interest" || tx.type === "refund") {
            const repId = `drep_${tx.id}`;
            if (!(await db.debtRepayments.get(repId))) {
              const isInterestOnly = tx.type === "interest";
              const pAmt = isInterestOnly
                ? 0
                : tx.principalAmount ?? round2(Math.max(0, tx.amount - (tx.interestAmount || 0)));
              const iAmt = isInterestOnly ? tx.amount : tx.interestAmount ?? 0;

              const rep: DebtRepayment = {
                id: repId,
                loanId: tx.loanId,
                amount: tx.amount,
                principalAmount: pAmt,
                interestAmount: iAmt,
                paymentKind: isInterestOnly
                  ? "interest_only"
                  : tx.monthIndex
                    ? "emi_installment"
                    : iAmt > 0
                      ? "principal_and_interest"
                      : "one_time",
                monthIndex: tx.monthIndex,
                date: DateUtils.getCalendarDate(tx.date),
                notes: tx.note,
                receiptUrl: tx.receiptUrl,
                createdAt: tx.createdAt || now,
                updatedAt: now,
                isDeleted: false,
              };
              await db.debtRepayments.put(rep);
              report.debtRepaymentsCreated++;
            }
          }

          await db.transactions.update(tx.id, {
            migratedTo: "debtRepayments",
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
          report.legacyTransactionsArchived++;
        } else if (tx.type === "loan_given" || tx.type === "loan_received" || tx.type === "loan_payment" || tx.type === "interest") {
          await db.transactions.update(tx.id, {
            migratedTo: "loans",
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
          report.legacyTransactionsArchived++;
        }
      }

      // ------------------------------------------------------------------
      // 3. Migrate Savings transactions -> `db.savingsContributions`
      // ------------------------------------------------------------------
      const goalsById = new Map(allGoals.map((g) => [g.id, g]));
      for (const tx of allTx) {
        if (tx.isDeleted || tx.migratedTo || tx.groupId) continue;
        if (tx.type !== "saving") continue;

        const targetGoalId = tx.savingsGoalId;
        if (targetGoalId && goalsById.has(targetGoalId)) {
          const cid = `scon_${tx.id}`;
          if (!(await db.savingsContributions.get(cid))) {
            const contrib: SavingsContribution = {
              id: cid,
              goalId: targetGoalId,
              amount: Math.abs(tx.amount),
              date: DateUtils.getCalendarDate(tx.date),
              kind: "contribution",
              notes: tx.note,
              receiptUrl: tx.receiptUrl,
              createdAt: tx.createdAt || now,
              updatedAt: now,
              isDeleted: false,
            };
            await db.savingsContributions.put(contrib);
            report.savingsContributionsCreated++;
          }
        }

        await db.transactions.update(tx.id, {
          migratedTo: "savingsContributions",
          isDeleted: true,
          deletedAt: now,
          updatedAt: now,
        });
        report.legacyTransactionsArchived++;
      }

      // Ensure goals with legacy currentAmount > 0 and no contributions retain their saved balance
      const allContribs = await db.savingsContributions.toArray();
      for (const goal of allGoals) {
        if (goal.isDeleted) continue;
        const goalContribs = allContribs.filter(
          (c) => !c.isDeleted && c.goalId === goal.id,
        );
        if (goalContribs.length === 0 && (goal.currentAmount || 0) > 0) {
          await db.savingsContributions.put({
            id: `scon_init_${goal.id}`,
            goalId: goal.id,
            amount: goal.currentAmount!,
            date: DateUtils.getCalendarDate(
              new Date(goal.createdAt || now).toISOString().split("T")[0],
            ),
            kind: "contribution",
            notes: "Migrated saved balance",
            createdAt: goal.createdAt || now,
            updatedAt: now,
            isDeleted: false,
          });
          report.savingsContributionsCreated++;
        }
      }

      // ------------------------------------------------------------------
      // 4. Normalize Investments -> Simple Register + decouple legacy buy/sell txs
      // ------------------------------------------------------------------
      const invBuyTotals = new Map<string, number>();
      for (const tx of allTx) {
        if (tx.isDeleted || tx.migratedTo || tx.groupId) continue;
        if (
          tx.type === "investment" ||
          tx.type === "investment_buy" ||
          tx.type === "investment_sell"
        ) {
          if (tx.investmentId && tx.type !== "investment_sell") {
            invBuyTotals.set(
              tx.investmentId,
              (invBuyTotals.get(tx.investmentId) || 0) + tx.amount,
            );
          } else if (!tx.investmentId && tx.type !== "investment_sell") {
            const invId = `inv_${tx.id}`;
            if (!(await db.investments.get(invId))) {
              await db.investments.put({
                id: invId,
                name: tx.title || tx.note || tx.category || "Investment",
                type: "other",
                investmentType: "Other",
                amountInvested: tx.amount,
                investedAmount: tx.amount,
                investmentDate: DateUtils.getCalendarDate(tx.date),
                category: tx.category,
                notes: tx.note,
                receiptUrl: tx.receiptUrl,
                status: "active",
                createdAt: tx.createdAt || now,
                updatedAt: now,
                isDeleted: false,
              });
              report.investmentsNormalized++;
            }
          }

          await db.transactions.update(tx.id, {
            migratedTo: "investments",
            isDeleted: true,
            deletedAt: now,
            updatedAt: now,
          });
          report.legacyTransactionsArchived++;
        }
      }

      for (const inv of allInvestments) {
        if (inv.isDeleted) continue;
        const fromTxs = invBuyTotals.get(inv.id) || 0;
        const normalizedAmount = round2(
          inv.amountInvested ?? inv.investedAmount ?? fromTxs ?? 0,
        );
        const normalizedType = InvestmentEngine.getDisplayType(inv);
        const normalizedDate = inv.investmentDate
          ? DateUtils.getCalendarDate(inv.investmentDate)
          : new Date(inv.createdAt || now).toISOString().split("T")[0];

        await db.investments.update(inv.id, {
          amountInvested: normalizedAmount,
          investedAmount: normalizedAmount,
          investmentType: normalizedType,
          investmentDate: normalizedDate,
          updatedAt: now,
        });
        report.investmentsNormalized++;
      }
    });

    await db.migrationSnapshots.update(snapshotId, { report });

    if (typeof localStorage !== "undefined") {
      localStorage.setItem(MIGRATION_FLAG_KEY, "completed");
    }

    return report;
  },

  /**
   * Restores all IndexedDB tables atomically from the pre-migration snapshot.
   */
  async rollbackLastMigration(): Promise<boolean> {
    const snapshots = await db.migrationSnapshots.orderBy("createdAt").toArray();
    if (snapshots.length === 0) return false;

    const latest = snapshots[snapshots.length - 1];
    const tableObjects = SNAPSHOT_TABLES.map((name) => db.table(name));

    await db.transaction("rw", tableObjects, async () => {
      for (const tableName of SNAPSHOT_TABLES) {
        const table = db.table(tableName);
        await table.clear();
        const rows = latest.tables[tableName];
        if (Array.isArray(rows) && rows.length > 0) {
          await table.bulkPut(rows);
        }
      }
    });

    if (typeof localStorage !== "undefined") {
      localStorage.removeItem(MIGRATION_FLAG_KEY);
    }

    return true;
  },
};
