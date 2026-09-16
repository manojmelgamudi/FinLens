import { LocalNotifications, ScheduleOptions, LocalNotificationSchema } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import { isNativeApp } from '@/src/native';
import { getNotificationSettings } from '../store/NotificationSettingsStore';
import { UpcomingPaymentService, UpcomingItem } from '../reminderEngine/UpcomingPaymentService';
import { getCurrencyConfig } from '@/src/features/core/utils/utils';
import { DateUtils } from '@/src/features/core/utils/dateUtils';

export class NativeNotificationScheduler {
  private static isReconciling = false;

  /**
   * Reconciles the native Android local notification schedule with the current FinLens payment data.
   */
  static async reconcile(): Promise<void> {
    if (!isNativeApp()) return;
    if (this.isReconciling) return;
    this.isReconciling = true;

    try {
      const settings = getNotificationSettings();
      
      if (!settings.paymentReminders || (!settings.paymentReminders3Days && !settings.paymentReminders1Day && !settings.paymentRemindersToday && !settings.paymentReminders1Hour)) {
        await this.cancelAllScheduled();
        return;
      }

      const upcomingItems = await UpcomingPaymentService.generateUpcomingItems();

      if (Capacitor.getPlatform() === 'ios') {
        const { FinLensNotificationScheduler } = await import('./FinLensNotificationSchedulerPlugin');
        
        // Check OS permission
        const permStatus = await FinLensNotificationScheduler.getPermissionStatus();
        if (permStatus.status !== 'authorized') return;

        // Map data to normalized format for Native Swift Plugin
        const currencySym = getCurrencyConfig().symbol;
        const mappedItems = upcomingItems.map(item => {
          const d = item.dueDate;
          const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          return {
            id: item.id,
            title: item.title,
            amountText: `${currencySym}${item.amount.toLocaleString()}`,
            dueDateYMD: ymd,
            dueDateISO: item.dueDate.toISOString(),
            hasExactTime: !!item.hasExactTime,
            route: item.route,
            sourceType: item.entityType
          };
        });

        await FinLensNotificationScheduler.reconcilePaymentReminders({
          payments: mappedItems,
          settings: {
            paymentReminders: settings.paymentReminders,
            paymentReminders3Days: settings.paymentReminders3Days,
            paymentReminders1Day: settings.paymentReminders1Day,
            paymentRemindersToday: settings.paymentRemindersToday,
            paymentReminders1Hour: settings.paymentReminders1Hour
          }
        });
      } else {
        // Android fallback (using existing @capacitor/local-notifications)
        const permStatus = await LocalNotifications.checkPermissions();
        if (permStatus.display !== 'granted') {
          // We do not have Android permission, we cannot schedule
          return;
        }

        // 1. Generate expected schedules
        const expectedSchedules = this.generateExpectedSchedules(upcomingItems, settings);

        // 2. Fetch current pending schedules
        const pendingRes = await LocalNotifications.getPending();
        const pendingList = pendingRes.notifications;

        // 3. Diffing
        const expectedMap = new Map(expectedSchedules.map(s => [s.id, s]));
        const pendingIds = new Set(pendingList.map(p => p.id));

        const toCancel = pendingList.filter(p => !expectedMap.has(p.id));
        const toSchedule = expectedSchedules.filter(s => !pendingIds.has(s.id));

        // 4. Execute Cancel
        if (toCancel.length > 0) {
          await LocalNotifications.cancel({ notifications: toCancel.map(p => ({ id: p.id })) });
        }

        // 5. Execute Schedule
        if (toSchedule.length > 0) {
          // Capacitor might limit the batch size or fail if one is malformed. Schedule them together.
          await LocalNotifications.schedule({ notifications: toSchedule });
        }
      }

    } catch (e) {
      console.error("[NativeNotificationScheduler] Failed to reconcile", e);
    } finally {
      this.isReconciling = false;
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
      
      // Calculate how many days away the due date is *right now* to avoid scheduling things in the past.
      const daysDiff = this.calculateCalendarDaysDiff(todayYMD, dueDateStr);
      
      // The payment must be strictly in the future or today to schedule a reminder.
      // If it's passed, don't schedule.
      if (daysDiff < 0) continue;

      const [dY, dM, dD] = dueDateStr.split("-").map(Number);
      
      const typeLabel = item.title; // e.g. "Netflix"
      const amountStr = `${currencySym}${item.amount.toLocaleString()}`;

      // Schedule "3 days before"
      if (settings.paymentReminders3Days && daysDiff >= 3) {
        const atDate = new Date(dY, dM - 1, dD - 3, 9, 0, 0); // 9:00 AM local time
        schemas.push(this.buildSchema(item, "three-days", "Upcoming payment", `${typeLabel}\n${amountStr}\nDue in 3 days`, atDate));
      }

      // Schedule "Tomorrow" (1 day before)
      if (settings.paymentReminders1Day && daysDiff >= 1) {
        const atDate = new Date(dY, dM - 1, dD - 1, 9, 0, 0); // 9:00 AM local time
        schemas.push(this.buildSchema(item, "tomorrow", "Payment tomorrow", `${typeLabel}\n${amountStr}\nDue tomorrow`, atDate));
      }

      // Schedule "Today"
      if (settings.paymentRemindersToday && daysDiff >= 0) {
        const atDate = new Date(dY, dM - 1, dD, 9, 0, 0); // 9:00 AM local time
        schemas.push(this.buildSchema(item, "today", "Payment due today", `${typeLabel}\n${amountStr}\nDue today`, atDate));
      }

      // Schedule "1 Hour Before"
      if (settings.paymentReminders1Hour && item.hasExactTime) {
        // Compute the time difference in MS to make sure the 1-hour reminder is still in the future
        const oneHourBefore = new Date(d.getTime() - (60 * 60 * 1000));
        if (oneHourBefore.getTime() > Date.now()) {
          const hourStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          schemas.push(this.buildSchema(item, "1h", "Payment due in 1 hour", `${typeLabel}\n${amountStr}\nDue at ${hourStr}`, oneHourBefore));
        }
      }
    }

    return schemas;
  }

  private static buildSchema(item: UpcomingItem, reminderType: string, title: string, body: string, atDate: Date): LocalNotificationSchema {
    // Generate a deterministic integer ID based on the string hash so it's consistent.
    const d = item.dueDate;
    const dueDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const rawId = `${item.id}:${reminderType}:${dueDateStr}`;
    const numericId = this.stringToHash(rawId);

    return {
      id: numericId,
      title,
      body,
      schedule: { at: atDate },
      channelId: "payment_reminders", // We will create this channel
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
