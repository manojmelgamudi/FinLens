export class WebNotificationProvider {
  /**
   * Attempts to show a notification via the Service Worker if available,
   * falling back to standard Web Notification API if absolutely necessary.
   */
  static async showNotification(
    title: string,
    body: string,
    paymentId: string,
    reminderType: string
  ): Promise<boolean> {
    if (!("Notification" in window)) {
      return false;
    }

    if (Notification.permission !== "granted") {
      return false;
    }

    const data = {
      paymentId,
      reminderType,
      url: "/timeline", // PWA can read this on click
    };

    const options: NotificationOptions = {
      body,
      icon: "/pwa-192x192.png",
      badge: "/pwa-72x72.png",
      tag: `${paymentId}:${reminderType}`,
      data,
      requireInteraction: true,
    };

    try {
      if ("serviceWorker" in navigator) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration && "showNotification" in registration) {
          await registration.showNotification(title, options);
          return true;
        }
      }

      // Fallback
      new Notification(title, options);
      return true;
    } catch (e) {
      console.warn("[WebNotificationProvider] Failed to show notification:", e);
      return false;
    }
  }

  static isSupported(): boolean {
    return "Notification" in window;
  }

  static async requestPermission(): Promise<NotificationPermission> {
    if (!this.isSupported()) return "denied";
    return await Notification.requestPermission();
  }
}
