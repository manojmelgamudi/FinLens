import { v4 as uuidv4 } from "uuid";
import { db, getDbUserId } from "@/src/features/core/db/db";
import { Loan, DebtRepayment, RepaymentKind } from "@/src/features/core/types/types";
import {
  analyzeRepayment,
  loanToRepaymentTerms,
  RepaymentAnalysis,
} from "@/src/features/core/utils/RepaymentEngine";
import { validateCompletedTransactionDate } from "@/src/features/core/utils/date-policy";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { EventBus } from "@/src/features/core/services/EventBus";

/**
 * Independent Debts Engine backed by `db.loans` and `db.debtRepayments`.
 * Completely decoupled from Transactions, Cash Flow, and People.
 */
export const LoanEngine = {
  getLoanRepayments(
    loanId: string,
    repayments: DebtRepayment[],
  ): DebtRepayment[] {
    return repayments
      .filter((r) => r.loanId === loanId && !r.isDeleted)
      .sort((a, b) => a.date.localeCompare(b.date));
  },

  analyze(loan: Loan, repayments: DebtRepayment[]): RepaymentAnalysis {
    const terms = loanToRepaymentTerms(loan);
    const loanReps = this.getLoanRepayments(loan.id!, repayments);
    return analyzeRepayment(terms, loanReps);
  },

  calculateOutstanding(loan: Loan, repayments: DebtRepayment[]): number {
    return this.analyze(loan, repayments).outstandingPrincipal;
  },

  calculatePrincipalPaid(loan: Loan, repayments: DebtRepayment[]): number {
    return this.analyze(loan, repayments).principalPaid;
  },

  calculateInterestPaid(loan: Loan, repayments: DebtRepayment[]): number {
    return this.analyze(loan, repayments).interestPaid;
  },

  calculateProgress(loan: Loan, repayments: DebtRepayment[]): number {
    return this.analyze(loan, repayments).progressPercent;
  },

  calculateNextPayment(
    loan: Loan,
    repayments: DebtRepayment[],
  ): { amount: number; label: string; kind: RepaymentKind } {
    const analysis = this.analyze(loan, repayments);
    if (analysis.repaymentType === "interest") {
      return {
        amount: analysis.monthlyInterestDue,
        label: "Monthly Interest Due",
        kind: "interest_only",
      };
    }
    if (analysis.repaymentType === "emi") {
      return {
        amount: analysis.nextDueAmount ?? loan.emiAmount ?? analysis.outstandingPrincipal,
        label: "Next EMI Installment",
        kind: "emi_installment",
      };
    }
    return {
      amount: analysis.outstandingPrincipal,
      label: "One-Time Repayment",
      kind: "one_time",
    };
  },

  async createLoan(
    data: Omit<Loan, "id" | "createdAt" | "updatedAt" | "status">,
  ): Promise<string> {
    if (data.startDate) {
      validateCompletedTransactionDate(data.startDate);
    }
    const id = uuidv4();
    const now = Date.now();
    const newLoan: Loan = {
      ...data,
      type: data.type || "received",
      id,
      userId: data.userId || getDbUserId(),
      module: "debts",
      recordType: "debt",
      status: "active",
      isArchived: false,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    };
    await db.loans.add(newLoan);
    EventBus.emit("lifecycle:changed", {
      module: "debts",
      recordId: id,
      action: "edit",
      newStatus: "active",
    });
    return id;
  },

  async addPayment(
    loan: Loan,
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
      module: "debts",
      recordId: loan.id!,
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

  async skipInstallment(loanId: string, monthIndex: number, idempotencyKey?: string): Promise<void> {
    await TransactionLifecycleService.skip({
      module: "debts",
      recordId: loanId,
      monthIndex,
      idempotencyKey,
    });
  },

  async closeLoan(loanId: string): Promise<void> {
    await TransactionLifecycleService.complete({
      module: "debts",
      recordId: loanId,
    });
  },

  async cancelLoan(loanId: string): Promise<void> {
    await TransactionLifecycleService.cancel({
      module: "debts",
      recordId: loanId,
    });
  },

  async archiveLoan(loanId: string, allowActiveArchive = false): Promise<void> {
    await TransactionLifecycleService.archive({
      module: "debts",
      recordId: loanId,
      recordType: "debt",
      allowActiveArchive,
    });
  },

  async restoreLoan(loanId: string): Promise<void> {
    await TransactionLifecycleService.restore({
      module: "debts",
      recordId: loanId,
      recordType: "debt",
    });
  },
};
