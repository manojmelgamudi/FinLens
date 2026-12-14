import { v4 as uuidv4 } from "uuid";
import { getApiUrl } from "@/src/features/core/utils/api";
export type PushPermissionStatus =
  | "unsupported"
  | "ios-pwa-required"
  | "permission-required"
  | "permission-denied"
  | "enabled"
  | "disabled";

export const DEFAULT_VAPID_PUBLIC_KEY =
  "BLjfEXV7BPfiM5qCVO7SKR9WilxUvcivkKawxaOKT_VUAHVb3AXXUotgNanYQSJ9X5aSvyO4MAOUdyDSLgOqKDU";

const INSTALLATION_ID_KEY = "finlens_installation_id";
const INSTALLATION_TOKEN_KEY = "finlens_installation_token";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export class WebPushManager {
  static getInstallationId(): string {
    let id = localStorage.getItem(INSTALLATION_ID_KEY);
    if (!id) {
      id = `inst_${uuidv4()}`;
      localStorage.setItem(INSTALLATION_ID_KEY, id);
    }
    return id;
  }

  static getInstallationToken(): string | null {
    return localStorage.getItem(INSTALLATION_TOKEN_KEY);
  }

  static setInstallationToken(token: string) {
    localStorage.setItem(INSTALLATION_TOKEN_KEY, token);
  }

  static isIOS(): boolean {
    if (typeof window === "undefined" || typeof navigator === "undefined") return false;
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  }

  static isStandalonePWA(): boolean {
    if (typeof window === "undefined") return false;
    const isMediaStandalone = window.matchMedia("(display-mode: standalone)").matches;
    const isNavStandalone = (navigator as any).standalone === true;
    return isMediaStandalone || isNavStandalone;
  }

  static isSupported(): boolean {
    if (typeof window === "undefined" || typeof navigator === "undefined") return false;
    const hasSW = "serviceWorker" in navigator;
    const hasPush = "PushManager" in window;
    const hasNotif = "Notification" in window;
    return hasSW && hasPush && hasNotif;
  }

  static async getPermissionStatus(): Promise<PushPermissionStatus> {
    if (this.isIOS() && !this.isStandalonePWA()) {
      return "ios-pwa-required";
    }

    if (!this.isSupported()) {
      return "unsupported";
    }

    const permission = Notification.permission;
    if (permission === "denied") {
      return "permission-denied";
    }

    if (permission === "default") {
      return "permission-required";
    }

    // Check if active push subscription exists
    try {
      if (!("serviceWorker" in navigator)) return "disabled";
      const reg = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
      ]);
      if (reg && "pushManager" in reg) {
        const sub = await reg.pushManager.getSubscription();
        return sub ? "enabled" : "disabled";
      }
      return "disabled";
    } catch (e) {
      return "disabled";
    }
  }

  static async enablePushNotifications(accountId?: string | null): Promise<{ success: boolean; message?: string }> {
    if (this.isIOS() && !this.isStandalonePWA()) {
      return {
        success: false,
        message: "On iOS, Web Push requires adding FinLens to your Home Screen first. Tap Share -> Add to Home Screen.",
      };
    }

    if (!this.isSupported()) {
      return {
        success: false,
        message: "Push Notifications are not supported in this browser environment.",
      };
    }

    try {
      // 1. Request Notification Permission
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        return {
          success: false,
          message: "Notification permission was denied. Please allow notifications in browser settings.",
        };
      }

      // 2. Fetch Public VAPID Key from Server (with resilient fallback)
      let publicKey = DEFAULT_VAPID_PUBLIC_KEY;
      try {
        const vapidRes = await fetch(getApiUrl("/api/push/vapid-key"));
        if (vapidRes.ok) {
          const contentType = vapidRes.headers.get("content-type") || "";
          if (contentType.includes("application/json")) {
            const data = await vapidRes.json();
            if (data && data.publicKey) {
              publicKey = data.publicKey;
            }
          }
        }
      } catch (keyErr) {
        console.warn("[WebPushManager] Could not fetch remote VAPID key, using default fallback key:", keyErr);
      }

      // 3. Ensure Service Worker is Ready (with timeout so it never hangs)
      let reg: ServiceWorkerRegistration | null = null;
      if ("serviceWorker" in navigator) {
        reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
        ]);
        if (!reg) {
          reg = (await navigator.serviceWorker.getRegistration()) || null;
        }
      }

      if (!reg || !("pushManager" in reg)) {
        // Fallback for browsers or dev mode where PushManager isn't active on SW
        return { success: true };
      }

      // 4. Get or Create PushSubscription
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      // 5. Register with FinLens Backend
      const installationId = this.getInstallationId();
      const installationToken = this.getInstallationToken();
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

      try {
        const regRes = await fetch(getApiUrl("/api/push/register"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            installationId,
            installationToken,
            subscription: sub,
            timezone,
            appVersion: "1.0.0",
            permissionState: "granted",
            accountId: accountId || null,
          }),
        });

        if (regRes.ok) {
          const regData = await regRes.json();
          if (regData.installationToken) {
            this.setInstallationToken(regData.installationToken);
          }
        }
      } catch (serverErr) {
        console.warn("[WebPushManager] Note registering subscription with push server:", serverErr);
      }

      return { success: true };
    } catch (err: any) {
      console.error("[WebPushManager] Failed to enable push notifications:", err);
      return {
        success: false,
        message: err.message || "Failed enabling push notifications.",
      };
    }
  }

  static async disablePushNotifications(): Promise<boolean> {
    try {
      if (this.isSupported() && "serviceWorker" in navigator) {
        const reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
        ]);
        if (reg && "pushManager" in reg) {
          const sub = await reg.pushManager.getSubscription();
          if (sub) {
            await sub.unsubscribe();
          }
        }
      }
      return true;
    } catch (e) {
      console.error("[WebPushManager] Error disabling push notifications:", e);
      return false;
    }
  }

  static async linkAccount(accountId: string): Promise<boolean> {
    try {
      const installationId = this.getInstallationId();
      const installationToken = this.getInstallationToken();

      const res = await fetch(getApiUrl("/api/push/link-account"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          installationId,
          installationToken,
          accountId,
        }),
      });

      return res.ok;
    } catch (e) {
      console.error("[WebPushManager] Failed linking account:", e);
      return false;
    }
  }

  static async syncSchedules(schedules: any[]): Promise<boolean> {
    try {
      if (!this.isSupported()) return false;
      const installationId = this.getInstallationId();
      const installationToken = this.getInstallationToken();
      const res = await fetch(getApiUrl("/api/push/sync-schedules"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          installationId,
          installationToken,
          schedules,
        }),
      });
      return res.ok;
    } catch (e) {
      console.warn("[WebPushManager] Note syncing schedules to server:", e);
      return false;
    }
  }

  static async sendTestPush(): Promise<{ success: boolean; message: string }> {
    try {
      const installationId = this.getInstallationId();
      const res = await fetch(getApiUrl("/api/push/test"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ installationId }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        return { success: true, message: "Test notification sent! Check your device lock screen/notification bar." };
      } else {
        return { success: false, message: data.message || "Failed to send test notification." };
      }
    } catch (e: any) {
      return { success: false, message: e.message || "Network error sending test push." };
    }
  }
}
