import { db } from "@/src/features/core/db/db";
import { EventBus } from "@/src/features/core/services/EventBus";

export class NotificationScheduler {
  static async evaluateAll() {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];

    // Check loans for overdue
    const loans = await db.transactions
      .filter((t) => (t.type === "loan_given" || t.type === "loan_received") && !t.isDeleted && !!t.dueDate)
      .toArray();

    for (const loan of loans) {
      if (loan.dueDate) {
        const dueStr = loan.dueDate.split("T")[0];
        const daysDiff = Math.floor(
          (new Date(dueStr).getTime() - new Date(todayStr).getTime()) / (1000 * 3600 * 24)
        );
        if (daysDiff < 0) {
          // It's overdue!
          EventBus.emit("repayment_overdue", loan);
        }
      }
    }

    // Check subscriptions for renewal
    const recurringItems = await db.recurringItems
      .filter((r) => r.type === "subscription" && !r.isDeleted && r.status === "active")
      .toArray();

    for (const sub of recurringItems) {
      if (sub.nextDueDate) {
        const dueStr = sub.nextDueDate.split("T")[0];
        const daysDiff = Math.floor(
          (new Date(dueStr).getTime() - new Date(todayStr).getTime()) / (1000 * 3600 * 24)
        );
        if (daysDiff >= 0 && daysDiff <= 7) {
          // Renewing in 7 days or less
          EventBus.emit("subscription_renewal", sub);
        }
      }
    }

    // Check fixed income for maturity
    const investments = await db.investments
      .filter((i) => i.status === "active" && !!i.typeSpecificData?.maturityDate)
      .toArray();

    for (const inv of investments) {
      if (inv.typeSpecificData?.maturityDate) {
        const dueStr = inv.typeSpecificData.maturityDate;
        const daysDiff = Math.floor(
          (new Date(dueStr).getTime() - new Date(todayStr).getTime()) / (1000 * 3600 * 24)
        );
        if (daysDiff === 0) {
          EventBus.emit("investment_matured", inv);
        } else if (daysDiff > 0 && daysDiff <= 7) {
          EventBus.emit("investment_maturing", inv);
        }
      }
    }
  }
}
