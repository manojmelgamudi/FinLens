import { LocalNotifications, ScheduleOptions } from '@capacitor/local-notifications';
import { isNativeApp } from './platform';

export async function requestNotificationPermissions(): Promise<boolean> {
  if (isNativeApp()) {
    const permStatus = await LocalNotifications.requestPermissions();
    return permStatus.display === 'granted';
  } else if ('Notification' in window) {
    if (Notification.permission === 'granted') return true;
    if (Notification.permission !== 'denied') {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    }
  }
  return false;
}

export async function scheduleNotification(options: ScheduleOptions): Promise<void> {
  if (isNativeApp()) {
    await LocalNotifications.schedule(options);
  } else {
    // PWA / Web fallback (only supports immediate local notifications natively unless using Push/ServiceWorker)
    if ('Notification' in window && Notification.permission === 'granted') {
      options.notifications.forEach(notif => {
        // Mocking scheduled local notification using a setTimeout if it's within a short period, 
        // though typically web relies on server-sent push notifications for true background scheduling.
        const delay = notif.schedule?.at ? notif.schedule.at.getTime() - Date.now() : 0;
        if (delay <= 0) {
          new Notification(notif.title, { body: notif.body });
        } else {
          setTimeout(() => {
            new Notification(notif.title, { body: notif.body });
          }, delay);
        }
      });
    }
  }
}

export async function checkNotificationPermissions(): Promise<boolean> {
  if (isNativeApp()) {
    const permStatus = await LocalNotifications.checkPermissions();
    return permStatus.display === 'granted';
  } else if ('Notification' in window) {
    return Notification.permission === 'granted';
  }
  return false;
}

export async function clearPendingNotifications(): Promise<void> {
  if (isNativeApp()) {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  }
}
