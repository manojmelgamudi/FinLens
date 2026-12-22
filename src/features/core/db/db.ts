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
  type PersonAgreement,
  type PersonRepayment,
  type DebtRepayment,
  type SavingsContribution,
  type FormConfig,
  type MigrationSnapshot,
  type FinancialNote,
  type AuditLogEntry,
  type IdempotencyRecord,
  type NotificationRecord,
} from "@/src/features/core/types/types";

let userIdResolver: () => string = () => "local";

export function registerDbUserIdResolver(resolver: () => string) {
  userIdResolver = resolver;
}

export function getDbUserId(): string {
  try {
    return userIdResolver() || "local";
  } catch {
    return "local";
  }
}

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
  peopleAgreements!: Table<PersonAgreement, string>;
  peopleRepayments!: Table<PersonRepayment, string>;
  debtRepayments!: Table<DebtRepayment, string>;
  savingsContributions!: Table<SavingsContribution, string>;
  formConfigs!: Table<FormConfig, string>;
  migrationSnapshots!: Table<MigrationSnapshot, string>;
  financialNotes!: Table<FinancialNote, string>;
  auditLogs!: Table<AuditLogEntry, string>;
  idempotencyRecords!: Table<IdempotencyRecord, string>;
  notificationRecords!: Table<NotificationRecord, string>;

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

    this.version(13).stores({
      peopleAgreements:
        "id, personId, direction, repaymentType, status, startDate, createdAt, updatedAt, isDeleted, syncedAt",
      peopleRepayments:
        "id, agreementId, personId, date, monthIndex, createdAt, updatedAt, isDeleted, syncedAt",
      debtRepayments:
        "id, loanId, date, monthIndex, createdAt, updatedAt, isDeleted, syncedAt",
      savingsContributions:
        "id, goalId, date, createdAt, updatedAt, isDeleted, syncedAt",
      formConfigs: "id, userId, module, version, updatedAt, isDeleted, syncedAt",
      migrationSnapshots: "id, version, createdAt",
    });

    this.version(14).stores({
      financialNotes: "id, title, createdAt, updatedAt, isDeleted, syncedAt",
    });

    this.version(15).stores({
      auditLogs:
        "id, recordId, userId, module, action, timestamp, updatedAt, isDeleted, syncedAt",
      idempotencyRecords: "key, recordId, module, action, createdAt",
      notificationRecords:
        "id, sourceKey, recordId, module, status, isArchived, stateChangedAt, updatedAt, isDeleted, syncedAt",
    });
  }
}

export const db = new FinLensDB();

export const SYNCABLE_TABLES = [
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
  "financialNotes",
  "auditLogs",
  "notificationRecords",
] as const;

SYNCABLE_TABLES.forEach((tableName) => {
  db.table(tableName).hook("creating", (_primKey, obj: any) => {
    if (!obj.userId) {
      obj.userId = getDbUserId();
    }
    if (obj.syncStatus !== "synced") {
      obj.syncStatus = "pending";
      obj.createdAt = obj.createdAt || Date.now();
      obj.updatedAt = obj.updatedAt || Date.now();
      obj.version = obj.version || 1;
      debouncedSync();
    }
  });

  db.table(tableName).hook("updating", (mods: any, _primKey, obj: any) => {
    if (Object.prototype.hasOwnProperty.call(mods, "syncStatus") && mods.syncStatus === "synced") {
      return mods;
    }
    const newMods: any = {
      ...mods,
      syncStatus: "pending",
      updatedAt: mods.updatedAt ?? Date.now(),
      version: (obj.version || 1) + 1,
    };
    if (!obj.userId && !mods.userId) {
      newMods.userId = getDbUserId();
    }
    debouncedSync();
    return newMods;
  });

  db.table(tableName).hook("deleting", () => {
    debouncedSync();
  });
});

let syncTimeout: any;
function debouncedSync() {
  if (syncTimeout) clearTimeout(syncTimeout);
  syncTimeout = setTimeout(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("trigger-sync"));
    }
  }, 500);
}
