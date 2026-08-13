import { v4 as uuidv4 } from "uuid";
import { db } from "@/src/features/core/db/db";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import {
  Loan,
  RecurringItem,
  SavingsGoal,
  Investment,
  TransactionType,
} from "@/src/features/core/types/types";

export const FinancialObjectEngine = {
  // --- LOANS ---
  async addLoan(
    data: Omit<Loan, "id" | "createdAt" | "updatedAt" | "isDeleted">,
  ) {
    const id = uuidv4();
    const now = Date.now();
    await db.loans.add({
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    } as Loan);

    // Generate initial transaction if applicable
    if (data.principalAmount > 0) {
      await TransactionEngine.add({
        amount: data.principalAmount,
        type: "loan_given", // Assuming we are giving a loan. Can adjust based on debt type if needed.
        category: "Loan Principal",
        date: data.startDate,
        note: `Initial principal for ${data.name}`,
        loanId: id,
      });
    }
    return id;
  },

  async addLoanPayment(loanId: string, amount: number, accountId?: string) {
    const loan = await db.loans.get(loanId);
    if (!loan) throw new Error("Loan not found");

    await TransactionEngine.add({
      amount,
      type: "loan_payment",
      category: "Loan Payment",
      accountId,
      date: new Date().toISOString(),
      note: `Payment for ${loan.name}`,
      loanId,
    });

    // Check if loan should be closed
    const payments = await db.transactions.where({ loanId }).toArray();
    const totalPaid = payments
      .filter((t) => t.type === "loan_payment" && !t.isDeleted)
      .reduce((sum, t) => sum + t.amount, 0);

    if (totalPaid >= loan.principalAmount && loan.status === "active") {
      await db.loans.update(loanId, {
        status: "closed",
        updatedAt: Date.now(),
      });
    }
  },

  // --- RECURRING ITEMS (Bills, Subscriptions) ---
  async addRecurring(
    data: Omit<RecurringItem, "id" | "createdAt" | "updatedAt" | "isDeleted">,
  ) {
    const id = uuidv4();
    const now = Date.now();
    await db.recurringItems.add({
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    } as RecurringItem);
    return id;
  },

  async processRecurringPayment(recurringId: string, accountId?: string) {
    const item = await db.recurringItems.get(recurringId);
    if (!item) throw new Error("Recurring item not found");

    let txType: TransactionType = "expense";
    if (item.type === "bill") txType = "bill_payment";
    if (item.type === "subscription") txType = "subscription";
    if (item.type === "recurring_income") txType = "income";

    await TransactionEngine.add({
      amount: item.amount,
      type: txType,
      category: item.category,
      accountId,
      date: new Date().toISOString(),
      note: `Auto-generated for ${item.name}`,
      recurringItemId: recurringId,
    });

    // Update next due date (simple month increment for example, this can be complex based on frequency)
    const nextDate = new Date(item.nextDueDate);
    if (item.frequency === "monthly")
      nextDate.setMonth(nextDate.getMonth() + 1);
    else if (item.frequency === "quarterly")
      nextDate.setMonth(nextDate.getMonth() + 3);
    else if (item.frequency === "yearly")
      nextDate.setFullYear(nextDate.getFullYear() + 1);
    else if (item.frequency === "weekly")
      nextDate.setDate(nextDate.getDate() + 7);
    else if (item.frequency === "daily")
      nextDate.setDate(nextDate.getDate() + 1);

    await db.recurringItems.update(recurringId, {
      nextDueDate: nextDate.toISOString(),
      updatedAt: Date.now(),
    });
  },

  // --- SAVINGS GOALS ---
  async addSavingsGoal(
    data: Omit<SavingsGoal, "id" | "createdAt" | "updatedAt" | "isDeleted">,
  ) {
    const id = uuidv4();
    const now = Date.now();
    await db.savingsGoals.add({
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    } as SavingsGoal);
    return id;
  },

  async addSaving(goalId: string, amount: number, accountId?: string) {
    const goal = await db.savingsGoals.get(goalId);
    if (!goal) throw new Error("Goal not found");

    await TransactionEngine.add({
      amount,
      type: "saving",
      category: goal.name,
      accountId,
      date: new Date().toISOString(),
      note: `Contribution to ${goal.name}`,
      savingsGoalId: goalId,
    });

    const allTxs = await db.transactions.toArray();
    const goalTxs = allTxs.filter(
      (t) => t.savingsGoalId === goalId && !t.isDeleted,
    );
    const newAmount = goalTxs.reduce((acc, t) => acc + t.amount, 0);
    const status = newAmount >= goal.targetAmount ? "reached" : goal.status;

    await db.savingsGoals.update(goalId, {
      status,
      updatedAt: Date.now(),
    });
  },

  // --- INVESTMENTS ---
  async addInvestment(
    data: Omit<Investment, "id" | "createdAt" | "updatedAt" | "isDeleted">,
    quantity: number,
    averagePrice: number,
  ) {
    const id = uuidv4();
    const now = Date.now();

    await db.investments.add({
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    } as Investment);

    // Generate transaction for buying investment
    await TransactionEngine.add({
      amount: quantity * averagePrice,
      type: "investment",
      category: data.type,
      accountId: data.accountId,
      date: new Date().toISOString(),
      note: `Bought ${quantity} of ${data.name}`,
      investmentId: id,
    });

    return id;
  },

  async updateInvestmentValue(investmentId: string, currentPrice: number) {
    await db.investments.update(investmentId, {
      currentPrice,
      updatedAt: Date.now(),
    });
  },
};
