import { EventBus } from "@/src/features/core/services/EventBus";
import { NotificationService } from "@/src/features/notifications/services/NotificationService";
import { db } from "@/src/features/core/db/db";
import { Transaction, RecurringItem, SavingsGoal } from "@/src/features/core/types/types";

export class ReminderEngine {
  static async init() {
    EventBus.subscribe("bill_created", async (bill) => this.scheduleForRecurring(bill));
    EventBus.subscribe("bill_edited", async (bill) => this.scheduleForRecurring(bill));
    EventBus.subscribe("bill_deleted", async (bill) => this.clearReminders(bill.id));
    
    EventBus.subscribe("expense_added", async (tx) => this.scheduleForTransaction(tx));
    EventBus.subscribe("expense_edited", async (tx) => this.scheduleForTransaction(tx));
    EventBus.subscribe("expense_deleted", async (tx) => this.clearReminders(tx.id));

    EventBus.subscribe("loan_given", async (tx) => this.scheduleForTransaction(tx));
    EventBus.subscribe("loan_borrowed", async (tx) => this.scheduleForTransaction(tx));
    EventBus.subscribe("repayment_logged", async (tx) => this.scheduleForTransaction(tx));
    
    EventBus.subscribe("savings_goal_updated", async (goal) => this.scheduleForSavingsGoal(goal));
    EventBus.subscribe("savings_goal_deleted", async (goal) => this.clearReminders(goal.id));
    
    EventBus.subscribe("cloud_sync_completed", async () => this.bootstrap());
  }

  static async bootstrap() {
    try {
      const items = await db.recurringItems.toArray();
      await Promise.all(items.map(i => this.scheduleForRecurring(i).catch(console.error)));
      const allTxs = await db.transactions.toArray();
      const txs = allTxs.filter(t => !!t.dueDate);
      await Promise.all(txs.map(t => this.scheduleForTransaction(t).catch(console.error)));
      const goals = await db.savingsGoals.toArray();
      await Promise.all(goals.map(g => this.scheduleForSavingsGoal(g).catch(console.error)));
    } catch (e) {
      console.error("Failed to bootstrap reminders:", e);
    }
  }

  static async clearReminders(entityId: string) {
    if (!entityId) return;
    await NotificationService.deleteByEntityId(entityId);
  }

  private static calculateReminderDate(dueDateStr: string, daysBefore: number): number {
    const dueTime = new Date(dueDateStr).getTime();
    return dueTime - daysBefore * 24 * 60 * 60 * 1000;
  }

  static async scheduleForRecurring(item: RecurringItem) {
    if (!item.id || !item.remindersEnabled || item.status !== "active" || item.isDeleted || !item.nextDueDate) {
      await this.clearReminders(item.id!);
      return;
    }

    const existing = await NotificationService.getByEntityId(item.id!);
    const schedules = [
      { daysBefore: 0, label: "Same Day" },
      { daysBefore: 1, label: "1 Day Before" },
      { daysBefore: 3, label: "3 Days Before" },
      { daysBefore: 7, label: "7 Days Before" }
    ];

    for (const schedule of schedules) {
      const notifyTime = this.calculateReminderDate(item.nextDueDate, schedule.daysBefore);
      const dueStr = new Date(item.nextDueDate).toLocaleDateString();
      const notifId = `rem_${item.id}_${schedule.daysBefore}`;
      const ext = existing.find(n => n.id === notifId);

      // If it exists, update it if the time changed or the text changed
      // Instead of manual update, we can just call createNotification with the same ID, it will overwrite it
      // But we should preserve read/dismissed status if it's already generated for this exact date
      
      // Wait, if it exists and the dueDate changed, its notifyTime changed, so it should be re-shown if it was read?
      // Yes, if due date changes, it's a new reminder functionally.
      // But if due date is the same, we shouldn't overwrite the read status.
      // Actually, if we just call createNotification, it resets read status to false.
      if (ext && ext.createdAt === notifyTime) {
        // Date hasn't changed. No need to overwrite to avoid resetting read status.
        continue;
      }

      await NotificationService.createNotification({
        id: notifId,
        title: `Reminder: ${item.name}`,
        description: schedule.daysBefore === 0 ? `Due today (${dueStr})` : `Due in ${schedule.daysBefore} days (${dueStr})`,
        type: item.type === "subscription" ? "bill" : "transaction",
        priority: schedule.daysBefore <= 1 ? "critical" : "important",
        relatedRoute: "/recurring",
        relatedEntityId: item.id,
        createdAt: notifyTime,
      });
    }
  }

  static async scheduleForTransaction(tx: Transaction) {
    if (!tx.id || tx.isDeleted || !tx.dueDate || tx.isPending) {
      await this.clearReminders(tx.id!);
      return;
    }
    
    const existing = await NotificationService.getByEntityId(tx.id!);
    const schedules = [
      { daysBefore: 0, label: "Same Day" },
      { daysBefore: 1, label: "1 Day Before" },
      { daysBefore: 3, label: "3 Days Before" },
      { daysBefore: 7, label: "7 Days Before" }
    ];

    for (const schedule of schedules) {
      const notifyTime = this.calculateReminderDate(tx.dueDate, schedule.daysBefore);
      const dueStr = new Date(tx.dueDate).toLocaleDateString();
      const notifId = `rem_${tx.id}_${schedule.daysBefore}`;
      const ext = existing.find(n => n.id === notifId);

      if (ext && ext.createdAt === notifyTime) continue;

      let type: any = "transaction";
      if (tx.type === "loan_given" || tx.type === "loan_received") type = "people";

      await NotificationService.createNotification({
        id: notifId,
        title: `Reminder: ${tx.title || tx.category || "Transaction"}`,
        description: schedule.daysBefore === 0 ? `Due today (${dueStr})` : `Due in ${schedule.daysBefore} days (${dueStr})`,
        type,
        priority: schedule.daysBefore <= 1 ? "critical" : "important",
        relatedRoute: "/transactions",
        relatedEntityId: tx.id,
        createdAt: notifyTime,
      });
    }
  }

  static async scheduleForSavingsGoal(goal: SavingsGoal) {
    if (!goal.id || !goal.targetDate || goal.status !== "active") {
      await this.clearReminders(goal.id!);
      return;
    }

    const existing = await NotificationService.getByEntityId(goal.id!);
    const schedules = [
      { daysBefore: 0, label: "Same Day" },
      { daysBefore: 1, label: "1 Day Before" },
      { daysBefore: 3, label: "3 Days Before" },
      { daysBefore: 7, label: "7 Days Before" }
    ];

    for (const schedule of schedules) {
      const notifyTime = this.calculateReminderDate(goal.targetDate, schedule.daysBefore);
      const dueStr = new Date(goal.targetDate).toLocaleDateString();
      const notifId = `rem_${goal.id}_${schedule.daysBefore}`;
      const ext = existing.find(n => n.id === notifId);

      if (ext && ext.createdAt === notifyTime) continue;

      await NotificationService.createNotification({
        id: notifId,
        title: `Savings Goal: ${goal.name}`,
        description: schedule.daysBefore === 0 ? `Target date is today!` : `Target date is in ${schedule.daysBefore} days (${dueStr})`,
        type: "saving",
        priority: schedule.daysBefore === 0 ? "success" : "information",
        relatedRoute: "/savings-goals",
        relatedEntityId: goal.id,
        createdAt: notifyTime,
      });
    }
  }
}
