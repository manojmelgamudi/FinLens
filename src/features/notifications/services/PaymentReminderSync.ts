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
  private static initialized = false;

  static init() {
    if (this.initialized) return;
    this.initialized = true;

    // Initialize the new native-first scheduler
    import('./FinLensNotificationScheduler').then(({ FinLensNotificationScheduler }) => {
      FinLensNotificationScheduler.init();
    }).catch(console.error);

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
    try {
      const { FinLensNotificationScheduler } = await import('./FinLensNotificationScheduler');
      await FinLensNotificationScheduler.syncUpcomingPaymentReminders(accountId);
    } catch (err) {
      console.error("[PaymentReminderSync] Failed to defer to FinLensNotificationScheduler:", err);
    }
  }
}
