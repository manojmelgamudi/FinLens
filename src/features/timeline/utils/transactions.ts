import { v4 as uuidv4 } from "uuid";
import { isSpending, isIncome } from "@/src/features/core/utils/transactionClassification";
import { db } from "@/src/features/core/db/db";
import { Transaction } from "@/src/features/core/types/types";
import {
  recalculateBalances,
  validateTransactionBalance,
} from "@/src/features/accounts/utils/balances";
import { EventBus } from "@/src/features/core/services/EventBus";
import { validateCompletedTransactionDate } from "@/src/features/core/utils/date-policy";

export const TransactionEngine = {
  async getDefaultCashAccountId(): Promise<string> {
    const defaultCash = await db.accounts.get("default_cash");
    if (defaultCash) return defaultCash.id;
    const cashAccount = await db.accounts.where("name").equalsIgnoreCase("Cash").first();
    if (cashAccount) return cashAccount.id;
    // Create it if it doesn't exist
    const id = "default_cash";
    await db.accounts.add({
      id,
      name: "Cash",
      type: "cash",
      color: "#4CAF50",
      balance: 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    return id;
  },

  async add(
    data: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "isDeleted">,
  ): Promise<string> {
    const id = uuidv4();
    const now = Date.now();
    let accountId = data.accountId;
    if (!accountId && ["expense", "income", "bill_payment", "subscription", "investment_buy", "investment_sell", "loan_given", "loan_received", "loan_payment", "interest"].includes(data.type)) {
      accountId = await this.getDefaultCashAccountId();
    }
    
    // Global Date Validation for completed transactions
    if (!data.isPending) {
      validateCompletedTransactionDate(data.date);
    }

    const newTx = {
      ...data,
      accountId,
      id,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    } as Transaction;

    await validateTransactionBalance(newTx);

    await db.transaction("rw", [db.transactions, db.accounts], async () => {
      await db.transactions.add(newTx);
      await recalculateBalances([newTx.accountId, newTx.toAccountId]);
    });

    if (isSpending(newTx)) {
      EventBus.emit("expense_added", newTx);
    } else if (isIncome(newTx)) {
      EventBus.emit("income_added", newTx);
    } else if (newTx.type === "loan_given") {
      EventBus.emit("loan_given", newTx);
    } else if (newTx.type === "loan_received") {
      EventBus.emit("loan_borrowed", newTx);
    } else if (newTx.type === "loan_payment") {
      EventBus.emit("repayment_logged", newTx);
    }

    return id;
  },

  async update(
    id: string,
    data: Partial<Omit<Transaction, "id" | "createdAt" | "updatedAt">>,
  ): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");

    let accountId = data.accountId !== undefined ? data.accountId : original.accountId;
    if (!accountId && data.type && ["expense", "income", "bill_payment", "subscription", "investment_buy", "investment_sell", "loan_given", "loan_received", "loan_payment", "interest"].includes(data.type)) {
      accountId = await this.getDefaultCashAccountId();
    } else if (!accountId && !data.type && ["expense", "income", "bill_payment", "subscription", "investment_buy", "investment_sell", "loan_given", "loan_received", "loan_payment", "interest"].includes(original.type)) {
      accountId = await this.getDefaultCashAccountId();
    }

    // Global Date Validation for completed transactions
    const isNowPending = data.isPending !== undefined ? data.isPending : original.isPending;
    if (data.date && !isNowPending) {
      validateCompletedTransactionDate(data.date);
    }

    const updatedData = { ...data, accountId };

    await validateTransactionBalance(updatedData, original);

    await db.transaction("rw", [db.transactions, db.accounts], async () => {
      await db.transactions.update(id, {
        ...updatedData,
        updatedAt: Date.now(),
      });
      await recalculateBalances([
        original.accountId,
        original.toAccountId,
        updatedData.accountId,
        updatedData.toAccountId,
      ]);
    });

    // Handle payment synchronization side effects
    if (original.isPending && updatedData.isPending === false) {
      if (original.occurrenceId) {
        const occ = await db.recurringOccurrences.get(original.occurrenceId);
        if (occ && occ.status !== "paid") {
          await db.recurringOccurrences.update(occ.id, {
            status: "paid",
            transactionId: id,
            paidAt: Date.now(),
            updatedAt: Date.now()
          });
          
          const { calculateNextDueDate } = await import("@/src/features/recurring/services/RecurringOccurrenceService");
          const item = await db.recurringItems.get(occ.recurringId);
          if (item) {
            const nextDate = calculateNextDueDate(
              item.nextDueDate,
              item.frequency,
              item.customIntervalDays
            );
            await db.recurringItems.update(item.id!, {
              nextDueDate: nextDate,
              updatedAt: Date.now(),
            });
          }
        }
      }
      
      try {
        const { PaymentReminderSync } = await import("@/src/features/notifications/services/PaymentReminderSync");
        await PaymentReminderSync.syncUpcomingPaymentReminders();
      } catch (err) {
        console.error("Failed to sync payment reminders after transaction update:", err);
      }
    }

    const updated = await db.transactions.get(id);
    if (updated) {
      if (isSpending(updated)) {
        EventBus.emit("expense_edited", updated);
      }
    }
  },

  async delete(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");

    await validateTransactionBalance({ isDeleted: true }, original);

    await db.transaction("rw", [db.transactions, db.accounts], async () => {
      await db.transactions.update(id, {
        isDeleted: true,
        deletedAt: Date.now(),
        updatedAt: Date.now(),
      });
      await recalculateBalances([original.accountId, original.toAccountId]);
    });

    if (original.occurrenceId) {
      await db.recurringOccurrences.update(original.occurrenceId, {
        status: "upcoming",
        transactionId: undefined,
        paidAt: undefined,
        updatedAt: Date.now()
      });
    }

    try {
      const { PaymentReminderSync } = await import("@/src/features/notifications/services/PaymentReminderSync");
      await PaymentReminderSync.syncUpcomingPaymentReminders();
    } catch (err) {
      console.error("Failed to sync payment reminders after transaction delete:", err);
    }

    const deleted = await db.transactions.get(id);
    if (deleted) {
      if (isSpending(deleted)) {
        EventBus.emit("expense_deleted", deleted);
      }
    }
  },

  async undoDelete(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");

    await validateTransactionBalance({ isDeleted: false }, original);

    await db.transaction("rw", [db.transactions, db.accounts], async () => {
      await db.transactions.update(id, {
        isDeleted: false,
        deletedAt: undefined,
        updatedAt: Date.now(),
      });
      await recalculateBalances([original.accountId, original.toAccountId]);
    });

    const restored = await db.transactions.get(id);
  },

  async hardDelete(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) return;

    // validation not really needed on hard delete but we can do it if strict
    await validateTransactionBalance({ isDeleted: true }, original);

    await db.transaction("rw", [db.transactions, db.accounts], async () => {
      await db.transactions.update(id, { isDeleted: true, updatedAt: Date.now() });
      await recalculateBalances([original.accountId, original.toAccountId]);
    });
  },
};
