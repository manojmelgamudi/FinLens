import { v4 as uuidv4 } from "uuid";
import { db } from "@/src/features/core/db/db";
import {
  RecurringItem,
  RecurringOccurrence,
  Transaction,
  TransactionType,
  RecurringFrequency,
} from "@/src/features/core/types/types";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { EventBus } from "@/src/features/core/services/EventBus";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

// Helper to advance date based on frequency
export const calculateNextDueDate = (
  currentDate: string,
  frequency: RecurringFrequency,
  customIntervalDays?: number,
): string => {
  // Use DateUtils to avoid timezone shifts
  const isDateOnly = !currentDate.includes("T");
  const dateStr = isDateOnly ? currentDate : currentDate.split("T")[0];
  
  let nextYmd = dateStr;
  if (frequency === "daily") nextYmd = DateUtils.addCalendarDays(dateStr, 1);
  if (frequency === "weekly") nextYmd = DateUtils.addCalendarDays(dateStr, 7);
  if (frequency === "monthly") nextYmd = DateUtils.addCalendarMonths(dateStr, 1);
  if (frequency === "quarterly") nextYmd = DateUtils.addCalendarMonths(dateStr, 3);
  if (frequency === "yearly") nextYmd = DateUtils.addCalendarYears(dateStr, 1);
  if (frequency === "custom" && customIntervalDays)
    nextYmd = DateUtils.addCalendarDays(dateStr, customIntervalDays);
    
  return isDateOnly ? nextYmd : `${nextYmd}T${currentDate.split("T")[1] || "00:00:00"}`;
};

let isGenerating = false;

export const RecurringOccurrenceService = {
  /**
   * One-time migration to clean up duplicate occurrences and 
   * ensure all occurrence IDs equal their identity.
   */
  async cleanDuplicates(): Promise<void> {
    const allOccurrences = await db.recurringOccurrences.filter(o => !o.isDeleted).toArray();
    const allItems = await db.recurringItems.toArray();
    const itemIds = new Set(allItems.map(i => i.id));
    
    const groups = new Map<string, RecurringOccurrence[]>();
    for (const occ of allOccurrences) {
      // Clean up orphaned occurrences if the parent item was deleted or doesn't exist
      if (!itemIds.has(occ.recurringId)) {
        await db.recurringOccurrences.delete(occ.id!);
        continue;
      }

      if (!groups.has(occ.identity)) groups.set(occ.identity, []);
      groups.get(occ.identity)!.push(occ);
    }
    
    const statusWeight = { paid: 4, skipped: 3, overdue: 2, upcoming: 1 };

    for (const [identity, group] of groups.entries()) {
      group.sort((a, b) => {
        const weightA = statusWeight[a.status as keyof typeof statusWeight] || 0;
        const weightB = statusWeight[b.status as keyof typeof statusWeight] || 0;
        if (weightA !== weightB) return weightB - weightA;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });

      const canonical = group[0];
      
      if (canonical.id !== identity) {
        const newCanonical = { ...canonical, id: identity, updatedAt: Date.now() };
        await db.recurringOccurrences.put(newCanonical);
      }

      for (const item of group) {
         if (item.id !== identity) {
            await db.recurringOccurrences.update(item.id!, { isDeleted: true, updatedAt: Date.now() });
         }
      }
    }
  },
  /**
   * Generates upcoming occurrences for a given window (default 30 days)
   * Also flags any overdue occurrences.
   */
  async generateOccurrences(windowDays: number = 30): Promise<void> {
    if (isGenerating) return;
    isGenerating = true;
    try {
      await this.cleanDuplicates();

      const items = await db.recurringItems
        .filter((i) => i.status === "active" && !i.isDeleted)
        .toArray();

      const todayIso = DateUtils.todayCalendarDate();
      const windowEndIso = DateUtils.addCalendarDays(todayIso, windowDays) + "T23:59:59";

      for (const item of items) {
        if (!item.nextDueDate) continue;

        if (item.nextDueDate <= windowEndIso) {
          const occurrenceDateOnly = item.nextDueDate.split("T")[0];
          const identity = `${item.id}_${occurrenceDateOnly}`;

          const existing = await db.recurringOccurrences.get(identity);

          if (!existing || existing.isDeleted) {
            const newOccurrence: RecurringOccurrence = {
              id: identity,
              recurringId: item.id!,
              occurrenceDate: item.nextDueDate,
              identity,
              status: item.nextDueDate.split("T")[0] < todayIso ? "overdue" : "upcoming",
              amount: item.amount,
              createdAt: Date.now(),
              updatedAt: Date.now(),
              isDeleted: false,
            };

            await db.recurringOccurrences.put(newOccurrence);
          } else {
            if (
              existing.status === "upcoming" &&
              existing.occurrenceDate.split("T")[0] < todayIso
            ) {
              await db.recurringOccurrences.update(identity, {
                status: "overdue",
                updatedAt: Date.now(),
              });
            }
          }
        }
      }
    } finally {
      isGenerating = false;
    }
  },

  /**
   * Creates an actual transaction and marks the occurrence as paid.
   */
  async markPaid(
    occurrenceId: string,
    transactionDetails: {
      amount: number;
      accountId: string;
      date: string;
      note?: string; receiptUrl?: string;
      category?: string;
    }
  ): Promise<void> {
    const occurrence = await db.recurringOccurrences.get(occurrenceId);
    if (!occurrence || occurrence.isDeleted) throw new Error("Occurrence not found");
    if (occurrence.status === "paid") return; // Prevent duplicate payment

    // Double-check if a transaction already exists linked to this occurrence
    const existingTx = await db.transactions
      .filter((t) => t.occurrenceId === occurrenceId && !t.isDeleted)
      .first();

    if (existingTx) {
      // Already has a transaction, just update the occurrence state
      await db.recurringOccurrences.update(occurrenceId, {
        status: "paid",
        transactionId: existingTx.id,
        updatedAt: Date.now(),
      });
      return;
    }

    const item = await db.recurringItems.get(occurrence.recurringId);
    if (!item) throw new Error("Recurring template not found");

    const txType: TransactionType =
      item.type === "recurring_income"
        ? "income"
        : item.type === "subscription"
          ? "subscription"
          : item.type === "bill"
            ? "bill_payment"
            : "expense";

    const txData: Omit<Transaction, "id" | "createdAt" | "updatedAt" | "isDeleted"> = {
      amount: transactionDetails.amount,
      type: txType,
      category: transactionDetails.category || item.category,
      date: transactionDetails.date,
      accountId: transactionDetails.accountId,
      note: transactionDetails.note || item.notes || "",
      receiptUrl: transactionDetails.receiptUrl,
      recurringItemId: item.id,
      occurrenceId: occurrence.id,
      isPending: false, // It's an actual confirmed transaction now
    };

    // Create the transaction
    const transactionId = await TransactionEngine.add(txData);

    // Update occurrence
    await db.recurringOccurrences.update(occurrenceId, {
      status: "paid",
      paidAt: Date.now(),
      transactionId,
      actualAmount: transactionDetails.amount,
      actualDate: transactionDetails.date,
      accountId: transactionDetails.accountId,
      updatedAt: Date.now(),
    });

    // Advance next due date on the template
    const nextDate = calculateNextDueDate(
      item.nextDueDate,
      item.frequency,
      item.customIntervalDays
    );
    await db.recurringItems.update(item.id!, {
      nextDueDate: nextDate,
      updatedAt: Date.now(),
    });
    
    EventBus.emit("recurring_bill_paid", occurrence);

    try {
      const { PaymentReminderSync } = await import("@/src/features/notifications/services/PaymentReminderSync");
      await PaymentReminderSync.syncUpcomingPaymentReminders();
    } catch (err) {
      console.error("Failed to sync payment reminders after marking occurrence paid:", err);
    }
  },

  /**
   * Skips this occurrence without creating a transaction.
   */
  async skip(occurrenceId: string): Promise<void> {
    const occurrence = await db.recurringOccurrences.get(occurrenceId);
    if (!occurrence || occurrence.isDeleted) throw new Error("Occurrence not found");
    if (occurrence.status === "paid" || occurrence.status === "skipped") return;

    await db.recurringOccurrences.update(occurrenceId, {
      status: "skipped",
      updatedAt: Date.now(),
    });

    const item = await db.recurringItems.get(occurrence.recurringId);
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

    try {
      const { PaymentReminderSync } = await import("@/src/features/notifications/services/PaymentReminderSync");
      await PaymentReminderSync.syncUpcomingPaymentReminders();
    } catch (err) {
      console.error("Failed to sync payment reminders after skipping occurrence:", err);
    }
  },

  /**
   * Postpones the reminder date.
   */
  async remindLater(occurrenceId: string, reminderDate: string): Promise<void> {
    const occurrence = await db.recurringOccurrences.get(occurrenceId);
    if (!occurrence || occurrence.isDeleted) throw new Error("Occurrence not found");

    await db.recurringOccurrences.update(occurrenceId, {
      reminderDate,
      updatedAt: Date.now(),
    });
  },
};
