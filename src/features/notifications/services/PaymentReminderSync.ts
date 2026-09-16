import { EventBus } from "@/src/features/core/services/EventBus";
import { UpcomingPaymentService } from "../reminderEngine/UpcomingPaymentService";
import { ReminderEngine } from "../reminderEngine/ReminderEngine";
import { getNotificationSettings } from "@/src/features/notifications/store/NotificationSettingsStore";
import { NativeNotificationScheduler } from "./NativeNotificationScheduler";
import { isNativeApp } from "@/src/native/platform";

export class PaymentReminderSync {
  private static initialized = false;
  private static syncInterval: ReturnType<typeof setInterval> | null = null;
  private static isSyncing = false;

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

    // Also sync whenever browser comes back online or becomes visible
    window.addEventListener("online", () => {
      this.syncUpcomingPaymentReminders().catch(console.error);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        this.syncUpcomingPaymentReminders().catch(console.error);
      }
    });

    // Initial sync
    setTimeout(() => {
      this.syncUpcomingPaymentReminders().catch(console.error);
    }, 3000);

    // 15 minute periodic check
    this.syncInterval = setInterval(() => {
      this.syncUpcomingPaymentReminders().catch(console.error);
    }, 15 * 60 * 1000);
  }

  static async syncUpcomingPaymentReminders(): Promise<void> {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      const settings = getNotificationSettings();
      // If user disabled reminders in settings, natively we still must call reconcile to CANCEL existing ones.
      if (isNativeApp()) {
         await NativeNotificationScheduler.reconcile();
      } else {
        if (!settings.paymentReminders) {
          return;
        }

        // Generate accurate snapshot of upcoming items
        const upcomingItems = await UpcomingPaymentService.generateUpcomingItems();

        // Process and trigger notifications for candidates
        await ReminderEngine.processAndDispatch(upcomingItems);
      }

    } catch (err) {
      console.error("[PaymentReminderSync] Failed to sync reminders:", err);
    } finally {
      this.isSyncing = false;
    }
  }

  static stop() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
    this.initialized = false;
  }
}
