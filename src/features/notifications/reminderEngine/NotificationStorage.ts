import { db } from "@/src/features/core/db/db";

export class NotificationStorage {
  /**
   * Checks if a notification with a specific reminder type has already been delivered.
   */
  static async hasBeenDelivered(paymentId: string, reminderType: string, dueDateStr: string): Promise<boolean> {
    const records = await db.notificationHistory
      .where("paymentId")
      .equals(paymentId)
      .toArray();

    return records.some(
      (r) => r.reminderType === reminderType && r.dueDate === dueDateStr
    );
  }

  /**
   * Saves a record indicating a notification was delivered.
   */
  static async saveDelivered(paymentId: string, reminderType: string, dueDateStr: string): Promise<void> {
    const id = `${paymentId}:${reminderType}:${dueDateStr}`;
    await db.notificationHistory.put({
      id,
      paymentId,
      reminderType,
      dueDate: dueDateStr,
      deliveredAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
  }

  /**
   * Optionally cleanup old history that is no longer needed to save space.
   */
  static async cleanupOldHistory(): Promise<void> {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    await db.notificationHistory
      .where("deliveredAt")
      .below(thirtyDaysAgo)
      .delete();
  }
}
