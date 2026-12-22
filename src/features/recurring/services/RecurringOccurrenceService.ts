import { db, getDbUserId } from "@/src/features/core/db/db";
import {
  RecurringItem,
  RecurringOccurrence,
  RecurringFrequency,
  OccurrenceStatus,
} from "@/src/features/core/types/types";
import { EventBus } from "@/src/features/core/services/EventBus";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { validateCompletedTransactionDate } from "@/src/features/core/utils/date-policy";
import { PaymentReminderSync } from "@/src/features/notifications/services/PaymentReminderSync";

export const calculateNextDueDate = (
  currentDate: string,
  frequency: RecurringFrequency,
  customIntervalDays?: number,
): string => {
  const isDateOnly = !currentDate.includes("T");
  const dateStr = isDateOnly ? currentDate : currentDate.split("T")[0];

  let nextYmd = dateStr;
  if (frequency === "daily") nextYmd = DateUtils.addCalendarDays(dateStr, 1);
  if (frequency === "weekly") nextYmd = DateUtils.addCalendarDays(dateStr, 7);
  if (frequency === "monthly") nextYmd = DateUtils.addCalendarMonths(dateStr, 1);
  if (frequency === "quarterly") nextYmd = DateUtils.addCalendarMonths(dateStr, 3);
  if (frequency === "yearly") nextYmd = DateUtils.addCalendarYears(dateStr, 1);
  if (frequency === "custom" && customIntervalDays) {
    nextYmd = DateUtils.addCalendarDays(dateStr, customIntervalDays);
  }

  return isDateOnly ? nextYmd : `${nextYmd}T${currentDate.split("T")[1] || "00:00:00"}`;
};

/**
 * Resolves the payment deadline YYYY-MM-DD for an occurrence.
 * Defaults to dueDate if no separate paymentDeadline is set.
 */
export function resolveOccurrenceDeadline(
  dueDateStr: string,
  item?: Partial<RecurringItem>,
  existingDeadline?: string,
): string {
  if (existingDeadline) return DateUtils.getCalendarDate(existingDeadline);
  const dueYmd = DateUtils.getCalendarDate(dueDateStr);
  if (item?.deadlineDays && item.deadlineDays > 0) {
    return DateUtils.addCalendarDays(dueYmd, item.deadlineDays);
  }
  if (item?.paymentDeadline) {
    const itemDeadlineYmd = DateUtils.getCalendarDate(item.paymentDeadline);
    const firstDueYmd = DateUtils.getCalendarDate(item.firstDueDate || item.nextDueDate);
    if (itemDeadlineYmd && firstDueYmd && dueYmd === firstDueYmd) {
      return itemDeadlineYmd >= dueYmd ? itemDeadlineYmd : dueYmd;
    }
  }
  return dueYmd;
}

/**
 * Pure dynamic status calculation for a recurring occurrence as of `todayIso` (YYYY-MM-DD):
 * - Paid / Partial / Skipped / Cancelled are preserved explicitly
 * - today < dueDate => "upcoming"
 * - dueDate <= today <= paymentDeadline => "pending"
 * - today > paymentDeadline => "overdue"
 */
export function computeOccurrenceStatus(
  occurrence: Pick<RecurringOccurrence, "status" | "occurrenceDate" | "paymentDeadline">,
  todayIso: string = DateUtils.todayCalendarDate(),
  item?: Partial<RecurringItem>,
): OccurrenceStatus {
  if (
    occurrence.status === "paid" ||
    occurrence.status === "partial" ||
    occurrence.status === "skipped" ||
    occurrence.status === "cancelled"
  ) {
    return occurrence.status;
  }
  const dueYmd = DateUtils.getCalendarDate(occurrence.occurrenceDate);
  const deadlineYmd = resolveOccurrenceDeadline(dueYmd, item, occurrence.paymentDeadline);

  if (todayIso < dueYmd) return "upcoming";
  if (todayIso <= deadlineYmd) return "pending";
  return "overdue";
}

let isGenerating = false;

export const RecurringOccurrenceService = {
  computeStatus: computeOccurrenceStatus,
  resolveDeadline: resolveOccurrenceDeadline,

  /**
   * Cleans duplicate and orphaned occurrences while preserving historical paid/partial/cancelled occurrences.
   */
  async cleanDuplicates(): Promise<void> {
    const allOccurrences = await db.recurringOccurrences
      .filter((o) => !o.isDeleted)
      .toArray();
    const allItems = await db.recurringItems.toArray();
    const itemIds = new Set(allItems.map((i) => i.id));

    const groups = new Map<string, RecurringOccurrence[]>();
    for (const occ of allOccurrences) {
      if (
        !itemIds.has(occ.recurringId) &&
        occ.status !== "paid" &&
        occ.status !== "partial" &&
        occ.status !== "cancelled"
      ) {
        await db.recurringOccurrences.delete(occ.id!);
        continue;
      }

      if (!groups.has(occ.identity)) groups.set(occ.identity, []);
      groups.get(occ.identity)!.push(occ);
    }

    const statusWeight: Record<string, number> = {
      paid: 7,
      partial: 6,
      cancelled: 5,
      skipped: 4,
      overdue: 3,
      pending: 2,
      due: 2,
      upcoming: 1,
    };

    for (const [identity, group] of groups.entries()) {
      group.sort((a, b) => {
        const weightA = statusWeight[a.status] || 0;
        const weightB = statusWeight[b.status] || 0;
        if (weightA !== weightB) return weightB - weightA;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });

      const canonical = group[0];

      if (canonical.id !== identity) {
        const newCanonical = {
          ...canonical,
          id: identity,
          updatedAt: Date.now(),
        };
        await db.recurringOccurrences.put(newCanonical);
      }

      for (const item of group) {
        if (item.id !== identity) {
          await db.recurringOccurrences.update(item.id!, {
            isDeleted: true,
            updatedAt: Date.now(),
          });
        }
      }
    }
  },

  /**
   * Generates occurrences for active recurring templates within `windowDays`
   * and updates dynamic Upcoming / Pending / Overdue statuses.
   * Paused, Stopped, Cancelled, or Archived templates do not generate new occurrences.
   */
  async generateOccurrences(windowDays: number = 30): Promise<void> {
    if (isGenerating) return;
    isGenerating = true;
    try {
      await this.cleanDuplicates();

      const items = await db.recurringItems
        .filter((i) => i.status === "active" && !i.isDeleted && !i.isArchived)
        .toArray();
      const itemMap = new Map(items.map((i) => [i.id, i]));

      const todayIso = DateUtils.todayCalendarDate();
      const windowEndIso =
        DateUtils.addCalendarDays(todayIso, windowDays) + "T23:59:59";
      const uid = getDbUserId();

      for (const item of items) {
        const dueDate = item.nextDueDate || item.firstDueDate;
        if (!dueDate) continue;

        if (DateUtils.getCalendarDate(dueDate) <= windowEndIso.split("T")[0]) {
          const occurrenceDateOnly = DateUtils.getCalendarDate(dueDate);
          const identity = `${item.id}_${occurrenceDateOnly}`;
          const deadlineYmd = resolveOccurrenceDeadline(occurrenceDateOnly, item);
          const dynamicStatus = computeOccurrenceStatus(
            {
              status: "upcoming",
              occurrenceDate: occurrenceDateOnly,
              paymentDeadline: deadlineYmd,
            },
            todayIso,
            item,
          );

          const existing = await db.recurringOccurrences.get(identity);

          if (!existing || existing.isDeleted) {
            const newOccurrence: RecurringOccurrence = {
              id: identity,
              recurringId: item.id!,
              occurrenceDate: occurrenceDateOnly,
              paymentDeadline: deadlineYmd,
              identity,
              status: dynamicStatus,
              amount: item.amount,
              paidAmount: 0,
              remainingAmount: item.amount,
              userId: item.userId || uid,
              module: "recurring",
              recordType: "occurrence",
              parentRecordId: item.id!,
              isArchived: false,
              createdAt: Date.now(),
              updatedAt: Date.now(),
              isDeleted: false,
            };

            await db.recurringOccurrences.put(newOccurrence);
          } else if (
            existing.status !== "paid" &&
            existing.status !== "partial" &&
            existing.status !== "skipped" &&
            existing.status !== "cancelled"
          ) {
            const refreshedStatus = computeOccurrenceStatus(existing, todayIso, item);
            if (
              refreshedStatus !== existing.status ||
              (!existing.paymentDeadline && deadlineYmd)
            ) {
              await db.recurringOccurrences.update(identity, {
                status: refreshedStatus,
                paymentDeadline: existing.paymentDeadline || deadlineYmd,
                updatedAt: Date.now(),
              });
            }
          }
        }
      }

      // Refresh status of active unpaid occurrences (excluding terminal/partial/archived)
      const unpaid = await db.recurringOccurrences
        .filter(
          (o) =>
            !o.isDeleted &&
            !o.isArchived &&
            o.status !== "paid" &&
            o.status !== "partial" &&
            o.status !== "skipped" &&
            o.status !== "cancelled",
        )
        .toArray();

      for (const occ of unpaid) {
        const parent = itemMap.get(occ.recurringId);
        const refreshed = computeOccurrenceStatus(occ, todayIso, parent);
        if (refreshed !== occ.status) {
          await db.recurringOccurrences.update(occ.id, {
            status: refreshed,
            updatedAt: Date.now(),
          });
        }
      }
    } finally {
      isGenerating = false;
    }
  },

  /**
   * Marks a RecurringOccurrence as Paid (or Partial if amount < remaining) via TransactionLifecycleService.
   */
  async markPaid(
    occurrenceId: string,
    paymentDetails: {
      amount: number;
      date: string;
      note?: string;
      receiptUrl?: string;
      category?: string;
      accountId?: string;
      customFields?: Record<string, any>;
      isPartial?: boolean;
      idempotencyKey?: string;
    },
  ): Promise<void> {
    const { TransactionLifecycleService } = await import(
      "@/src/features/core/services/TransactionLifecycleService"
    );
    await TransactionLifecycleService.recordPayment({
      module: "recurring",
      recordId: occurrenceId,
      amount: paymentDetails.amount,
      date: paymentDetails.date,
      note: paymentDetails.note,
      receiptUrl: paymentDetails.receiptUrl,
      customFields: paymentDetails.customFields,
      isPartialIntent: paymentDetails.isPartial,
      idempotencyKey: paymentDetails.idempotencyKey,
    });
  },

  /**
   * Skips an unpaid occurrence and advances the template to the next cycle via TransactionLifecycleService.
   */
  async skip(occurrenceId: string, idempotencyKey?: string): Promise<void> {
    const { TransactionLifecycleService } = await import(
      "@/src/features/core/services/TransactionLifecycleService"
    );
    await TransactionLifecycleService.skip({
      module: "recurring",
      recordId: occurrenceId,
      idempotencyKey,
    });
  },

  /**
   * Pauses, stops, cancels, or resumes a recurring item via TransactionLifecycleService.
   */
  async setTemplateStatus(
    recurringId: string,
    status: "active" | "paused" | "stopped" | "cancelled",
  ): Promise<void> {
    const { TransactionLifecycleService } = await import(
      "@/src/features/core/services/TransactionLifecycleService"
    );
    await TransactionLifecycleService.setRecurringTemplateStatus(recurringId, status);

    if (status === "active") {
      await this.generateOccurrences(30);
    }

    try {
      await PaymentReminderSync.syncUpcomingPaymentReminders();
    } catch (err) {
      console.error("Failed to sync reminders on recurring status change:", err);
    }
  },

  /**
   * Safely updates a recurring template via TransactionLifecycleService:
   * leaves all historical Paid occurrences untouched and updates only unpaid occurrences.
   */
  async updateTemplateSafe(
    recurringId: string,
    updates: Partial<RecurringItem>,
  ): Promise<void> {
    const { TransactionLifecycleService } = await import(
      "@/src/features/core/services/TransactionLifecycleService"
    );
    await TransactionLifecycleService.edit({
      module: "recurring",
      recordId: recurringId,
      recordType: "template",
      updates,
    });
    if (updates.status === "active") {
      await this.generateOccurrences(30);
    }
  },

  /**
   * Postpones the reminder date on an unpaid occurrence.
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
