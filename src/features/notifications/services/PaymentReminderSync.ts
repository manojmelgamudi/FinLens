import { getApiUrl } from "@/src/features/core/utils/api";
import { db } from "@/src/features/core/db/db";
import { EventBus } from "@/src/features/core/services/EventBus";
import { WebPushManager } from "./WebPushManager";
import { getNotificationSettings } from "@/src/features/notifications/store/NotificationSettingsStore";

export interface ScheduledPaymentReminder {
  paymentId: string;
  reminderType: "DAY_BEFORE" | "SAME_DAY" | "OVERDUE" | "CUSTOM";
  scheduledTime: string; // UTC ISO String
  title: string;
  body: string;
  transactionType?: string;
}

export class PaymentReminderSync {
  private static isSyncing = false;
  private static initialized = false;

  static init() {
    if (this.initialized) return;
    this.initialized = true;

    // Listen for events that alter payment schedules
    const events = [
      "expense_added",
      "income_added",
      "repayment_logged",
      "loan_given",
      "loan_borrowed",
      "transaction_added",
      "transaction_updated",
      "transaction_deleted",
      "reminder_added",
      "reminder_updated",
      "reminder_deleted",
      "recurring_added",
      "recurring_updated",
      "recurring_deleted",
      "notification_settings_updated",
    ];

    events.forEach((evt) => {
      EventBus.subscribe(evt, () => {
        this.syncUpcomingPaymentReminders().catch((err) =>
          console.error("[PaymentReminderSync] Event sync error:", err)
        );
      });
    });

    // Also sync whenever browser comes back online
    window.addEventListener("online", () => {
      this.syncUpcomingPaymentReminders().catch(console.error);
    });

    // Initial sync
    setTimeout(() => {
      this.syncUpcomingPaymentReminders().catch(console.error);
    }, 3000);
  }

  static async syncUpcomingPaymentReminders(accountId?: string | null): Promise<void> {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      const settings = getNotificationSettings();
      if (!settings.enableNotifications || !settings.paymentReminders) {
        // Send empty schedule list to cancel any pending notifications
        await this.postSchedulesToServer([], accountId);
        return;
      }

      const remindersToSchedule: ScheduledPaymentReminder[] = [];
      const now = new Date();
      const currentMs = now.getTime();

      // 1. Scan db.transactions for upcoming obligations
      const transactions = await db.transactions.where("isDeleted").equals(0).toArray();
      for (const tx of transactions) {
        // Skip completed/paid or income transactions
        if (tx.isDeleted) continue;
        const txAny = tx as any;
        const statusLower = (txAny.status || "").toLowerCase();
        if (statusLower === "paid" || statusLower === "completed") continue;

        const dueDateStr = tx.dueDate || txAny.nextDueDate;
        if (!dueDateStr) continue;

        const dueDateTime = new Date(dueDateStr);
        if (isNaN(dueDateTime.getTime())) continue;

        // Skip items due in the far past (more than 1 day overdue)
        if (dueDateTime.getTime() < currentMs - 24 * 60 * 60 * 1000) continue;

        const amountFormatted = tx.amount ? `₹${tx.amount.toLocaleString("en-IN")}` : "";
        const titleLabel = txAny.merchant || txAny.title || tx.category || tx.note || "Payment";
        const typeLabel = tx.type ? tx.type.replace(/_/g, " ") : "Payment";

        // Day Before Reminder
        const dayBeforeMs = dueDateTime.getTime() - 24 * 60 * 60 * 1000;
        const dayBeforeDate = new Date(dayBeforeMs);
        dayBeforeDate.setHours(9, 0, 0, 0); // Default 09:00 AM

        if (dayBeforeDate.getTime() > currentMs) {
          remindersToSchedule.push({
            paymentId: tx.id,
            reminderType: "DAY_BEFORE",
            scheduledTime: dayBeforeDate.toISOString(),
            title: `${titleLabel} — ${amountFormatted} due tomorrow`,
            body: `${typeLabel} payment of ${amountFormatted} is due tomorrow.`,
            transactionType: tx.type,
          });
        }

        // Same Day Reminder
        const sameDayDate = new Date(dueDateTime);
        if (txAny.time && typeof txAny.time === "string" && txAny.time.includes(":")) {
          const [h, m] = txAny.time.split(":").map(Number);
          // Set reminder 3 hours before due time
          sameDayDate.setHours(Math.max(0, h - 3), m || 0, 0, 0);
        } else {
          sameDayDate.setHours(9, 0, 0, 0);
        }

        if (sameDayDate.getTime() > currentMs) {
          remindersToSchedule.push({
            paymentId: tx.id,
            reminderType: "SAME_DAY",
            scheduledTime: sameDayDate.toISOString(),
            title: `${titleLabel} — ${amountFormatted} due today`,
            body: `${typeLabel} payment of ${amountFormatted} is due today.`,
            transactionType: tx.type,
          });
        }
      }

      // 2. Scan db.recurringItems
      try {
        const recurring = await db.recurringItems.toArray();
        for (const rec of recurring) {
          const recAny = rec as any;
          if (rec.isDeleted || rec.status === "paused" || rec.status === "cancelled") continue;
          if (!rec.nextDueDate) continue;

          const dueDateTime = new Date(rec.nextDueDate);
          if (isNaN(dueDateTime.getTime()) || dueDateTime.getTime() < currentMs - 24 * 60 * 60 * 1000) continue;

          const amountFormatted = rec.amount ? `₹${rec.amount.toLocaleString("en-IN")}` : "";
          const titleLabel = rec.name || recAny.title || recAny.merchant || "Subscription";

          // Day Before
          const dayBeforeMs = dueDateTime.getTime() - 24 * 60 * 60 * 1000;
          const dayBeforeDate = new Date(dayBeforeMs);
          dayBeforeDate.setHours(9, 0, 0, 0);

          if (dayBeforeDate.getTime() > currentMs) {
            remindersToSchedule.push({
              paymentId: `rec_${rec.id}`,
              reminderType: "DAY_BEFORE",
              scheduledTime: dayBeforeDate.toISOString(),
              title: `${titleLabel} — ${amountFormatted} renews tomorrow`,
              body: `Recurring subscription payment of ${amountFormatted} is due tomorrow.`,
              transactionType: "subscription",
            });
          }

          // Same Day
          const sameDayDate = new Date(dueDateTime);
          sameDayDate.setHours(9, 0, 0, 0);
          if (sameDayDate.getTime() > currentMs) {
            remindersToSchedule.push({
              paymentId: `rec_${rec.id}`,
              reminderType: "SAME_DAY",
              scheduledTime: sameDayDate.toISOString(),
              title: `${titleLabel} — ${amountFormatted} due today`,
              body: `Recurring subscription payment of ${amountFormatted} is due today.`,
              transactionType: "subscription",
            });
          }
        }
      } catch (e) {
        // Ignore if table does not exist
      }

      // 3. Scan db.reminders
      try {
        const customReminders = await (db as any).reminders.toArray();
        for (const rem of customReminders) {
          const remAny = rem as any;
          if (remAny.isCompleted || remAny.isDeleted) continue;
          const dueDate = remAny.dueDate || remAny.date;
          if (!dueDate) continue;

          const dueDateTime = new Date(dueDate);
          if (isNaN(dueDateTime.getTime()) || dueDateTime.getTime() < currentMs - 24 * 60 * 60 * 1000) continue;

          const amountFormatted = remAny.amount ? `₹${remAny.amount.toLocaleString("en-IN")}` : "";
          const titleLabel = remAny.title || remAny.name || "Bill Reminder";

          const sameDayDate = new Date(dueDateTime);
          if (sameDayDate.getTime() > currentMs) {
            remindersToSchedule.push({
              paymentId: `rem_${remAny.id}`,
              reminderType: "SAME_DAY",
              scheduledTime: sameDayDate.toISOString(),
              title: `${titleLabel} ${amountFormatted ? "— " + amountFormatted : ""}`,
              body: `Upcoming reminder: ${titleLabel}`,
              transactionType: "reminder",
            });
          }
        }
      } catch (e) {
        // Ignore if table does not exist
      }

      await this.postSchedulesToServer(remindersToSchedule, accountId);
    } catch (err) {
      console.error("[PaymentReminderSync] Failed synchronizing payment reminders:", err);
    } finally {
      this.isSyncing = false;
    }
  }

  private static async postSchedulesToServer(schedules: ScheduledPaymentReminder[], accountId?: string | null) {
    const installationId = WebPushManager.getInstallationId();
    const installationToken = WebPushManager.getInstallationToken();

    const res = await fetch(getApiUrl("/api/push/sync-schedules"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        installationId,
        installationToken,
        accountId: accountId || null,
        schedules,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      console.warn("[PaymentReminderSync] Server sync response not OK:", text);
    }
  }
}
