import { useMemo, useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import {
  getArchivedNotificationIds,
  archiveNotificationId,
  unarchiveNotificationId,
  isNotificationArchived,
} from "../utils/archiveUtils";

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
};

export function useDynamicNotifications() {
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.toArray()) || [];
  const recurringOccurrences = useLiveQuery(() => db.recurringOccurrences.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const displayContext = useTransactionDisplayContext();

  const [archivedIds, setArchivedIds] = useState<string[]>(() => getArchivedNotificationIds());

  useEffect(() => {
    const handleSync = () => {
      setArchivedIds(getArchivedNotificationIds());
    };
    window.addEventListener("archived-notifications-changed", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("archived-notifications-changed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const allGeneratedItems = useMemo(() => {
    const items: UpcomingItem[] = [];
    const seenOccurrenceIds = new Set<string>();
    
    const todayYMD = DateUtils.todayCalendarDate();
    const [tY, tM, tD] = todayYMD.split('-').map(Number);
    const todayNoon = new Date(tY, tM - 1, tD, 12, 0, 0);

    recurringOccurrences.forEach((o) => {
      if (o.status === "paid" || o.status === "skipped" || o.isDeleted) return;
      if (seenOccurrenceIds.has(o.identity)) return;
      seenOccurrenceIds.add(o.identity);
      const item = recurringItems.find(r => r.id === o.recurringId);
      if (!item) return;

      const dueYMD = DateUtils.getCalendarDate(o.occurrenceDate);
      const [dY, dM, dD] = dueYMD.split('-').map(Number);
      const dueNoon = new Date(dY, dM - 1, dD, 12, 0, 0);
      
      const daysRemaining = Math.round((dueNoon.getTime() - todayNoon.getTime()) / (1000 * 60 * 60 * 24));
      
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
      const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(t, displayContext);
      let computedTitle = primaryLabel;
      let computedSecondary = secondaryLabel;

      let computedType = t.type;

      if (t.isPending && t.dueDate) {
        const ymd = DateUtils.getCalendarDate(t.dueDate);
        const [yy, mm, dd] = ymd.split('-').map(Number);
        computedDueNoon = new Date(yy, mm - 1, dd, 12, 0, 0);
      } 
      else if ((t.type === "loan_given" || t.type === "loan_received") && t.repaymentPlan) {
        let personName = "Someone";
        if (t.personId) {
          const p = people.find(p => p.id === t.personId);
          if (p) personName = p.name;
        }

        const payments = transactions
          .filter(tx => tx.loanId === t.id && !tx.isDeleted && (tx.type === "loan_payment" || tx.type === "refund"))
          .reduce((acc, tx) => acc + tx.amount, 0);

        if (payments >= t.amount - 0.01) return;

        if (t.repaymentPlan.type === "one-time" && t.repaymentPlan.dueDate) {
          const ymd = DateUtils.getCalendarDate(t.repaymentPlan.dueDate);
          const [yy, mm, dd] = ymd.split('-').map(Number);
          computedDueNoon = new Date(yy, mm - 1, dd, 12, 0, 0);
          
          computedAmount = t.amount - payments;
          computedTitle = t.type === "loan_given" ? `Receive Repayment from ${personName}` : `Make Repayment to ${personName}`;
          computedType = t.type === "loan_given" ? "income" : "expense";
          if (t.note) computedSecondary = t.note;
          else computedSecondary = t.category;
        } else if ((t.repaymentPlan.type === "installments" || t.repaymentPlan.type === "standard-emi") && t.repaymentPlan.emiAmount) {
          const emiAmount = t.repaymentPlan.emiAmount;
          const emisPaid = Math.floor(payments / emiAmount);
          
          if (t.repaymentPlan.tenureMonths && emisPaid >= t.repaymentPlan.tenureMonths) return;
          
          const ymd = DateUtils.getCalendarDate(t.date);
          const [yy, mm, dd] = ymd.split('-').map(Number);
          const nextEmiDate = new Date(yy, mm - 1 + emisPaid + 1, dd, 12, 0, 0);
          
          computedDueNoon = nextEmiDate;
          computedAmount = emiAmount;
          computedTitle = t.type === "loan_given" ? `Receive EMI from ${personName}` : `Pay EMI to ${personName}`;
          computedType = t.type === "loan_given" ? "income" : "expense";
          if (t.note) computedSecondary = t.note;
          else computedSecondary = t.category;
        }
      }

      if (computedDueNoon) {
        const daysRemaining = Math.round((computedDueNoon.getTime() - todayNoon.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysRemaining <= 30) {
          const route = `/edit/${t.id}`;

          const itemId = `tx_${t.id}`;
          items.push({
            id: itemId,
            entityType: "transaction",
            title: computedTitle,
            secondaryTitle: computedSecondary,
            category: t.category,
            dueDate: computedDueNoon,
            amount: computedAmount,
            type: computedType,
            isOverdue: daysRemaining < 0,
            daysRemaining,
            route,
            isArchived: archivedIds.includes(itemId),
          });
        }
      }
    });

    return items.sort((a, b) => {
      if (a.isOverdue && !b.isOverdue) return -1;
      if (!a.isOverdue && b.isOverdue) return 1;
      return a.daysRemaining - b.daysRemaining;
    });
  }, [transactions, recurringItems, recurringOccurrences, people, displayContext, archivedIds]);

  const upcomingItems = useMemo(() => {
    return allGeneratedItems.filter(item => !item.isArchived);
  }, [allGeneratedItems]);

  const archivedItems = useMemo(() => {
    return allGeneratedItems.filter(item => item.isArchived);
  }, [allGeneratedItems]);

  const groups = useMemo(() => {
    const overdue: UpcomingItem[] = [];
    const today: UpcomingItem[] = [];
    const upcoming: UpcomingItem[] = [];
    const upcomingLater: UpcomingItem[] = [];

    upcomingItems.forEach(item => {
      if (item.isOverdue || item.daysRemaining < 0) overdue.push(item);
      else if (item.daysRemaining === 0) today.push(item);
      else if (item.daysRemaining > 0 && item.daysRemaining <= 7) upcoming.push(item);
      else if (item.daysRemaining > 7 && item.daysRemaining <= 30) upcomingLater.push(item);
    });

    const result = [];
    if (overdue.length > 0) result.push({ label: "Overdue", items: overdue, color: "text-red-500 bg-red-500/10", dotColor: "bg-red-500" });
    if (today.length > 0) result.push({ label: "Due Today", items: today, color: "text-amber-500 bg-amber-500/10", dotColor: "bg-amber-500" });
    if (upcoming.length > 0) result.push({ label: "Upcoming (Next 7 Days)", items: upcoming, color: "text-blue-500 bg-blue-500/10", dotColor: "bg-blue-500" });
    if (upcomingLater.length > 0) result.push({ label: "Upcoming Later (Next 30 Days)", items: upcomingLater, color: "text-slate-400 bg-slate-500/10", dotColor: "bg-slate-400" });
    
    return result;
  }, [upcomingItems]);

  const unreadCount = upcomingItems.length;

  return {
    upcomingItems,
    archivedItems,
    allGeneratedItems,
    groups,
    unreadCount,
    markAsRead: () => {},
    markAsUnread: () => {},
    markAllAsRead: () => {},
    deleteNotification: () => {},
    clearAllNotifications: () => {},
    archiveNotification: archiveNotificationId,
    unarchiveNotification: unarchiveNotificationId,
    isArchived: isNotificationArchived,
    hasAny: unreadCount > 0
  };
}
