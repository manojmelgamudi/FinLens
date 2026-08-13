import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

export interface NotificationSettings {
  enableNotifications: boolean;
  pushNotifications: boolean;
  inAppNotifications: boolean;
  paymentReminders: boolean;
  reminderTiming: number; // days before
  repaymentReminders: boolean;
  budgetAlerts: boolean;
  importNotifications: boolean;
  cloudSync: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // e.g. "22:00"
  quietHoursEnd: string; // e.g. "07:00"
}

const defaultSettings: NotificationSettings = {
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

interface NotificationSettingsStoreType {
  settings: NotificationSettings;
  updateSettings: (newSettings: Partial<NotificationSettings>) => void;
  isQuietHours: () => boolean;
}

const NotificationSettingsContext = createContext<NotificationSettingsStoreType | undefined>(undefined);

export function getNotificationSettings(): NotificationSettings {
  const saved = localStorage.getItem("finlens_notification_settings");
  if (saved) {
    try {
      return { ...defaultSettings, ...JSON.parse(saved) };
    } catch (e) {
      return defaultSettings;
    }
  }
  return defaultSettings;
}

export function isQuietHoursActive(): boolean {
  const settings = getNotificationSettings();
  if (!settings.quietHoursEnabled) return false;
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  
  const [startH, startM] = settings.quietHoursStart.split(":").map(Number);
  const start = startH * 60 + startM;
  
  const [endH, endM] = settings.quietHoursEnd.split(":").map(Number);
  const end = endH * 60 + endM;

  if (start < end) {
    return current >= start && current <= end;
  } else {
    return current >= start || current <= end;
  }
}

export function NotificationSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<NotificationSettings>(getNotificationSettings);

  useEffect(() => {
    localStorage.setItem("finlens_notification_settings", JSON.stringify(settings));
    // Emit event so other parts of the app (like NotificationGenerator) can react if needed
    window.dispatchEvent(new CustomEvent("notification_settings_updated", { detail: settings }));
  }, [settings]);

  const updateSettings = (newSettings: Partial<NotificationSettings>) => {
    setSettings((prev) => ({ ...prev, ...newSettings }));
  };

  const isQuietHours = () => {
    if (!settings.quietHoursEnabled) return false;
    const now = new Date();
    const current = now.getHours() * 60 + now.getMinutes();
    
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

  return (
    <NotificationSettingsContext.Provider value={{ settings, updateSettings, isQuietHours }}>
      {children}
    </NotificationSettingsContext.Provider>
  );
}

export function useNotificationSettings() {
  const context = useContext(NotificationSettingsContext);
  if (!context) {
    throw new Error("useNotificationSettings must be used within a NotificationSettingsProvider");
  }
  return context;
}
