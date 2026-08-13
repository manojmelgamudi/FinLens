import { AppNotification } from "../models/types";
import { NotificationRepository } from "./NotificationRepository";
import { v4 as uuidv4 } from "uuid";
import { auth } from "@/src/features/core/db/firebase";
import { getNotificationSettings, isQuietHoursActive } from "../store/NotificationSettingsStore";

export class NotificationService {
  static async createNotification(
    data: Omit<AppNotification, "userId" | "createdAt" | "read" | "dismissed" | "archived"> & { id?: string, createdAt?: number }
  ): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    
    const settings = getNotificationSettings();
    
    if (!settings.enableNotifications) return;

    // Filter by type
    if (data.type === "bill" && !settings.paymentReminders) return;
    if (data.type === "people" && !settings.repaymentReminders) return;
    if (data.type === "budget" && !settings.budgetAlerts) return;
    if (data.type === "ai" && !settings.importNotifications) return;
    if (data.type === "sync" && !settings.cloudSync) return;

    const notification: AppNotification = {
      ...data,
      id: data.id || uuidv4(),
      userId: user.uid,
      createdAt: data.createdAt || Date.now(),
      read: false,
      dismissed: false,
      archived: false,
    };

    await NotificationRepository.create(user.uid, notification);
  }

  static async markAsRead(notificationId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    await NotificationRepository.update(user.uid, notificationId, { read: true });
  }

  static async markAsUnread(notificationId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    await NotificationRepository.update(user.uid, notificationId, { read: false });
  }

  static async markAllAsRead(notifications: AppNotification[]): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    const unread = notifications.filter(n => !n.read);
    if (unread.length > 0) {
      await NotificationRepository.markAllAsRead(user.uid, unread);
    }
  }

  static async dismiss(notificationId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    await NotificationRepository.update(user.uid, notificationId, { dismissed: true });
  }

  static async archive(notificationId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    await NotificationRepository.update(user.uid, notificationId, { archived: true });
  }

  static async clearAll(notifications: AppNotification[]): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    if (notifications.length > 0) {
      await NotificationRepository.deleteAll(user.uid, notifications);
    }
  }

  static async delete(notificationId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    await NotificationRepository.delete(user.uid, notificationId);
  }

  static async deleteByEntityId(entityId: string): Promise<void> {
    const user = auth.currentUser;
    if (!user) return;
    await NotificationRepository.deleteByEntityId(user.uid, entityId);
  }

  static async getByEntityId(entityId: string): Promise<AppNotification[]> {
    const user = auth.currentUser;
    if (!user) return [];
    return await NotificationRepository.getByEntityId(user.uid, entityId);
  }
}
