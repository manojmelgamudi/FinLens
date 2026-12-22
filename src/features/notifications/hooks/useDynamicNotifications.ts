import { useMemo, useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { EventBus } from "@/src/features/core/services/EventBus";
import { UpcomingPaymentService, UpcomingItem } from "../reminderEngine/UpcomingPaymentService";
import {
  getArchivedNotificationIds,
  archiveNotificationId,
  unarchiveNotificationId,
  isNotificationArchived,
} from "../utils/archiveUtils";

export function useDynamicNotifications() {
  const [archivedIds, setArchivedIds] = useState<string[]>(() => getArchivedNotificationIds());
  const [lifecycleTick, setLifecycleTick] = useState(0);

  useEffect(() => {
    const handleSync = () => {
      setArchivedIds(getArchivedNotificationIds());
      setLifecycleTick((t) => t + 1);
    };
    EventBus.subscribe("lifecycle:changed", handleSync);
    window.addEventListener("archived-notifications-changed", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      EventBus.unsubscribe("lifecycle:changed", handleSync);
      window.removeEventListener("archived-notifications-changed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  const allGeneratedItems =
    useLiveQuery(() => UpcomingPaymentService.generateUpcomingItems(), [archivedIds, lifecycleTick]) || [];

  const notificationHistory =
    useLiveQuery(
      () =>
        db.notificationRecords
          .filter((n) => !n.isDeleted)
          .toArray()
          .then((list) =>
            list.sort(
              (a, b) =>
                (b.stateChangedAt || b.updatedAt || 0) -
                (a.stateChangedAt || a.updatedAt || 0),
            ),
          ),
      [lifecycleTick],
    ) || [];

  const upcomingItems = useMemo(() => {
    return allGeneratedItems.filter((item) => !item.isArchived && item.daysRemaining <= 7);
  }, [allGeneratedItems]);

  const archivedItems = useMemo(() => {
    return allGeneratedItems.filter((item) => item.isArchived && item.daysRemaining <= 7);
  }, [allGeneratedItems]);

  const groups = useMemo(() => {
    const overdue: UpcomingItem[] = [];
    const today: UpcomingItem[] = [];
    const upcoming: UpcomingItem[] = [];

    upcomingItems.forEach((item) => {
      if (item.isOverdue || item.daysRemaining < 0) overdue.push(item);
      else if (item.daysRemaining === 0) today.push(item);
      else if (item.daysRemaining > 0 && item.daysRemaining <= 7) upcoming.push(item);
    });

    const result = [];
    if (overdue.length > 0) result.push({ label: "Overdue", items: overdue, color: "text-red-500 bg-red-500/10", dotColor: "bg-red-500" });
    if (today.length > 0) result.push({ label: "Due Today", items: today, color: "text-amber-500 bg-amber-500/10", dotColor: "bg-amber-500" });
    if (upcoming.length > 0) result.push({ label: "Upcoming (Next 7 Days)", items: upcoming, color: "text-blue-500 bg-blue-500/10", dotColor: "bg-blue-500" });

    return result;
  }, [upcomingItems]);

  const unreadCount = upcomingItems.length;

  return {
    upcomingItems,
    archivedItems,
    allGeneratedItems,
    notificationHistory,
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
    hasAny: unreadCount > 0,
  };
}
