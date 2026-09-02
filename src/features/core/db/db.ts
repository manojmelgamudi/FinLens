import Dexie, { type Table } from "dexie";
import {
  type Transaction,
  type Person,
  type Loan,
  type RecurringItem,
  type Account,
  type Budget,
  type Category,
  type RecurringRule,
  type Reminder,
  type Tag,
  type Attachment,
  type SavingsGoal,
  type Investment,
  type LearningCorrection,
  type RecurringOccurrence,
  type Group,
  type NotificationHistory,
} from "@/src/features/core/types/types";


export class FinLensDB extends Dexie {
  transactions!: Table<Transaction, string>;
  people!: Table<Person, string>;
  loans!: Table<Loan, string>;
  recurringItems!: Table<RecurringItem, string>;
  accounts!: Table<Account, string>;
  budgets!: Table<Budget, string>;
  categories!: Table<Category, string>;
  recurringRules!: Table<RecurringRule, string>;
  reminders!: Table<Reminder, string>;
  tags!: Table<Tag, string>;
  attachments!: Table<Attachment, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  investments!: Table<Investment, string>;
  learningCorrections!: Table<LearningCorrection, string>;
  recurringOccurrences!: Table<RecurringOccurrence, string>;
  groups!: Table<Group, string>;
  notificationHistory!: Table<NotificationHistory, string>;

  constructor() {
    super("FinLensDB");

    this.version(1).stores({
      transactions: "id, type, category, date, createdAt",
    });
    this.version(2).stores({
      people: "id, name, createdAt",
      debts: "id, personId, date, type, createdAt",
    });
    this.version(3).stores({
      loans: "id, name, template, status, startDate, createdAt",
      transactions: "id, type, category, date, loanId, createdAt",
    });
    this.version(4).stores({
      recurringItems:
        "id, name, type, frequency, nextDueDate, status, createdAt",
    });
    this.version(5).stores({
      accounts: "id, name, type, createdAt",
      transactions:
        "id, type, category, date, loanId, accountId, toAccountId, createdAt",
    });
    this.version(6).stores({
      budgets: "id, name, period, category, createdAt",
    });

    // Complete schema with offline-first, soft-delete, and sync support
    this.version(7).stores({
      transactions:
        "id, type, category, date, loanId, accountId, toAccountId, createdAt, updatedAt, isDeleted, syncedAt",
      people: "id, name, createdAt, updatedAt, isDeleted, syncedAt",
      loans:
        "id, name, template, status, startDate, createdAt, updatedAt, isDeleted, syncedAt",
      recurringItems:
        "id, name, type, frequency, nextDueDate, status, createdAt, updatedAt, isDeleted, syncedAt",
      accounts: "id, name, type, createdAt, updatedAt, isDeleted, syncedAt",
      budgets:
        "id, name, period, category, createdAt, updatedAt, isDeleted, syncedAt",
      categories:
        "id, name, type, parentId, createdAt, updatedAt, isDeleted, syncedAt",
      recurringRules:
        "id, categoryId, accountId, frequency, startDate, isActive, createdAt, updatedAt, isDeleted, syncedAt",
      reminders:
        "id, date, isCompleted, relatedEntityId, relatedEntityType, createdAt, updatedAt, isDeleted, syncedAt",
      tags: "id, name, createdAt, updatedAt, isDeleted, syncedAt",
      attachments:
        "id, entityId, entityType, createdAt, updatedAt, isDeleted, syncedAt",
      savingsGoals:
        "id, name, status, createdAt, updatedAt, isDeleted, syncedAt",
      investments:
        "id, name, symbol, type, status, createdAt, updatedAt, isDeleted, syncedAt",
      learningCorrections:
        "id, originalMerchant, correctedMerchant, correctedCategory, createdAt, updatedAt, isDeleted, syncedAt",
    });

    this.version(8).stores({
      recurringOccurrences:
        "id, recurringId, occurrenceDate, identity, status, createdAt, updatedAt, isDeleted, syncedAt",
    });
    
    this.version(9).stores({
      investments:
        "id, name, symbol, type, category, status, createdAt, updatedAt, isDeleted, syncedAt",
    });
    
    this.version(10).stores({
      groups: "id, name, type, createdAt, updatedAt, isDeleted, syncedAt",
    });
    
    this.version(11).stores({
      transactions:
        "id, type, category, date, loanId, accountId, toAccountId, groupId, createdAt, updatedAt, isDeleted, syncedAt",
    });
    
    this.version(12).stores({
      notificationHistory: "id, paymentId, reminderType, dueDate, deliveredAt",
    });
  }
}


export const db = new FinLensDB();

const SYNCABLE_TABLES = [
  "transactions", "people", "loans", "recurringItems", "accounts", 
  "budgets", "categories", "recurringRules", "reminders", "tags", 
  "attachments", "savingsGoals", "investments", "learningCorrections",
  "recurringOccurrences", "groups"
];

SYNCABLE_TABLES.forEach((tableName) => {
  db.table(tableName).hook("creating", (primKey, obj: any, trans) => {
    if (obj.syncStatus !== "synced") {
      obj.syncStatus = "pending";
      obj.createdAt = obj.createdAt || Date.now();
      obj.updatedAt = obj.updatedAt || Date.now();
      obj.version = obj.version || 1;
      debouncedSync();
    }
  });

  db.table(tableName).hook("updating", (mods: any, primKey, obj: any, trans) => {
    if (mods.hasOwnProperty("syncStatus") && mods.syncStatus === "synced") {
      return mods;
    }
    const newMods: any = {
      ...mods,
      syncStatus: "pending",
      updatedAt: Date.now(),
      version: (obj.version || 1) + 1,
    };
    debouncedSync();
    return newMods;
  });
  db.table(tableName).hook("deleting", (primKey, obj: any, trans) => {
    debouncedSync();
  });
});


let syncTimeout: any;
function debouncedSync() {
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent('trigger-sync'));
    }
  }, 2000); // 2 second debounce
}
