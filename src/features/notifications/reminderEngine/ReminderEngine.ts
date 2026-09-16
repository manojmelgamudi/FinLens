import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { UpcomingItem } from "./UpcomingPaymentService";
import { NotificationStorage } from "./NotificationStorage";
import { WebNotificationProvider } from "./WebNotificationProvider";

export interface ReminderCandidate {
  reminderId: string;
  paymentId: string;
  sourceType: string;
  reminderType: "three-days" | "tomorrow" | "today";
  title: string;
  body: string;
  dueDate: Date;
  dueDateStr: string;
}

export class ReminderEngine {
  /**
   * Evaluates the upcoming items and determines exactly what reminder category they fall into.
   * Filters out already delivered notifications and dispatches remaining candidates.
   */
  static async processAndDispatch(upcomingItems: UpcomingItem[]): Promise<void> {
    if (!WebNotificationProvider.isSupported()) return;
    if (Notification.permission !== "granted") return;

    const candidates = this.generateCandidates(upcomingItems);
    
    for (const candidate of candidates) {
      const delivered = await NotificationStorage.hasBeenDelivered(
        candidate.paymentId,
        candidate.reminderType,
        candidate.dueDateStr
      );

      if (!delivered) {
        const success = await WebNotificationProvider.showNotification(
          candidate.title,
          candidate.body,
          candidate.paymentId,
          candidate.reminderType
        );

        if (success) {
          await NotificationStorage.saveDelivered(
            candidate.paymentId,
            candidate.reminderType,
            candidate.dueDateStr
          );
        }
      }
    }

    // Cleanup occasionally
    if (Math.random() < 0.1) {
      await NotificationStorage.cleanupOldHistory();
    }
  }

  static generateCandidates(upcomingItems: UpcomingItem[]): ReminderCandidate[] {
    const candidates: ReminderCandidate[] = [];
    const todayYMD = DateUtils.todayCalendarDate();
    const currencySym = getCurrencyConfig().symbol;

    for (const item of upcomingItems) {
      if (item.isArchived) continue;
      // Skip if overdue (already missed it)
      if (item.isOverdue && item.daysRemaining < 0) continue;

      const d = item.dueDate;
      const dueDateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const daysDiff = this.calculateCalendarDaysDiff(todayYMD, dueDateStr);
      
      let reminderType: "three-days" | "tomorrow" | "today" | null = null;
      let titleLabel = item.title;
      let typeLabel = item.type ? item.type.replace(/_/g, " ") : "Payment";
      const amountStr = `${currencySym}${item.amount.toLocaleString()}`;

      if (daysDiff === 3) {
        reminderType = "three-days";
      } else if (daysDiff === 1) {
        reminderType = "tomorrow";
      } else if (daysDiff === 0) {
        reminderType = "today";
      }

      if (reminderType) {
        let title = "";
        let body = "";

        if (reminderType === "three-days") {
          title = "Upcoming Payment";
          body = `${amountStr} is due in 3 days for ${titleLabel}`;
        } else if (reminderType === "tomorrow") {
          title = "Payment Due Tomorrow";
          body = `${amountStr} is due tomorrow for ${titleLabel}`;
        } else if (reminderType === "today") {
          title = "Payment Due Today";
          body = `${amountStr} is due today for ${titleLabel}`;
        }

        candidates.push({
          reminderId: `${item.id}:${reminderType}:${dueDateStr}`,
          paymentId: item.id,
          sourceType: item.entityType,
          reminderType,
          title,
          body,
          dueDate: item.dueDate,
          dueDateStr,
        });
      }
    }

    return candidates;
  }

  /**
   * Calculate absolute calendar day differences ignoring time components.
   */
  private static calculateCalendarDaysDiff(todayStr: string, futureStr: string): number {
    const [tY, tM, tD] = todayStr.split("-").map(Number);
    const [fY, fM, fD] = futureStr.split("-").map(Number);

    // Create UTC dates at midnight to avoid any daylight saving shifts
    const todayUtc = Date.UTC(tY, tM - 1, tD);
    const futureUtc = Date.UTC(fY, fM - 1, fD);

    const msPerDay = 1000 * 60 * 60 * 24;
    return Math.round((futureUtc - todayUtc) / msPerDay);
  }
}
