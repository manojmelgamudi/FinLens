import { formatCurrency } from "@/src/features/core/utils/utils";
import { UpcomingItem } from "../reminderEngine/UpcomingPaymentService";

export interface NotificationPayload {
  title: string;
  body: string;
  threadIdentifier: string;
}

export class NotificationFormatter {
  /**
   * Generates a canonical notification payload for FinLens upcoming payments.
   * Ensures consistent wording, hierarchy, and identifier across all delivery mechanisms.
   */
  static formatUpcomingPayment(
    item: UpcomingItem,
    reminderType: string,
    daysDiff: number
  ): NotificationPayload {
    const amountStr = formatCurrency(item.amount);
    const transactionName = item.title;

    let dueTiming = "";
    if (daysDiff === 0) {
      dueTiming = "Due today";
    } else if (daysDiff === 1) {
      dueTiming = "Due tomorrow";
    } else if (daysDiff > 1) {
      dueTiming = `Due in ${daysDiff} days`;
    } else if (daysDiff < 0) {
      dueTiming = `Due ${Math.abs(daysDiff)} days ago`; // Fallback, shouldn't normally happen
    }

    // Special case for hourly reminder if supported
    if (reminderType === "1h" && item.hasExactTime && item.dueDate) {
      const hourStr = item.dueDate.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      dueTiming = `Due at ${hourStr}`;
    }

    // FinLens canonically uses:
    // Title: Upcoming Payment
    // Body: <Transaction Name> <Amount> \n Due <timing>
    return {
      title: "Upcoming Payment",
      body: `${transactionName} - ${amountStr} is ${dueTiming}.`,
      threadIdentifier: "finlens-upcoming-payments",
    };
  }
}
