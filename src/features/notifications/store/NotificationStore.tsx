import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { AppNotification } from "../models/types";
import { auth, firestore } from "@/src/features/core/db/firebase";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { NotificationService } from "../services/NotificationService";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { ReminderEngine } from "../../reminders/services/ReminderEngine";

interface NotificationStoreType {
  notifications: AppNotification[];
  unreadCount: number;
  isCenterOpen: boolean;
  setIsCenterOpen: (open: boolean) => void;
  filterCategory?: string;
  setFilterCategory: (cat?: string) => void;
  markAsRead: (id: string) => Promise<void>;
  markAsUnread: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearAllNotifications: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  archiveNotification: (id: string) => Promise<void>;
  dismissNotification: (id: string) => Promise<void>;
  pendingNavigation: string | null;
  setPendingNavigation: (nav: string | null) => void;
  clearPendingNavigation: () => void;
}

const NotificationContext = createContext<NotificationStoreType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [allNotifications, setAllNotifications] = useState<AppNotification[]>([]);
  const [isCenterOpen, setIsCenterOpen] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string | undefined>();
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!user) {
      setAllNotifications([]);
      return;
    }

    ReminderEngine.bootstrap().catch(console.error);

    const q = query(collection(firestore, `users/${user.uid}/notifications`), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs: AppNotification[] = [];
      snapshot.forEach((doc) => {
        notifs.push({ id: doc.id, ...doc.data() } as AppNotification);
      });
      setAllNotifications(notifs);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    // Re-evaluate visibility of future notifications every minute
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  const getSettings = () => {
    const saved = localStorage.getItem("finlens_notification_settings");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  };

  const settings = getSettings() || {
    enableNotifications: true,
    pushNotifications: false,
    inAppNotifications: true,
    paymentReminders: true,
    reminderTiming: 3,
    repaymentReminders: true,
    budgetAlerts: true,
    importNotifications: true,
    cloudSync: true,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "07:00",
  };

  const isQuietHours = () => {
    if (!settings.quietHoursEnabled) return false;
    const nowTime = new Date();
    const current = nowTime.getHours() * 60 + nowTime.getMinutes();
    
    const [startH, startM] = settings.quietHoursStart.split(":").map(Number);
    const start = startH * 60 + startM;
    
    const [endH, endM] = settings.quietHoursEnd.split(":").map(Number);
    const end = endH * 60 + endM;

    if (start < end) {
      return current >= start && current <= end;
    } else {
      return current >= start || current <= end;
    }
  };

  const notifications = allNotifications.filter((n) => {
    if (n.createdAt > now) return false;
    if (!settings.enableNotifications) return false;
    
    if (n.type === "bill" && !settings.paymentReminders) return false;
    if (n.id.startsWith("rem_")) {
      const parts = n.id.split("_");
      const daysBeforeStr = parts[parts.length - 1];
      const daysBefore = parseInt(daysBeforeStr, 10);
      if (!isNaN(daysBefore) && daysBefore > settings.reminderTiming && daysBefore !== 0) {
        return false;
      }
    }

    if (n.type === "people" && !settings.repaymentReminders) return false;
    if (n.type === "budget" && !settings.budgetAlerts) return false;
    if (n.type === "ai" && !settings.importNotifications) return false;
    if (n.type === "sync" && !settings.cloudSync) return false;

    return true;
  });

  const unreadCount = isQuietHours() ? 0 : notifications.filter((n) => !n.read).length;

  const markAsRead = async (id: string) => {
    setAllNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    await NotificationService.markAsRead(id);
  };

  const markAsUnread = async (id: string) => {
    setAllNotifications(prev => prev.map(n => n.id === id ? { ...n, read: false } : n));
    await NotificationService.markAsUnread(id);
  };

  const markAllAsRead = async () => {
    setAllNotifications(prev => prev.map(n => ({ ...n, read: true })));
    await NotificationService.markAllAsRead(allNotifications);
  };

  const clearAllNotifications = async () => {
    const toClear = [...allNotifications];
    setAllNotifications([]);
    await NotificationService.clearAll(toClear);
  };

  const deleteNotification = async (id: string) => {
    setAllNotifications(prev => prev.filter(n => n.id !== id));
    await NotificationService.delete(id);
  };

  const archiveNotification = async (id: string) => {
    setAllNotifications(prev => prev.map(n => n.id === id ? { ...n, archived: true } : n));
    await NotificationService.archive(id);
  };

  const dismissNotification = async (id: string) => {
    setAllNotifications(prev => prev.map(n => n.id === id ? { ...n, dismissed: true } : n));
    await NotificationService.dismiss(id);
  };

  const clearPendingNavigation = () => setPendingNavigation(null);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        isCenterOpen,
        setIsCenterOpen,
        filterCategory,
        setFilterCategory,
        markAsRead,
        markAsUnread,
        markAllAsRead,
        clearAllNotifications,
        deleteNotification,
        archiveNotification,
        dismissNotification,
        pendingNavigation,
        setPendingNavigation,
        clearPendingNavigation,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotificationStore() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error("useNotificationStore must be used within a NotificationProvider");
  }
  return context;
}
