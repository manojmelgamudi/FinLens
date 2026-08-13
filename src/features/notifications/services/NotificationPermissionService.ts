export class NotificationPermissionService {
  static async requestPermission(): Promise<boolean> {
    if (!("Notification" in window)) {
      return false;
    }
    const permission = await Notification.requestPermission();
    return permission === "granted";
  }

  static getPermissionStatus(): NotificationPermission {
    if (!("Notification" in window)) {
      return "denied";
    }
    return Notification.permission;
  }
}
