import { db } from "@/src/features/core/db/db";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { resolveTransactionDisplay, TransactionDisplayContext } from "@/src/features/timeline/utils/transactionDisplay";
import { getArchivedNotificationIds } from "../utils/archiveUtils";

export type UpcomingItem = {
  id: string;
  occurrenceId?: string;
  entityType: "recurring" | "transaction";
  title: string;
  secondaryTitle?: string;
  category: string;
  dueDate: Date;
  amount: number;
  type: string;
  isOverdue: boolean;
  daysRemaining: number;
  route: string;
  isArchived?: boolean;
  hasExactTime?: boolean;
};

export class UpcomingPaymentService {
  /**
   * Generates a definitive list of UpcomingItems directly from Dexie.
   * This logic maps perfectly to the UI in useDynamicNotifications.ts,
   * but operates completely offline without React dependencies.
   */
  static async generateUpcomingItems(): Promise<UpcomingItem[]> {
    const [
      transactions,
      recurringItems,
      recurringOccurrences,
      people,
      groups,
      investments,
      loans,
      accounts
    ] = await Promise.all([
      db.transactions.toArray(),
      db.recurringItems.toArray(),
      db.recurringOccurrences.toArray(),
      db.people.toArray(),
      db.groups.toArray(),
      db.investments.toArray(),
      db.loans.toArray(),
      db.accounts.toArray()
    ]);

    const displayContext: TransactionDisplayContext = {
      people,
      groups,
      recurringItems,
      investments,
      loans,
      accounts,
      transactions,
    };

    const archivedIds = getArchivedNotificationIds();
    const items: UpcomingItem[] = [];
    const seenOccurrenceIds = new Set<string>();

    const todayYMD = DateUtils.todayCalendarDate();
    const [tY, tM, tD] = todayYMD.split("-").map(Number);
    const todayNoon = new Date(tY, tM - 1, tD, 12, 0, 0);

    recurringOccurrences.forEach((o) => {
      if (o.status === "paid" || o.status === "skipped" || o.isDeleted) return;
      if (seenOccurrenceIds.has(o.identity)) return;
      seenOccurrenceIds.add(o.identity);
      
      const item = recurringItems.find((r) => r.id === o.recurringId);
      if (!item) return;

      const dueYMD = DateUtils.getCalendarDate(o.occurrenceDate);
      const [dY, dM, dD] = dueYMD.split("-").map(Number);
      const dueNoon = new Date(dY, dM - 1, dD, 12, 0, 0);

      const daysRemaining = Math.round(
        (dueNoon.getTime() - todayNoon.getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysRemaining <= 30) {
        const itemId = `occ_${o.id}`;
        items.push({
          id: itemId,
          occurrenceId: o.id,
          entityType: "recurring",
          title: item.name,
          secondaryTitle: item.category,
          category: item.category,
          dueDate: dueNoon,
          amount: o.amount,
          type: item.type === "recurring_income" ? "income" : "expense",
          isOverdue: o.status === "overdue" || daysRemaining < 0,
          daysRemaining,
          route: `/recurring`,
          isArchived: archivedIds.includes(itemId),
        });
      }
    });

    transactions.forEach((t) => {
      if (t.isDeleted) return;

      let computedDueNoon: Date | null = null;
      let computedAmount = t.amount;
      const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(
        t,
        displayContext
      );
      let computedTitle = primaryLabel;
      let computedSecondary = secondaryLabel;

      let computedType = t.type;
      let hasExactTime = false;
      let exactDueDate: Date | null = null;

      if (t.isPending && t.dueDate) {
        const ymd = DateUtils.getCalendarDate(t.dueDate);
        const [yy, mm, dd] = ymd.split("-").map(Number);
        computedDueNoon = new Date(yy, mm - 1, dd, 12, 0, 0);
        
        // Check if original due date string contains a time (e.g. "T15:30:00")
        if (t.dueDate.includes("T") && !t.dueDate.endsWith("T00:00:00.000Z") && !t.dueDate.endsWith("T12:00:00.000Z")) {
          exactDueDate = new Date(t.dueDate);
          hasExactTime = true;
        }
      } else if (
        (t.type === "loan_given" || t.type === "loan_received") &&
        t.repaymentPlan
      ) {
        let personName = "Someone";
        if (t.personId) {
          const p = people.find((p) => p.id === t.personId);
          if (p) personName = p.name;
        }

        const payments = transactions
          .filter(
            (tx) =>
              tx.loanId === t.id &&
              !tx.isDeleted &&
              (tx.type === "loan_payment" || tx.type === "refund")
          )
          .reduce((acc, tx) => acc + tx.amount, 0);

        if (payments >= t.amount - 0.01) return;

        if (t.repaymentPlan.type === "one-time" && t.repaymentPlan.dueDate) {
          const ymd = DateUtils.getCalendarDate(t.repaymentPlan.dueDate);
          const [yy, mm, dd] = ymd.split("-").map(Number);
          computedDueNoon = new Date(yy, mm - 1, dd, 12, 0, 0);
          
          if (t.repaymentPlan.dueDate.includes("T") && !t.repaymentPlan.dueDate.endsWith("T00:00:00.000Z") && !t.repaymentPlan.dueDate.endsWith("T12:00:00.000Z")) {
            exactDueDate = new Date(t.repaymentPlan.dueDate);
            hasExactTime = true;
          }

          computedAmount = t.amount - payments;
          computedTitle =
            t.type === "loan_given"
              ? `Receive Repayment from ${personName}`
              : `Make Repayment to ${personName}`;
          computedType = t.type === "loan_given" ? "income" : "expense";
          if (t.note) computedSecondary = t.note;
          else computedSecondary = t.category;
        } else if (
          (t.repaymentPlan.type === "installments" ||
            t.repaymentPlan.type === "standard-emi") &&
          t.repaymentPlan.emiAmount
        ) {
          const emiAmount = t.repaymentPlan.emiAmount;
          const emisPaid = Math.floor(payments / emiAmount);

          if (
            t.repaymentPlan.tenureMonths &&
            emisPaid >= t.repaymentPlan.tenureMonths
          )
            return;

          const ymd = DateUtils.getCalendarDate(t.date);
          const [yy, mm, dd] = ymd.split("-").map(Number);
          const nextEmiDate = new Date(
            yy,
            mm - 1 + emisPaid + 1,
            dd,
            12,
            0,
            0
          );

          computedDueNoon = nextEmiDate;
          computedAmount = emiAmount;
          computedTitle =
            t.type === "loan_given"
              ? `Receive EMI from ${personName}`
              : `Pay EMI to ${personName}`;
          computedType = t.type === "loan_given" ? "income" : "expense";
          if (t.note) computedSecondary = t.note;
          else computedSecondary = t.category;
        }
      }

      if (computedDueNoon) {
        const daysRemaining = Math.round(
          (computedDueNoon.getTime() - todayNoon.getTime()) /
            (1000 * 60 * 60 * 24)
        );

        if (daysRemaining <= 30) {
          const route = `/edit/${t.id}`;
          const itemId = `tx_${t.id}`;
          
          items.push({
            id: itemId,
            entityType: "transaction",
            title: computedTitle,
            secondaryTitle: computedSecondary,
            category: t.category,
            dueDate: hasExactTime && exactDueDate ? exactDueDate : computedDueNoon,
            amount: computedAmount,
            type: computedType,
            isOverdue: daysRemaining < 0,
            daysRemaining,
            route,
            isArchived: archivedIds.includes(itemId),
            hasExactTime,
          });
        }
      }
    });

    return items.sort((a, b) => {
      if (a.isOverdue && !b.isOverdue) return -1;
      if (!a.isOverdue && b.isOverdue) return 1;
      return a.daysRemaining - b.daysRemaining;
    });
  }
}
