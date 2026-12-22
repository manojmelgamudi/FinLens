import { EventBus } from "@/src/features/core/services/EventBus";
import { UpcomingPaymentService } from "../reminderEngine/UpcomingPaymentService";
import { ReminderEngine } from "../reminderEngine/ReminderEngine";
import { getNotificationSettings } from "@/src/features/notifications/store/NotificationSettingsStore";
import { NativeNotificationScheduler } from "./NativeNotificationScheduler";
import { isNativeApp } from "@/src/native/platform";
import { Daily9AMNotificationService } from "./Daily9AMNotificationService";
import { WebPushManager } from "./WebPushManager";

export class PaymentReminderSync {
  private static initialized = false;
  private static syncInterval: ReturnType<typeof setInterval> | null = null;
  private static isSyncing = false;

  static init() {
    if (this.initialized) return;
    this.initialized = true;

    // Initialize the autonomous 09:00 AM daily check engine
    Daily9AMNotificationService.init();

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
      "recurring_bill_paid",
      "repayment_logged",
      "lifecycle:changed",
      "cloud_realtime_updated",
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
        if (!settings.paymentReminders || !settings.enableNotifications) {
          await WebPushManager.syncSchedules([]);
          return;
        }

        // Generate accurate snapshot of upcoming items
        const upcomingItems = await UpcomingPaymentService.generateUpcomingItems();

        // 1. Process and trigger notifications for candidates currently due in active session
        await ReminderEngine.processAndDispatch(upcomingItems);

        // 2. Generate and sync upcoming 09:00 AM push schedules with the push server
        // This ensures the iOS PWA receives push notifications at 09:00 AM even when completely closed
        const schedules: any[] = [];
        const now = Date.now();

        for (const item of upcomingItems) {
          if (item.isArchived) continue;

          const d = item.dueDate;
          const dueYear = d.getFullYear();
          const dueMonth = d.getMonth() + 1;
          const dueDay = d.getDate();

          // Today reminder at 09:00 AM local time
          if (settings.paymentRemindersToday) {
            const dateToday9AM = new Date(dueYear, dueMonth - 1, dueDay, 9, 0, 0, 0);
            if (dateToday9AM.getTime() > now) {
              schedules.push({
                paymentId: item.id,
                reminderType: "SAME_DAY",
                scheduledTime: dateToday9AM.toISOString(),
                title: "Upcoming Payment",
                body: `${item.title} - ₹${item.amount.toLocaleString()} is due today.`,
                transactionType: item.type,
              });
            }
          }

          // 1 day before reminder at 09:00 AM local time
          if (settings.paymentReminders1Day) {
            const date1Day9AM = new Date(dueYear, dueMonth - 1, dueDay - 1, 9, 0, 0, 0);
            if (date1Day9AM.getTime() > now) {
              schedules.push({
                paymentId: item.id,
                reminderType: "DAY_BEFORE",
                scheduledTime: date1Day9AM.toISOString(),
                title: "Upcoming Payment",
                body: `${item.title} - ₹${item.amount.toLocaleString()} is due tomorrow.`,
                transactionType: item.type,
              });
            }
          }

          // 3 days before reminder at 09:00 AM local time
          if (settings.paymentReminders3Days) {
            const date3Days9AM = new Date(dueYear, dueMonth - 1, dueDay - 3, 9, 0, 0, 0);
            if (date3Days9AM.getTime() > now) {
              schedules.push({
                paymentId: item.id,
                reminderType: "CUSTOM",
                scheduledTime: date3Days9AM.toISOString(),
                title: "Upcoming Payment",
                body: `${item.title} - ₹${item.amount.toLocaleString()} is due in 3 days.`,
                transactionType: item.type,
              });
            }
          }
        }

        await WebPushManager.syncSchedules(schedules);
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
