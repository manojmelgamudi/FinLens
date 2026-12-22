import {
  Transaction,
  Account,
  RecurringItem,
  RecurringOccurrence,
} from "../types/types";
import { DateUtils } from "./dateUtils";

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface CashFlowRange {
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string;   // YYYY-MM-DD inclusive
}

export interface CashFlowSummary {
  actualIncome: number;
  actualExpense: number;
  actualNet: number;
  projectedIncome: number;
  projectedExpense: number;
  overdueExpense: number;
  projectedNet: number;
  transactionExpenseCount: number;
  paidRecurringExpenseCount: number;
  transactionIncomeCount: number;
  paidRecurringIncomeCount: number;
}

export class FinancialEngine {
  static round2 = round2;

  /**
   * Determines whether a YYYY-MM-DD / ISO date string falls within a calendar date range.
   */
  static isDateInRange(dateStr: string | undefined, range: CashFlowRange): boolean {
    if (!dateStr) return false;
    const cal = DateUtils.getCalendarDate(dateStr);
    if (!cal) return false;
    return cal >= range.startDate && cal <= range.endDate;
  }

  /**
   * Returns the recognized Expense amount from a daily Transaction record.
   * Independent modules (People, Debts, Savings Goals, Investments, Groups, Transfers),
   * archived, cancelled, skipped, and migrated recurring payment duplicates return 0.
   */
  static getRecognizedExpense(transaction: Transaction): number {
    if (!transaction || transaction.isDeleted || transaction.isArchived) return 0;
    if (
      transaction.status === "cancelled" ||
      transaction.status === "skipped" ||
      transaction.status === "archived"
    ) {
      return 0;
    }
    if (transaction.migratedTo) return 0;
    if (transaction.category === "Person Ledger") return 0;
    if (transaction.groupId) return 0;

    // Pending partial transaction counts only the paidAmount portion so far
    if (transaction.isPending) {
      if (transaction.status === "partial" && (transaction.paidAmount ?? 0) > 0) {
        if (["expense", "bill_payment", "subscription"].includes(transaction.type)) {
          return round2(Math.abs(transaction.paidAmount!));
        }
      }
      return 0;
    }

    switch (transaction.type) {
      case "expense":
        return round2(Math.abs(transaction.amount));
      case "bill_payment":
      case "subscription":
        // Legacy pre-migration recurring tx: only count if not already superseded by migratedTo
        return transaction.occurrenceId ? 0 : round2(Math.abs(transaction.amount));
      case "refund":
        // Explicit expense refund without loan/person link
        if (transaction.loanId || transaction.personId) return 0;
        return round2(-Math.abs(transaction.amount));
      default:
        return 0;
    }
  }

  /**
   * Returns the recognized Income amount from a daily Transaction record.
   */
  static getRecognizedIncome(transaction: Transaction): number {
    if (!transaction || transaction.isDeleted || transaction.isArchived) return 0;
    if (
      transaction.status === "cancelled" ||
      transaction.status === "skipped" ||
      transaction.status === "archived"
    ) {
      return 0;
    }
    if (transaction.migratedTo) return 0;
    if (transaction.category === "Person Ledger") return 0;
    if (transaction.groupId) return 0;

    if (transaction.isPending) {
      if (
        transaction.status === "partial" &&
        (transaction.paidAmount ?? 0) > 0 &&
        transaction.type === "income"
      ) {
        return round2(Math.abs(transaction.paidAmount!));
      }
      return 0;
    }

    if (transaction.type === "income") {
      return round2(Math.abs(transaction.amount));
    }
    return 0;
  }

  /**
   * Effective calendar date for a RecurringOccurrence (actualDate once paid, else occurrenceDate).
   */
  static getOccurrenceEffectiveDate(occurrence: RecurringOccurrence): string {
    return DateUtils.getCalendarDate(occurrence.actualDate || occurrence.occurrenceDate);
  }

  /**
   * Recognized Expense from a PAID or PARTIAL RecurringOccurrence (excluding recurring_income).
   * Unpaid, skipped, cancelled, and archived occurrences NEVER count as actual expenses.
   */
  static getPaidOccurrenceExpense(
    occurrence: RecurringOccurrence,
    recurringItem?: RecurringItem,
  ): number {
    if (!occurrence || occurrence.isDeleted || occurrence.isArchived) return 0;
    if (recurringItem?.isDeleted) return 0;
    if (recurringItem?.type === "recurring_income") return 0;
    if (occurrence.status === "paid") {
      return round2(Math.abs(occurrence.actualAmount ?? occurrence.paidAmount ?? occurrence.amount ?? 0));
    }
    if (occurrence.status === "partial" && (occurrence.paidAmount ?? 0) > 0) {
      return round2(Math.abs(occurrence.paidAmount!));
    }
    return 0;
  }

  /**
   * Recognized Income from a PAID or PARTIAL recurring_income occurrence.
   */
  static getPaidOccurrenceIncome(
    occurrence: RecurringOccurrence,
    recurringItem?: RecurringItem,
  ): number {
    if (!occurrence || occurrence.isDeleted || occurrence.isArchived) return 0;
    if (recurringItem?.isDeleted) return 0;
    if (recurringItem?.type !== "recurring_income") return 0;
    if (occurrence.status === "paid") {
      return round2(Math.abs(occurrence.actualAmount ?? occurrence.paidAmount ?? occurrence.amount ?? 0));
    }
    if (occurrence.status === "partial" && (occurrence.paidAmount ?? 0) > 0) {
      return round2(Math.abs(occurrence.paidAmount!));
    }
    return 0;
  }

  /**
   * Sums total recognized Expense across Transactions + Paid/Partial Recurring Occurrences.
   */
  static calculateCombinedSpending(
    transactions: Transaction[],
    occurrences: RecurringOccurrence[] = [],
    recurringItems: RecurringItem[] = [],
  ): number {
    const itemMap = new Map(recurringItems.map((item) => [item.id, item]));
    const txTotal = transactions.reduce(
      (sum, tx) => sum + this.getRecognizedExpense(tx),
      0,
    );
    const occTotal = occurrences.reduce(
      (sum, occ) =>
        sum + this.getPaidOccurrenceExpense(occ, itemMap.get(occ.recurringId)),
      0,
    );
    return round2(txTotal + occTotal);
  }

  /**
   * Sums total recognized Income across Transactions + Paid/Partial Recurring Income Occurrences.
   */
  static calculateCombinedIncome(
    transactions: Transaction[],
    occurrences: RecurringOccurrence[] = [],
    recurringItems: RecurringItem[] = [],
  ): number {
    const itemMap = new Map(recurringItems.map((item) => [item.id, item]));
    const txTotal = transactions.reduce(
      (sum, tx) => sum + this.getRecognizedIncome(tx),
      0,
    );
    const occTotal = occurrences.reduce(
      (sum, occ) =>
        sum + this.getPaidOccurrenceIncome(occ, itemMap.get(occ.recurringId)),
      0,
    );
    return round2(txTotal + occTotal);
  }

  /**
   * Unified Cash Flow calculation for any date range.
   * - Actual Cash Flow = Income Transactions + Paid/Partial Recurring Income - Expense Transactions - Paid/Partial Recurring Expenses
   * - Projected Obligations = Unpaid Recurring (upcoming, pending, overdue, plus remaining on active partial) in range
   * - Strictly excludes People, Debts, Savings Goals, Investments, Groups, Archived, Skipped, and Cancelled records.
   */
  static calculateCashFlowSummary(
    transactions: Transaction[],
    occurrences: RecurringOccurrence[],
    recurringItems: RecurringItem[],
    range?: CashFlowRange,
  ): CashFlowSummary {
    const itemMap = new Map(recurringItems.map((item) => [item.id, item]));

    let actualIncome = 0;
    let actualExpense = 0;
    let projectedIncome = 0;
    let projectedExpense = 0;
    let overdueExpense = 0;
    let transactionExpenseCount = 0;
    let paidRecurringExpenseCount = 0;
    let transactionIncomeCount = 0;
    let paidRecurringIncomeCount = 0;

    for (const tx of transactions) {
      if (tx.isDeleted || tx.isArchived) continue;
      if (range && !this.isDateInRange(tx.date, range)) continue;

      const inc = this.getRecognizedIncome(tx);
      if (inc > 0) {
        actualIncome += inc;
        transactionIncomeCount++;
      }

      const exp = this.getRecognizedExpense(tx);
      if (exp !== 0) {
        actualExpense += exp;
        transactionExpenseCount++;
      }
    }

    const today = DateUtils.todayCalendarDate();

    for (const occ of occurrences) {
      if (
        occ.isDeleted ||
        occ.isArchived ||
        occ.status === "cancelled" ||
        occ.status === "skipped"
      ) {
        continue;
      }
      const parent = itemMap.get(occ.recurringId);
      if (!parent || parent.isDeleted) continue;

      if (occ.status === "paid" || occ.status === "partial") {
        const effDate = this.getOccurrenceEffectiveDate(occ);
        const inRange = !range || this.isDateInRange(effDate, range);

        if (inRange) {
          const paidAmt =
            occ.status === "paid"
              ? round2(Math.abs(occ.actualAmount ?? occ.paidAmount ?? occ.amount ?? 0))
              : round2(Math.abs(occ.paidAmount ?? 0));
          if (paidAmt > 0) {
            if (parent.type === "recurring_income") {
              actualIncome += paidAmt;
              paidRecurringIncomeCount++;
            } else {
              actualExpense += paidAmt;
              paidRecurringExpenseCount++;
            }
          }
        }

        // If partial and parent template is still active, include unpaid remaining in projected obligations
        if (
          occ.status === "partial" &&
          !parent.isArchived &&
          parent.status !== "cancelled" &&
          parent.status !== "stopped"
        ) {
          const dueYmd = DateUtils.getCalendarDate(occ.occurrenceDate);
          if (!range || this.isDateInRange(dueYmd, range)) {
            const rem = round2(
              Math.max(
                0,
                occ.remainingAmount ?? (occ.amount ?? parent.amount ?? 0) - (occ.paidAmount || 0),
              ),
            );
            if (rem > 0) {
              if (parent.type === "recurring_income") {
                projectedIncome += rem;
              } else {
                projectedExpense += rem;
                const deadlineYmd = DateUtils.getCalendarDate(
                  occ.paymentDeadline || occ.occurrenceDate,
                );
                if (deadlineYmd < today) {
                  overdueExpense += rem;
                }
              }
            }
          }
        }
      } else if (
        !parent.isArchived &&
        parent.status !== "cancelled" &&
        parent.status !== "stopped" &&
        (occ.status === "upcoming" ||
          occ.status === "pending" ||
          occ.status === "due" ||
          occ.status === "overdue")
      ) {
        const dueYmd = DateUtils.getCalendarDate(occ.occurrenceDate);
        if (range && !this.isDateInRange(dueYmd, range)) continue;

        const amt = round2(Math.abs(occ.remainingAmount ?? occ.amount ?? parent.amount ?? 0));
        if (parent.type === "recurring_income") {
          projectedIncome += amt;
        } else {
          projectedExpense += amt;
          const deadlineYmd = DateUtils.getCalendarDate(
            occ.paymentDeadline || occ.occurrenceDate,
          );
          if (occ.status === "overdue" || deadlineYmd < today) {
            overdueExpense += amt;
          }
        }
      }
    }

    actualIncome = round2(actualIncome);
    actualExpense = round2(actualExpense);
    projectedIncome = round2(projectedIncome);
    projectedExpense = round2(projectedExpense);
    overdueExpense = round2(overdueExpense);

    return {
      actualIncome,
      actualExpense,
      actualNet: round2(actualIncome - actualExpense),
      projectedIncome,
      projectedExpense,
      overdueExpense,
      projectedNet: round2(projectedIncome - projectedExpense),
      transactionExpenseCount,
      paidRecurringExpenseCount,
      transactionIncomeCount,
      paidRecurringIncomeCount,
    };
  }

  /**
   * Legacy helper kept for backward compatibility in simple transaction-only callers.
   */
  static calculateTotalSpending(transactions: Transaction[]): number {
    return round2(
      transactions.reduce((sum, tx) => sum + this.getRecognizedExpense(tx), 0),
    );
  }

  /**
   * Legacy helper kept for backward compatibility in simple transaction-only callers.
   */
  static calculateTotalIncome(transactions: Transaction[]): number {
    return round2(
      transactions.reduce((sum, tx) => sum + this.getRecognizedIncome(tx), 0),
    );
  }

  /**
   * Computes current month / overall net cash flow replacing the old Available Balance metric.
   */
  static calculateHomeCashFlow(
    transactions: Transaction[],
    occurrences: RecurringOccurrence[] = [],
    recurringItems: RecurringItem[] = [],
    range?: CashFlowRange,
  ): number {
    return this.calculateCashFlowSummary(
      transactions,
      occurrences,
      recurringItems,
      range,
    ).actualNet;
  }

  /** @deprecated Accounts module retired; kept only for archived /accounts read-only display */
  static getAccountEffect(transaction: Transaction, accountId: string): number {
    if (transaction.isPending || transaction.isDeleted) return 0;
    if (transaction.category === "Person Ledger") return 0;
    let delta = 0;
    if (transaction.accountId === accountId) {
      if (transaction.type === "transfer" || transaction.toAccountId) {
        delta -= transaction.amount;
      } else if (
        ["income", "loan_received", "refund", "adjustment", "investment_sell", "group_settlement_received"].includes(
          transaction.type,
        )
      ) {
        delta += transaction.amount;
      } else {
        delta -= transaction.amount;
      }
    }
    if (transaction.toAccountId === accountId) {
      if (transaction.type === "transfer" || transaction.accountId) {
        delta += transaction.amount;
      }
    }
    return delta;
  }

  /** @deprecated Accounts module retired */
  static computeAccountBalance(accountId: string, transactions: Transaction[]): number {
    return round2(
      transactions
        .filter((t) => !t.isDeleted && !t.isPending && t.category !== "Person Ledger")
        .filter((t) => t.accountId === accountId || t.toAccountId === accountId)
        .reduce((bal, tx) => bal + this.getAccountEffect(tx, accountId), 0),
    );
  }

  /** @deprecated Accounts module retired */
  static isSpendableAccount(account: Account): boolean {
    return ["cash", "bank", "upi", "wallet"].includes(account.type);
  }

  /** @deprecated Replaced by Cash Flow */
  static calculateAvailableBalance(_accounts: Account[], transactions: Transaction[]): number {
    return this.calculateHomeCashFlow(transactions);
  }

  /** @deprecated Replaced by calculateHomeCashFlow */
  static calculateHomeAvailableBalance(transactions: Transaction[]): number {
    return this.calculateHomeCashFlow(transactions);
  }
}
