import { v4 as uuidv4 } from "uuid";
import { db, getDbUserId } from "@/src/features/core/db/db";
import { Transaction } from "@/src/features/core/types/types";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { EventBus } from "@/src/features/core/services/EventBus";
import { validateCompletedTransactionDate } from "@/src/features/core/utils/date-policy";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";

export const TransactionEngine = {
  /**
   * Adds a daily Income or Expense (or Group split) transaction.
   * No account balance mutations or auto-created accounts.
   */
  async add(
    data: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "isDeleted">,
  ): Promise<string> {
    const id = uuidv4();
    const now = Date.now();

    if (data.date) {
      validateCompletedTransactionDate(data.date);
    }

    const module = data.groupId ? "groups" : "transactions";
    const status = data.status || (data.isPending ? "pending" : "completed");

    const newTx: Transaction = {
      ...data,
      id,
      userId: data.userId || getDbUserId(),
      module,
      recordType: "transaction",
      status,
      isArchived: data.isArchived ?? false,
      createdAt: now,
      updatedAt: now,
      isDeleted: false,
    };

    await db.transactions.add(newTx);

    if (FinancialEngine.getRecognizedExpense(newTx) !== 0) {
      EventBus.emit("expense_added", newTx);
    } else if (FinancialEngine.getRecognizedIncome(newTx) !== 0) {
      EventBus.emit("income_added", newTx);
    }

    EventBus.emit("lifecycle:changed", {
      module,
      recordId: id,
      action: "edit",
      newStatus: status,
    });

    return id;
  },

  async update(
    id: string,
    data: Partial<Omit<Transaction, "id" | "createdAt" | "updatedAt">>,
  ): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");

    if (data.date) {
      validateCompletedTransactionDate(data.date);
    }

    await TransactionLifecycleService.edit({
      module: original.groupId ? "groups" : "transactions",
      recordId: id,
      recordType: "transaction",
      updates: data,
    });

    const updated = await db.transactions.get(id);
    if (updated && FinancialEngine.getRecognizedExpense(updated) !== 0) {
      EventBus.emit("expense_edited", updated);
    }
  },

  async archive(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");
    await TransactionLifecycleService.archive({
      module: original.groupId ? "groups" : "transactions",
      recordId: id,
      recordType: "transaction",
      allowActiveArchive: true,
    });
  },

  async restore(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");
    await TransactionLifecycleService.restore({
      module: original.groupId ? "groups" : "transactions",
      recordId: id,
      recordType: "transaction",
    });
  },

  async cancel(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");
    await TransactionLifecycleService.cancel({
      module: original.groupId ? "groups" : "transactions",
      recordId: id,
    });
  },

  async delete(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");

    await db.transactions.update(id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });

    const deleted = await db.transactions.get(id);
    if (deleted && FinancialEngine.getRecognizedExpense(deleted) !== 0) {
      EventBus.emit("expense_deleted", deleted);
    }
    EventBus.emit("lifecycle:changed", {
      module: original.groupId ? "groups" : "transactions",
      recordId: id,
      action: "cancel",
    });
  },

  async undoDelete(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) throw new Error("Transaction not found");

    await db.transactions.update(id, {
      isDeleted: false,
      deletedAt: undefined,
      updatedAt: Date.now(),
    });
    EventBus.emit("lifecycle:changed", {
      module: original.groupId ? "groups" : "transactions",
      recordId: id,
      action: "restore",
    });
  },

  async hardDelete(id: string): Promise<void> {
    const original = await db.transactions.get(id);
    if (!original) return;
    await db.transactions.update(id, {
      isDeleted: true,
      deletedAt: Date.now(),
      updatedAt: Date.now(),
    });
    EventBus.emit("lifecycle:changed", {
      module: original.groupId ? "groups" : "transactions",
      recordId: id,
      action: "cancel",
    });
  },
};
