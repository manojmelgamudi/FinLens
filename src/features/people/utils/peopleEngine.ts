import { v4 as uuidv4 } from "uuid";
import { db, getDbUserId } from "@/src/features/core/db/db";
import {
  PersonAgreement,
  PersonRepayment,
  RepaymentKind,
} from "@/src/features/core/types/types";
import {
  analyzeRepayment,
  agreementToRepaymentTerms,
  RepaymentAnalysis,
} from "@/src/features/core/utils/RepaymentEngine";
import { validateCompletedTransactionDate } from "@/src/features/core/utils/date-policy";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { EventBus } from "@/src/features/core/services/EventBus";

/**
 * Independent People Lending & Borrowing Engine backed by
 * `db.peopleAgreements` and `db.peopleRepayments`.
 * Completely decoupled from Transactions, Debts, and Cash Flow.
 */
export const PeopleEngine = {
  getAgreementRepayments(
    agreementId: string,
    repayments: PersonRepayment[],
  ): PersonRepayment[] {
    return repayments
      .filter((r) => r.agreementId === agreementId && !r.isDeleted)
      .sort((a, b) => a.date.localeCompare(b.date));
  },

  analyzeAgreement(
    agreement: PersonAgreement,
    repayments: PersonRepayment[],
  ): RepaymentAnalysis {
    const terms = agreementToRepaymentTerms(agreement);
    const agReps = this.getAgreementRepayments(agreement.id, repayments);
    return analyzeRepayment(terms, agReps);
  },

  async createAgreement(
    data: Omit<PersonAgreement, "id" | "createdAt" | "updatedAt" | "status">,
  ): Promise<string> {
    if (data.startDate) {
      validateCompletedTransactionDate(data.startDate);
    }
    const now = Date.now();
    const id = uuidv4();
    const record: PersonAgreement = {
      ...data,
      id,
      userId: data.userId || getDbUserId(),
      module: "people",
      recordType: "agreement",
      status: "active",
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    };
    await db.peopleAgreements.add(record);
    EventBus.emit("lifecycle:changed", {
      module: "people",
      recordId: id,
      action: "edit",
      newStatus: "active",
    });
    return id;
  },

  async updateAgreement(
    id: string,
    updates: Partial<PersonAgreement>,
  ): Promise<void> {
    if (updates.startDate) {
      validateCompletedTransactionDate(updates.startDate);
    }
    await TransactionLifecycleService.edit({
      module: "people",
      recordId: id,
      recordType: "agreement",
      updates,
    });
    await this.syncAgreementStatus(id);
  },

  async deleteAgreement(id: string): Promise<void> {
    const now = Date.now();
    const reps = await db.peopleRepayments
      .where("agreementId")
      .equals(id)
      .toArray();
    for (const r of reps) {
      await db.peopleRepayments.update(r.id, { isDeleted: true, updatedAt: now });
    }
    await db.peopleAgreements.update(id, { isDeleted: true, updatedAt: now });
    EventBus.emit("lifecycle:changed", {
      module: "people",
      recordId: id,
      action: "cancel",
    });
  },

  async addRepayment(
    agreement: PersonAgreement,
    data: {
      amount: number;
      date: string;
      paymentKind: RepaymentKind;
      principalAmount?: number;
      interestAmount?: number;
      monthIndex?: number;
      notes?: string;
      receiptUrl?: string;
      customFields?: Record<string, any>;
      isPartial?: boolean;
      idempotencyKey?: string;
    },
  ): Promise<string> {
    const res = await TransactionLifecycleService.recordPayment({
      module: "people",
      recordId: agreement.id,
      amount: data.amount,
      date: data.date,
      paymentKind: data.paymentKind,
      principalAmount: data.principalAmount,
      interestAmount: data.interestAmount,
      monthIndex: data.monthIndex,
      note: data.notes,
      receiptUrl: data.receiptUrl,
      customFields: data.customFields,
      isPartialIntent: data.isPartial,
      idempotencyKey: data.idempotencyKey,
    });
    return res.paymentId || res.recordId;
  },

  async skipInstallment(agreementId: string, monthIndex: number, idempotencyKey?: string): Promise<void> {
    await TransactionLifecycleService.skip({
      module: "people",
      recordId: agreementId,
      monthIndex,
      idempotencyKey,
    });
  },

  async cancelAgreement(agreementId: string): Promise<void> {
    await TransactionLifecycleService.cancel({
      module: "people",
      recordId: agreementId,
    });
  },

  async archiveAgreement(agreementId: string, allowActiveArchive = false): Promise<void> {
    await TransactionLifecycleService.archive({
      module: "people",
      recordId: agreementId,
      recordType: "agreement",
      allowActiveArchive,
    });
  },

  async restoreAgreement(agreementId: string): Promise<void> {
    await TransactionLifecycleService.restore({
      module: "people",
      recordId: agreementId,
      recordType: "agreement",
    });
  },

  async updateRepayment(
    repaymentId: string,
    agreementId: string,
    updates: Partial<PersonRepayment>,
  ): Promise<void> {
    if (updates.date) {
      validateCompletedTransactionDate(updates.date);
    }
    const now = Date.now();
    await db.peopleRepayments.update(repaymentId, {
      ...updates,
      updatedAt: now,
    });
    await this.syncAgreementStatus(agreementId);
    EventBus.emit("lifecycle:changed", {
      module: "people",
      recordId: agreementId,
      action: "edit",
    });
  },

  async deleteRepayment(repaymentId: string, agreementId: string): Promise<void> {
    const now = Date.now();
    await db.peopleRepayments.update(repaymentId, {
      isDeleted: true,
      updatedAt: now,
    });
    await this.syncAgreementStatus(agreementId);
    EventBus.emit("lifecycle:changed", {
      module: "people",
      recordId: agreementId,
      action: "edit",
    });
  },

  async syncAgreementStatus(agreementId: string): Promise<void> {
    const ag = await db.peopleAgreements.get(agreementId);
    if (!ag || ag.isDeleted || ag.isArchived || ag.status === "cancelled") return;
    const reps = await db.peopleRepayments
      .where("agreementId")
      .equals(agreementId)
      .filter((r) => !r.isDeleted)
      .toArray();
    const analysis = this.analyzeAgreement(ag, reps);
    const now = Date.now();
    if (analysis.outstandingPrincipal <= 0.01 && ag.status !== "settled") {
      await db.peopleAgreements.update(agreementId, {
        status: "settled",
        settledAt: now,
        updatedAt: now,
      });
    } else if (analysis.outstandingPrincipal > 0.01 && ag.status === "settled") {
      await db.peopleAgreements.update(agreementId, {
        status: "active",
        settledAt: undefined,
        updatedAt: now,
      });
    }
  },
};
