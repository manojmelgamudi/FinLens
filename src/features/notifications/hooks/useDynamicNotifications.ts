import { useMemo, useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { UpcomingPaymentService, UpcomingItem } from "../reminderEngine/UpcomingPaymentService";
import {
  getArchivedNotificationIds,
  archiveNotificationId,
  unarchiveNotificationId,
  isNotificationArchived,
} from "../utils/archiveUtils";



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

  const allGeneratedItems = useLiveQuery(() => UpcomingPaymentService.generateUpcomingItems(), [archivedIds]) || [];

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
