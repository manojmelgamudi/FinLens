import { Transaction, TransactionType } from "../types/types";
import { FinancialEngine } from "./FinancialEngine";

export type FinancialClassification =
  | "EXPENSE"
  | "INCOME"
  | "INTERNAL_TRANSFER"
  | "INVESTMENT_CONTRIBUTION"
  | "INVESTMENT_WITHDRAWAL"
  | "LOAN_RECEIVABLE_CREATED"
  | "LOAN_RECEIVABLE_REPAYMENT"
  | "LOAN_PAYABLE_CREATED"
  | "LOAN_PAYABLE_REPAYMENT"
  | "DEBT_INTEREST"
  | "REFUND"
  | "ADJUSTMENT"
  | "UNKNOWN";

export function classifyFinancialEvent(transaction: Transaction): FinancialClassification {
  switch (transaction.type) {
    case "expense":
    case "bill_payment":
    case "subscription":
      return "EXPENSE";
      
    case "income":
      return "INCOME";
      
    case "transfer":
      return "INTERNAL_TRANSFER";
      
    case "investment_buy":
    case "saving":
    case "investment": // legacy
      return "INVESTMENT_CONTRIBUTION";
      
    case "investment_sell":
      return "INVESTMENT_WITHDRAWAL";
      
    case "loan_given":
      return "LOAN_RECEIVABLE_CREATED";
      
    case "loan_received":
      return "LOAN_PAYABLE_CREATED";
      
    case "interest":
      return "DEBT_INTEREST";
      
    case "loan_payment":
      // Since loan_payment doesn't inherently say if it's incoming or outgoing without
      // checking the linked loan, we classify it broadly. In strict accounting, 
      // it would depend on whether we gave the loan or received it.
      // But for pure "spending vs income" it's neither.
      return "LOAN_PAYABLE_REPAYMENT"; 

    case "refund":
      return "REFUND";
      
    case "adjustment":
      return "ADJUSTMENT";
      
    case "group_expense":
      return "EXPENSE";

    case "group_settlement_paid":
    case "group_settlement_received":
      return "INTERNAL_TRANSFER"; // Settlements don't affect income/expense

    default:
      return "UNKNOWN";
  }
}

/**
 * Determines if a transaction should be counted as regular spending.
 * DEPRECATED: Use FinancialEngine.getRecognizedExpense(t) > 0 instead.
 */
export function isSpending(t: any): boolean {
  return FinancialEngine.getRecognizedExpense(t as Transaction) !== 0;
}

/**
 * Determines if a transaction should be counted as regular income.
 * DEPRECATED: Use FinancialEngine.getRecognizedIncome(t) > 0 instead.
 */
export function isIncome(t: any): boolean {
  return FinancialEngine.getRecognizedIncome(t as Transaction) !== 0;
}

/**
 * Returns the effective financial amount for a transaction in a spending/income context.
 * DEPRECATED: Use FinancialEngine.getRecognizedExpense(t) or getRecognizedIncome(t).
 */
export function getFinancialAmount(t: any): number {
  const expense = FinancialEngine.getRecognizedExpense(t as Transaction);
  if (expense !== 0) return expense;
  return Math.abs(t.amount);
}

/**
 * Determines if a transaction is a transfer between owned accounts.
 */
export function isTransfer(t: { type: TransactionType }): boolean {
  return ["transfer"].includes(t.type);
}

/**
 * Determines if a transaction is a loan operation (principal, interest, etc.).
 */
export function isLoan(t: { type: TransactionType }): boolean {
  return ["loan_given", "loan_received", "loan_payment", "interest"].includes(t.type);
}

/**
 * Determines if a transaction is an investment operation.
 */
export function isInvestment(t: { type: TransactionType }): boolean {
  return ["investment_buy", "investment_sell", "investment", "saving"].includes(t.type);
}
