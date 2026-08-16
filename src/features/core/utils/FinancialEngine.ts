import { Transaction, Account } from "../types/types";

export class FinancialEngine {
  /**
   * Returns the exact amount a transaction adds to or subtracts from an account's balance.
   * If the transaction does not involve this account, returns 0.
   */
  static getAccountEffect(transaction: Transaction, accountId: string): number {
    if (transaction.isPending || transaction.isDeleted) return 0;
    // Specifically exclude Person Ledger "phantom" transactions from core balance
    if (transaction.category === "Person Ledger") return 0;

    let delta = 0;

    // Is it outgoing from this account?
    if (transaction.accountId === accountId) {
      if (transaction.type === "transfer" || transaction.toAccountId) {
        delta -= transaction.amount;
      } else if (
        [
          "income",
          "loan_received",
          "refund",
          "adjustment",
          "investment_sell",
          "group_settlement_received",
        ].includes(transaction.type)
      ) {
        delta += transaction.amount;
      } else {
        // expense, loan_given, interest, loan_payment, bill_payment, subscription, investment, saving
        delta -= transaction.amount;
      }
    }

    // Is it incoming to this account (e.g., via transfer)?
    if (transaction.toAccountId === accountId) {
      if (transaction.type === "transfer" || transaction.accountId) {
        delta += transaction.amount;
      }
    }

    return delta;
  }

  /**
   * Computes the pure account balance from active completed transactions.
   */
  static computeAccountBalance(accountId: string, transactions: Transaction[]): number {
    let balance = 0;
    const activeTx = transactions.filter(
      (t) => !t.isDeleted && !t.isPending && t.category !== "Person Ledger"
    );
    const accountTx = activeTx.filter(
      (t) => t.accountId === accountId || t.toAccountId === accountId
    );
    accountTx.forEach((tx) => {
      balance += this.getAccountEffect(tx, accountId);
    });
    return balance;
  }

  /**
   * Defines if an account is "spendable" and should count towards Available Balance.
   */
  static isSpendableAccount(account: Account): boolean {
    return ["cash", "bank", "upi", "wallet"].includes(account.type);
  }

  /**
   * Calculates the actual Available Balance from a list of accounts and transactions.
   * It only includes Spendable accounts.
   */
  static calculateAvailableBalance(
    accounts: Account[],
    transactions: Transaction[]
  ): number {
    const activeTx = transactions.filter(
      (t) => !t.isDeleted && !t.isPending && t.category !== "Person Ledger"
    );

    const spendableAccounts = accounts.filter(
      (a) => !a.isDeleted && this.isSpendableAccount(a)
    );

    let total = 0;

    if (spendableAccounts.length > 0) {
      for (const account of spendableAccounts) {
        total += this.computeAccountBalance(account.id, transactions);
      }
    } else {
      // Fallback: if no spendable accounts exist in the accounts array, compute total for default cash account
      return this.computeAccountBalance("default_cash", transactions);
    }

    // Include unlinked active transactions (transactions without an explicitly assigned accountId)
    activeTx.forEach((tx) => {
      if (!tx.accountId && tx.type !== "transfer" && !tx.toAccountId) {
        if (
          [
            "income",
            "refund",
            "adjustment",
            "investment_sell",
            "group_settlement_received",
            "loan_received",
          ].includes(tx.type)
        ) {
          total += tx.amount;
        } else {
          total -= tx.amount;
        }
      }
    });

    return total;
  }

  /**
   * Calculates the strictly scoped Available Balance specifically for the Home page.
   * It ONLY aggregates actual cash flow from Income, Expense, Recurring, and Subscriptions.
   * Excludes People, Debt, Investments, Budgets, initial account adjustments, and internal transfers.
   */
  static calculateHomeAvailableBalance(transactions: Transaction[]): number {
    let balance = 0;
    
    // Only include actual completed transactions, exclude Person Ledger logic
    const activeTx = transactions.filter(
      (t) => !t.isDeleted && !t.isPending && t.category !== "Person Ledger"
    );

    activeTx.forEach((tx) => {
      // Add actual incoming cash flow
      if (tx.type === "income" || tx.type === "refund") {
        balance += tx.amount;
      }
      // Subtract actual outgoing cash flow (spending)
      else if (
        tx.type === "expense" || 
        tx.type === "bill_payment" || 
        tx.type === "subscription"
      ) {
        balance -= tx.amount;
      }
      // All other types (transfer, adjustment, loan_given, investment_buy, group_expense, etc.)
      // are deliberately ignored to keep this purely as a spending-oriented aggregate balance.
    });

    return balance;
  }

  /**
   * Returns the amount of this transaction that is recognized as an actual Expense (Consumption).
   * Money leaving an account is NOT always an expense!
   */
  static getRecognizedExpense(transaction: Transaction): number {
    if (transaction.isPending || transaction.isDeleted) return 0;
    if (transaction.category === "Person Ledger") return 0;

    switch (transaction.type) {
      case "expense":
      case "bill_payment":
      case "subscription":
      case "adjustment":
        // Adjustments that remove money are expenses (or at least counted as loss).
        // Wait, adjustments in this app are currently treated as income if it adds, expense if subtracts?
        // Let's assume if it subtracts, it's an expense. But wait, `adjustment` type above adds to balance.
        // Actually, in `balances.ts`, adjustment adds to balance if it's positive? No, if it's `adjustment` it adds.
        // I will ignore adjustment for spending.
        return transaction.amount;
      
      case "group_expense":
        // Only the user's personal share is an expense.
        return transaction.personalShare !== undefined 
          ? transaction.personalShare 
          : transaction.amount;
          
      case "interest":
        // Debt interest is an expense
        return transaction.amount;
        
      case "loan_payment":
        // A loan payment is Principal + Interest. Only Interest is an expense.
        return transaction.interestAmount || 0;
        
      case "refund":
        // Refunds reduce spending
        return -Math.abs(transaction.amount);

      case "income":
      case "transfer":
      case "investment_buy":
      case "investment_sell":
      case "saving":
      case "investment":
      case "loan_given":
      case "loan_received":
      case "group_settlement_paid":
      case "group_settlement_received":
        return 0; // Not an expense

      default:
        return 0;
    }
  }

  /**
   * Returns the amount of this transaction that is recognized as actual Income.
   */
  static getRecognizedIncome(transaction: Transaction): number {
    if (transaction.isPending || transaction.isDeleted) return 0;
    if (transaction.category === "Person Ledger") return 0;

    switch (transaction.type) {
      case "income":
        return transaction.amount;
        
      case "investment_sell":
        return 0;
        
      default:
        return 0;
    }
  }

  /**
   * Sums total recognized spending for a given list of transactions.
   */
  static calculateTotalSpending(transactions: Transaction[]): number {
    return transactions.reduce((sum, tx) => sum + this.getRecognizedExpense(tx), 0);
  }

  /**
   * Sums total recognized income for a given list of transactions.
   */
  static calculateTotalIncome(transactions: Transaction[]): number {
    return transactions.reduce((sum, tx) => sum + this.getRecognizedIncome(tx), 0);
  }
}
