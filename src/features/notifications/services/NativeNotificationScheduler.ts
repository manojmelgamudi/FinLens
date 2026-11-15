import { LocalNotifications, ScheduleOptions, LocalNotificationSchema } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { isNativeApp } from '@/src/native';
import { getNotificationSettings } from '../store/NotificationSettingsStore';
import { UpcomingPaymentService, UpcomingItem } from '../reminderEngine/UpcomingPaymentService';
import { getCurrencyConfig } from '@/src/features/core/utils/utils';
import { DateUtils } from '@/src/features/core/utils/dateUtils';
import { NotificationFormatter } from '../formatters/NotificationFormatter';
import { NotificationStorage } from '../reminderEngine/NotificationStorage';

export class NativeNotificationScheduler {
  private static isReconciling = false;

  /**
   * Reconciles the native iOS/Android local notification schedule with the current FinLens payment data.
   */
  static async reconcile(): Promise<void> {
    if (!isNativeApp()) return;
    if (this.isReconciling) return;
    this.isReconciling = true;

    try {
      const settings = getNotificationSettings();
      
      if (!settings.pushNotifications || !settings.paymentReminders || (!settings.paymentReminders3Days && !settings.paymentReminders1Day && !settings.paymentRemindersToday && !settings.paymentReminders1Hour)) {
        await this.cancelAllScheduled();
        return;
      }

      const upcomingItems = await UpcomingPaymentService.generateUpcomingItems();

      // Reconcile pending notifications for all native platforms using @capacitor/local-notifications
      const permStatus = await LocalNotifications.checkPermissions();
      if (permStatus.display !== 'granted') {
        // We do not have permission, we cannot schedule
        return;
      }

      // 1. Catch up on any payments due today where 09:00 AM has passed and hasn't been delivered yet
      await this.catchUpTodayDelivered(upcomingItems, settings);

      // 2. Generate expected future schedules
      const expectedSchedules = this.generateExpectedSchedules(upcomingItems, settings);

      // 3. Fetch current pending schedules
      const pendingRes = await LocalNotifications.getPending();
      const pendingList = pendingRes.notifications;

      // 4. Diffing
      const expectedMap = new Map(expectedSchedules.map(s => [s.id, s]));
      const pendingIds = new Set(pendingList.map(p => p.id));

      const toCancel = pendingList.filter(p => !expectedMap.has(p.id));
      const toSchedule = expectedSchedules.filter(s => !pendingIds.has(s.id));

      // 5. Execute Cancel
      if (toCancel.length > 0) {
        await LocalNotifications.cancel({ notifications: toCancel.map(p => ({ id: p.id })) });
      }

      // 6. Execute Schedule
      if (toSchedule.length > 0) {
        await LocalNotifications.schedule({ notifications: toSchedule });
      }

    } catch (e) {
      console.error("[NativeNotificationScheduler] Failed to reconcile", e);
    } finally {
      this.isReconciling = false;
    }
  }

  /**
   * Dispatches an immediate catch-up alert if it is currently 9:00 AM or later and today's due payment
   * has not yet been notified.
   */
  private static async catchUpTodayDelivered(items: UpcomingItem[], settings: any): Promise<void> {
    if (!settings.paymentRemindersToday) return;
    const now = new Date();
    if (now.getHours() < 9) return;

    const todayYMD = DateUtils.todayCalendarDate();

    for (const item of items) {
      if (item.isArchived) continue;
      const d = item.dueDate;
      const dueDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const daysDiff = this.calculateCalendarDaysDiff(todayYMD, dueDateStr);

      if (daysDiff === 0) {
        const alreadyDelivered = await NotificationStorage.hasBeenDelivered(item.id, "today", dueDateStr);
        if (!alreadyDelivered) {
          const payload = NotificationFormatter.formatUpcomingPayment(item, "today", 0);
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
                  paymentId: item.id,
                  reminderType: "today",
                  route: item.route,
                },
              },
            ],
          });
          await NotificationStorage.saveDelivered(item.id, "today", dueDateStr);
        }
      }
    }
  }

  static async cancelAllScheduled(): Promise<void> {
    if (!isNativeApp()) return;
    try {
      const pendingRes = await LocalNotifications.getPending();
      if (pendingRes.notifications.length > 0) {
        await LocalNotifications.cancel({ notifications: pendingRes.notifications.map(p => ({ id: p.id })) });
      }
    } catch (e) {
      console.error("[NativeNotificationScheduler] Error cancelling all", e);
    }
  }

  /**
   * Generates exact Capacitor LocalNotification objects for future dates up to 30 days.
   */
  private static generateExpectedSchedules(items: UpcomingItem[], settings: any): LocalNotificationSchema[] {
    const schemas: LocalNotificationSchema[] = [];
    const todayYMD = DateUtils.todayCalendarDate();
    const currencySym = getCurrencyConfig().symbol;

    for (const item of items) {
      if (item.isArchived) continue;
      
      const d = item.dueDate;
      const dueDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      
      const daysDiff = this.calculateCalendarDaysDiff(todayYMD, dueDateStr);
      if (daysDiff < 0) continue;

      const [dY, dM, dD] = dueDateStr.split("-").map(Number);

      // Schedule "3 days before"
      if (settings.paymentReminders3Days && daysDiff >= 3) {
        const atDate = new Date(dY, dM - 1, dD - 3, 9, 0, 0); // 9:00 AM local time
        if (atDate.getTime() > Date.now()) {
          schemas.push(this.buildSchema(item, "three-days", daysDiff, atDate));
        }
      }

      // Schedule "Tomorrow" (1 day before)
      if (settings.paymentReminders1Day && daysDiff >= 1) {
        const atDate = new Date(dY, dM - 1, dD - 1, 9, 0, 0); // 9:00 AM local time
        if (atDate.getTime() > Date.now()) {
          schemas.push(this.buildSchema(item, "tomorrow", daysDiff, atDate));
        }
      }

      // Schedule "Today"
      if (settings.paymentRemindersToday && daysDiff >= 0) {
        const atDate = new Date(dY, dM - 1, dD, 9, 0, 0); // 9:00 AM local time
        if (atDate.getTime() > Date.now()) {
          schemas.push(this.buildSchema(item, "today", daysDiff, atDate));
        }
      }

      // Schedule "1 Hour Before"
      if (settings.paymentReminders1Hour && item.hasExactTime) {
        const oneHourBefore = new Date(d.getTime() - (60 * 60 * 1000));
        if (oneHourBefore.getTime() > Date.now()) {
          schemas.push(this.buildSchema(item, "1h", daysDiff, oneHourBefore));
        }
      }
    }

    return schemas;
  }

  private static buildSchema(item: UpcomingItem, reminderType: string, daysDiff: number, atDate: Date): LocalNotificationSchema {
    const d = item.dueDate;
    const dueDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const rawId = `v2:${item.id}:${reminderType}:${dueDateStr}`;
    const numericId = this.stringToHash(rawId);

    const payload = NotificationFormatter.formatUpcomingPayment(item, reminderType, daysDiff);

    return {
      id: numericId,
      title: payload.title,
      body: payload.body,
      schedule: { at: atDate, allowWhileIdle: true },
      sound: "default",
      threadIdentifier: payload.threadIdentifier || "finlens-payments",
      channelId: "payment_reminders",
      smallIcon: "ic_stat_notification",
      iconColor: "#00bcd4",
      extra: {
        paymentId: item.id,
        reminderType,
        sourceType: item.entityType,
        route: item.route
      },
      actionTypeId: "PAYMENT_ACTIONS"
    };
  }

  private static calculateCalendarDaysDiff(todayStr: string, futureStr: string): number {
    const [tY, tM, tD] = todayStr.split("-").map(Number);
    const [fY, fM, fD] = futureStr.split("-").map(Number);
    const todayUtc = Date.UTC(tY, tM - 1, tD);
    const futureUtc = Date.UTC(fY, fM - 1, fD);
    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.round((futureUtc - todayUtc) / msPerDay);
  }

  /**
   * Deterministic simple string hash for Capacitor local notification ID (which must be int32).
   */
  private static stringToHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash); // Capacitor needs positive IDs usually, or at least it's safer
  }
}
