import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { UpcomingPaymentService, UpcomingItem } from "../reminderEngine/UpcomingPaymentService";
import { NotificationStorage } from "../reminderEngine/NotificationStorage";
import { WebNotificationProvider } from "../reminderEngine/WebNotificationProvider";
import { NotificationFormatter } from "../formatters/NotificationFormatter";
import { getNotificationSettings } from "../store/NotificationSettingsStore";
import { isNativeApp } from "@/src/native/platform";
import { NativeNotificationScheduler } from "./NativeNotificationScheduler";

const LAST_9AM_CHECK_DATE_KEY = "finlens_last_9am_check_date";
const LAST_9AM_RUN_TIMESTAMP_KEY = "finlens_last_9am_run_timestamp";

export class Daily9AMNotificationService {
  private static isInitialized = false;
  private static timerId: ReturnType<typeof setTimeout> | null = null;
  private static heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private static isRunningCheck = false;

  /**
   * Initializes the Daily 09:00 AM Notification engine.
   * Runs in both standalone PWA and regular browser contexts.
   */
  static init() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    // 1. Listen for device & app lifecycle wakeups (screen on, app reopened, tab focused, online)
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        this.verifyAndCatchUp9AMCheck("visibility-change");
      }
    });

    window.addEventListener("focus", () => {
      this.verifyAndCatchUp9AMCheck("window-focus");
    });

    window.addEventListener("online", () => {
      this.verifyAndCatchUp9AMCheck("device-online");
    });

    // 2. Schedule the exact 09:00 AM timer
    this.scheduleNext9AMTimer();

    // 3. Keep a 60-second periodic heartbeat check
    // Browsers can throttle background timers; a 1-minute interval acts as a safety net
    this.heartbeatInterval = setInterval(() => {
      this.verifyAndCatchUp9AMCheck("heartbeat-interval");
    }, 60 * 1000);

    // 4. Initial check when app opens
    setTimeout(() => {
      this.verifyAndCatchUp9AMCheck("app-startup");
    }, 2500);

    // 5. Register Periodic Background Sync with Service Worker (Android & Chromium PWAs)
    this.registerPeriodicBackgroundSync().catch((err) =>
      console.warn("[Daily9AMNotificationService] Periodic sync registration info:", err)
    );

    // 6. Sync settings with Service Worker so it can run autonomously
    this.syncWithServiceWorker();
  }

  /**
   * Calculates the exact milliseconds remaining until the upcoming 09:00 AM local time.
   */
  private static getMsUntilNext9AM(): number {
    const now = new Date();
    const target = new Date();
    target.setHours(9, 0, 0, 0);

    // If 09:00 AM has already passed today, target 09:00 AM tomorrow
    if (now.getTime() >= target.getTime()) {
      target.setDate(target.getDate() + 1);
    }

    return Math.max(target.getTime() - now.getTime(), 1000);
  }

  /**
   * Schedules the exact setTimeout to fire at 09:00 AM.
   */
  private static scheduleNext9AMTimer() {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

    const msUntil9AM = this.getMsUntilNext9AM();
    console.log(
      `[Daily9AMNotificationService] Next 09:00 AM check scheduled in ${Math.round(
        msUntil9AM / 1000 / 60
      )} minutes.`
    );

    this.timerId = setTimeout(async () => {
      await this.runDaily9AMCheck("exact-timer-9am");
      // Schedule for the next day
      this.scheduleNext9AMTimer();
    }, msUntil9AM);
  }

  /**
   * Catch-up safety check:
   * If the current local time is past 09:00 AM, and today's 09:00 AM check has NOT been executed yet,
   * run it immediately!
   */
  static async verifyAndCatchUp9AMCheck(triggerSource: string): Promise<void> {
    const now = new Date();
    const currentHour = now.getHours();
    const todayYMD = DateUtils.todayCalendarDate();
    const lastRunDate = localStorage.getItem(LAST_9AM_CHECK_DATE_KEY);

    // Check if it's 9:00 AM or later, and today's check has not run yet
    if (currentHour >= 9 && lastRunDate !== todayYMD) {
      console.log(
        `[Daily9AMNotificationService] Triggering 09:00 AM catch-up check (source: ${triggerSource}).`
      );
      await this.runDaily9AMCheck(triggerSource);
    }
  }

  /**
   * Executes the daily upcoming payment check and dispatches lock screen notifications.
   */
  static async runDaily9AMCheck(source: string): Promise<{ notifiedCount: number; upcomingCount: number }> {
    if (this.isRunningCheck) {
      return { notifiedCount: 0, upcomingCount: 0 };
    }
    this.isRunningCheck = true;

    try {
      const todayYMD = DateUtils.todayCalendarDate();
      const settings = getNotificationSettings();

      // If user completely disabled notifications or payment reminders
      if (!settings.enableNotifications || !settings.paymentReminders) {
        return { notifiedCount: 0, upcomingCount: 0 };
      }

      // If native app (Capacitor), reconcile local notifications
      if (isNativeApp()) {
        await NativeNotificationScheduler.reconcile();
        localStorage.setItem(LAST_9AM_CHECK_DATE_KEY, todayYMD);
        localStorage.setItem(LAST_9AM_RUN_TIMESTAMP_KEY, Date.now().toString());
        return { notifiedCount: 0, upcomingCount: 0 };
      }

      // PWA / Web environment
      if (!WebNotificationProvider.isSupported() || Notification.permission !== "granted") {
        return { notifiedCount: 0, upcomingCount: 0 };
      }

      // Generate the canonical upcoming payment items from Dexie
      const upcomingItems = await UpcomingPaymentService.generateUpcomingItems();
      let notifiedCount = 0;

      for (const item of upcomingItems) {
        if (item.isArchived) continue;

        const d = item.dueDate;
        const dueDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
          d.getDate()
        ).padStart(2, "0")}`;

        const daysDiff = this.calculateCalendarDaysDiff(todayYMD, dueDateStr);

        // Determine if this item qualifies for a reminder today based on user settings
        let reminderType: "three-days" | "tomorrow" | "today" | null = null;

        if (daysDiff === 3 && settings.paymentReminders3Days) {
          reminderType = "three-days";
        } else if (daysDiff === 1 && settings.paymentReminders1Day) {
          reminderType = "tomorrow";
        } else if (daysDiff === 0 && settings.paymentRemindersToday) {
          reminderType = "today";
        }

        if (reminderType) {
          // Check if already delivered for this payment on this due date cycle
          const alreadyDelivered = await NotificationStorage.hasBeenDelivered(
            item.id,
            reminderType,
            dueDateStr
          );

          if (!alreadyDelivered) {
            const payload = NotificationFormatter.formatUpcomingPayment(
              item,
              reminderType,
              daysDiff
            );

            // Send native lock screen notification via Service Worker / Web Notification
            const success = await WebNotificationProvider.showNotification(
              payload.title,
              payload.body,
              item.id,
              reminderType
            );

            if (success) {
              await NotificationStorage.saveDelivered(item.id, reminderType, dueDateStr);
              notifiedCount++;
            }
          }
        }
      }

      // Record successful daily 9 AM run
      localStorage.setItem(LAST_9AM_CHECK_DATE_KEY, todayYMD);
      localStorage.setItem(LAST_9AM_RUN_TIMESTAMP_KEY, Date.now().toString());

      // Notify the service worker about the check completion
      this.syncWithServiceWorker();

      return { notifiedCount, upcomingCount: upcomingItems.length };
    } catch (error) {
      console.error("[Daily9AMNotificationService] Error executing 9 AM check:", error);
      return { notifiedCount: 0, upcomingCount: 0 };
    } finally {
      this.isRunningCheck = false;
    }
  }

  /**
   * Registers Periodic Background Sync (supported on Android Chrome/Edge PWAs).
   * Allows the browser to wake up the service worker at or around 9:00 AM even when closed.
   */
  static async registerPeriodicBackgroundSync(): Promise<boolean> {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return false;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      
      // Check Periodic Sync support
      if ("periodicSync" in registration) {
        const periodicSync = (registration as any).periodicSync;
        const tags = await periodicSync.getTags();
        if (!tags.includes("upcoming-payments-9am")) {
          // Min interval 12 hours (43,200,000 ms) so browser can trigger in morning
          await periodicSync.register("upcoming-payments-9am", {
            minInterval: 12 * 60 * 60 * 1000,
          });
          console.log("[Daily9AMNotificationService] Periodic Background Sync registered successfully.");
        }
        return true;
      }

      // Check standard Background Sync support
      if ("sync" in registration) {
        await (registration as any).sync.register("upcoming-payments-sync");
      }

      return false;
    } catch (e) {
      console.warn("[Daily9AMNotificationService] Periodic Sync registration note:", e);
      return false;
    }
  }

  /**
   * Syncs active notification settings with the Service Worker so background events have up-to-date config.
   */
  static syncWithServiceWorker() {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    try {
      if (navigator.serviceWorker.controller) {
        const settings = getNotificationSettings();
        navigator.serviceWorker.controller.postMessage({
          type: "SYNC_SETTINGS_AND_SCHEDULE",
          settings,
          lastCheckDate: localStorage.getItem(LAST_9AM_CHECK_DATE_KEY),
          timestamp: Date.now(),
        });
      }
    } catch (e) {
      console.warn("[Daily9AMNotificationService] SW postMessage sync note:", e);
    }
  }

  /**
   * Simulates an immediate 9:00 AM check for testing and debugging.
   */
  static async testSimulate9AMNotification(): Promise<{ success: boolean; message: string }> {
    try {
      // Native iOS / Capacitor App
      if (isNativeApp()) {
        const { LocalNotifications } = await import("@capacitor/local-notifications");
        let permStatus = await LocalNotifications.checkPermissions();
        if (permStatus.display !== "granted") {
          permStatus = await LocalNotifications.requestPermissions();
          if (permStatus.display !== "granted") {
            return {
              success: false,
              message: "Notification permission was denied. Please enable notifications in iOS Settings.",
            };
          }
        }

        const items = await UpcomingPaymentService.generateUpcomingItems();
        const firstUpcoming = items.find((i) => !i.isArchived) || {
          id: "mock_test_card",
          entityType: "transaction" as const,
          title: "Credit Cards",
          category: "Bills",
          dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
          amount: 200,
          type: "expense",
          isOverdue: false,
          daysRemaining: 3,
          route: "/transactions",
        };

        const daysDiff = firstUpcoming.daysRemaining >= 0 ? firstUpcoming.daysRemaining : 3;
        const reminderType = daysDiff === 0 ? "today" : daysDiff === 1 ? "tomorrow" : "three-days";

        const payload = NotificationFormatter.formatUpcomingPayment(
          firstUpcoming,
          reminderType,
          daysDiff
        );

        // Schedule immediate native iOS local notification with Apple system sound and banner
        await LocalNotifications.schedule({
          notifications: [
            {
              id: Math.floor(Date.now() % 1000000),
              title: payload.title,
              body: payload.body,
              schedule: { at: new Date(Date.now() + 1000) },
              sound: "default",
              threadIdentifier: "finlens-payments",
              extra: {
                paymentId: firstUpcoming.id,
                reminderType,
                route: firstUpcoming.route,
              },
            },
          ],
        });

        return {
          success: true,
          message: `Native iOS notification sent! Look for the banner on your screen or in Notification Center.\n\n${payload.title}\n${payload.body}`,
        };
      }

      // PWA / Browser environment
      if (!WebNotificationProvider.isSupported()) {
        return { success: false, message: "Notifications are not supported in this browser." };
      }

      if (Notification.permission !== "granted") {
        const perm = await Notification.requestPermission();
        if (perm !== "granted") {
          return { success: false, message: "Notification permission was denied." };
        }
      }

      // Fetch first upcoming item, or create a mock upcoming payment if none exist
      const items = await UpcomingPaymentService.generateUpcomingItems();
      const firstUpcoming = items.find((i) => !i.isArchived) || {
        id: "mock_test_card",
        entityType: "transaction" as const,
        title: "Credit Cards",
        category: "Bills",
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        amount: 200,
        type: "expense",
        isOverdue: false,
        daysRemaining: 3,
        route: "/transactions",
      };

      const daysDiff = firstUpcoming.daysRemaining >= 0 ? firstUpcoming.daysRemaining : 3;
      const reminderType = daysDiff === 0 ? "today" : daysDiff === 1 ? "tomorrow" : "three-days";

      const payload = NotificationFormatter.formatUpcomingPayment(
        firstUpcoming,
        reminderType,
        daysDiff
      );

      const success = await WebNotificationProvider.showNotification(
        payload.title,
        payload.body,
        firstUpcoming.id,
        "test_9am_preview"
      );

      if (success) {
        return {
          success: true,
          message: `9:00 AM Notification sent! Check your phone's lock screen.\n\nTitle: ${payload.title}\nBody: ${payload.body}`,
        };
      } else {
        return { success: false, message: "Failed to display lock screen notification." };
      }
    } catch (err: any) {
      return { success: false, message: err.message || "Failed running notification test." };
    }
  }

  private static calculateCalendarDaysDiff(todayStr: string, futureStr: string): number {
    const [tY, tM, tD] = todayStr.split("-").map(Number);
    const [fY, fM, fD] = futureStr.split("-").map(Number);
    const todayUtc = Date.UTC(tY, tM - 1, tD);
    const futureUtc = Date.UTC(fY, fM - 1, fD);
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.round((futureUtc - todayUtc) / msPerDay);
  }
}
