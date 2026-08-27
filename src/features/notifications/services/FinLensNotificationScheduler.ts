import { isNativeApp, requestNotificationPermissions, checkNotificationPermissions, scheduleNotification, clearPendingNotifications } from '@/src/native';
import { db } from '@/src/features/core/db/db';
import { WebPushManager } from './WebPushManager';
import { getNotificationSettings } from '../store/NotificationSettingsStore';
import { ScheduledPaymentReminder } from './PaymentReminderSync';
import { RecurringItem, RecurringType, Transaction } from "@/src/features/core/types/types";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { getApiUrl } from "@/src/features/core/utils/api";

export class FinLensNotificationScheduler {
  private static isSyncing = false;
  private static initialized = false;

  static async init() {
    if (this.initialized) return;
    this.initialized = true;
    
    if (isNativeApp()) {
      try {
        const hasPerms = await checkNotificationPermissions();
        if (!hasPerms) {
          await requestNotificationPermissions();
        }
      } catch (e) {
        console.error('[FinLensNotificationScheduler] Error checking native permissions:', e);
      }
    }
  }

  /**
   * Deterministically hash a string into a positive 32-bit integer.
   * Required for Capacitor LocalNotifications which expects an integer ID.
   */
  private static generateNumericId(paymentId: string, reminderType: string): number {
    const str = `${paymentId}_${reminderType}`;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  static async syncUpcomingPaymentReminders(accountId?: string | null): Promise<void> {
    if (this.isSyncing) return;
    this.isSyncing = true;

    try {
      const settings = getNotificationSettings();
      if (!settings.enableNotifications || !settings.paymentReminders) {
        await this.clearAllSchedules(accountId);
        return;
      }

      const remindersToSchedule: ScheduledPaymentReminder[] = [];
      const now = new Date();
      const currentMs = now.getTime();

      // 1. Scan db.transactions
      const transactions = await db.transactions.where('isDeleted').equals(0).toArray();
      for (const tx of transactions) {
        const txAny = tx as any;
        const statusLower = (txAny.status || '').toLowerCase();
        if (statusLower === 'paid' || statusLower === 'completed') continue;

        const dueDateStr = tx.dueDate || txAny.nextDueDate;
        if (!dueDateStr) continue;

        // Parse local date strictly without UTC conversion shifting days
        const dueDateTime = new Date(dueDateStr);
        if (isNaN(dueDateTime.getTime())) continue;
        if (dueDateTime.getTime() < currentMs - 24 * 60 * 60 * 1000) continue; // More than 1 day old

        const amountFormatted = tx.amount ? `${getCurrencyConfig().symbol}${tx.amount.toLocaleString()}` : '';
        const titleLabel = txAny.merchant || txAny.title || tx.category || tx.note || 'Payment';
        const typeLabel = tx.type ? tx.type.replace(/_/g, ' ') : 'Payment';

        // Day Before Reminder (9:00 AM local time)
        const dayBeforeDate = new Date(dueDateTime);
        dayBeforeDate.setDate(dayBeforeDate.getDate() - 1);
        dayBeforeDate.setHours(9, 0, 0, 0);

        if (dayBeforeDate.getTime() > currentMs) {
          remindersToSchedule.push({
            paymentId: tx.id,
            reminderType: 'DAY_BEFORE',
            scheduledTime: dayBeforeDate.toISOString(),
            title: `${titleLabel} — ${amountFormatted} due tomorrow`,
            body: `${typeLabel} payment of ${amountFormatted} is due tomorrow.`,
            transactionType: tx.type,
          });
        }

        // Same Day Reminder (3 hours before if time specified, else 9:00 AM)
        const sameDayDate = new Date(dueDateTime);
        if (txAny.time && typeof txAny.time === 'string' && txAny.time.includes(':')) {
          const [h, m] = txAny.time.split(':').map(Number);
          if (!isNaN(h)) {
             sameDayDate.setHours(Math.max(0, h - 3), m || 0, 0, 0);
          } else {
             sameDayDate.setHours(9, 0, 0, 0);
          }
        } else {
          sameDayDate.setHours(9, 0, 0, 0);
        }

        if (sameDayDate.getTime() > currentMs) {
          remindersToSchedule.push({
            paymentId: tx.id,
            reminderType: 'SAME_DAY',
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
          if (rec.isDeleted || rec.status === 'paused' || rec.status === 'cancelled') continue;
          if (!rec.nextDueDate) continue;

          const dueDateTime = new Date(rec.nextDueDate);
          if (isNaN(dueDateTime.getTime()) || dueDateTime.getTime() < currentMs - 24 * 60 * 60 * 1000) continue;

          const amountFormatted = rec.amount ? `${getCurrencyConfig().symbol}${rec.amount.toLocaleString()}` : '';
          const titleLabel = rec.name || recAny.title || recAny.merchant || 'Subscription';

          const dayBeforeDate = new Date(dueDateTime);
          dayBeforeDate.setDate(dayBeforeDate.getDate() - 1);
          dayBeforeDate.setHours(9, 0, 0, 0);

          if (dayBeforeDate.getTime() > currentMs) {
            remindersToSchedule.push({
              paymentId: `rec_${rec.id}`,
              reminderType: 'DAY_BEFORE',
              scheduledTime: dayBeforeDate.toISOString(),
              title: `${titleLabel} — ${amountFormatted} renews tomorrow`,
              body: `Recurring subscription payment of ${amountFormatted} is due tomorrow.`,
              transactionType: 'subscription',
            });
          }

          const sameDayDate = new Date(dueDateTime);
          sameDayDate.setHours(9, 0, 0, 0);
          if (sameDayDate.getTime() > currentMs) {
            remindersToSchedule.push({
              paymentId: `rec_${rec.id}`,
              reminderType: 'SAME_DAY',
              scheduledTime: sameDayDate.toISOString(),
              title: `${titleLabel} — ${amountFormatted} due today`,
              body: `Recurring subscription payment of ${amountFormatted} is due today.`,
              transactionType: 'subscription',
            });
          }
        }
      } catch (e) {
        // ignore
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

          const amountFormatted = remAny.amount ? `${getCurrencyConfig().symbol}${remAny.amount.toLocaleString()}` : '';
          const titleLabel = remAny.title || remAny.name || 'Bill Reminder';

          const sameDayDate = new Date(dueDateTime);
          if (sameDayDate.getTime() > currentMs) {
            remindersToSchedule.push({
              paymentId: `rem_${remAny.id}`,
              reminderType: 'SAME_DAY',
              scheduledTime: sameDayDate.toISOString(),
              title: `${titleLabel} ${amountFormatted ? '— ' + amountFormatted : ''}`,
              body: `Upcoming reminder: ${titleLabel}`,
              transactionType: 'reminder',
            });
          }
        }
      } catch (e) {
        // ignore
      }

      await this.applySchedules(remindersToSchedule, accountId);
    } catch (err) {
      console.error('[FinLensNotificationScheduler] Failed synchronizing payment reminders:', err);
    } finally {
      this.isSyncing = false;
    }
  }

  private static async clearAllSchedules(accountId?: string | null) {
    if (isNativeApp()) {
      try {
        await clearPendingNotifications();
      } catch (e) {
        console.error('Failed to clear native notifications', e);
      }
    } else {
      await this.postSchedulesToServer([], accountId);
    }
  }

  private static async applySchedules(schedules: ScheduledPaymentReminder[], accountId?: string | null) {
    if (isNativeApp()) {
      try {
        // Clear existing pending notifications first to ensure idempotency
        await clearPendingNotifications();

        // Max limit cap (e.g. 50 items) so we don't overwhelm iOS limit (64)
        const toSchedule = schedules.slice(0, 50).map(s => {
          const id = this.generateNumericId(s.paymentId, s.reminderType);
          return {
            id,
            title: s.title,
            body: s.body,
            schedule: { at: new Date(s.scheduledTime) },
            extra: { paymentId: s.paymentId, type: s.transactionType }
          };
        });

        if (toSchedule.length > 0) {
          await scheduleNotification({ notifications: toSchedule });
        }
      } catch (e) {
        console.error('[FinLensNotificationScheduler] Error scheduling native notifications:', e);
      }
    } else {
      // Fallback to Web Push logic
      await this.postSchedulesToServer(schedules, accountId);
    }
  }

  private static async postSchedulesToServer(schedules: ScheduledPaymentReminder[], accountId?: string | null) {
    const installationId = WebPushManager.getInstallationId();
    const installationToken = WebPushManager.getInstallationToken();
    if (!installationToken) return;

    try {
      const res = await fetch(getApiUrl('/api/push/sync-schedules'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          installationId,
          installationToken,
          accountId: accountId || null,
          schedules,
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        console.warn('[FinLensNotificationScheduler] Server sync response not OK:', text);
      }
    } catch (e) {
      console.warn('[FinLensNotificationScheduler] Network unavailable for WebPush fallback', e);
    }
  }
}
