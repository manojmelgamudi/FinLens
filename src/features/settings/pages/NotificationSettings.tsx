import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ChevronLeft,
  Bell,
  Smartphone,
  ReceiptIndianRupee,
  Users,
  PieChart,
  Sparkles,
  Cloud,
  Trash2,
  CheckCircle2,
  Clock,
  Send,
  AlertTriangle,
  Info,
  ShieldCheck,
  Zap,
  Calendar,
  CalendarDays,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useNotificationSettings } from "@/src/features/notifications/store/NotificationSettingsStore";
import { useDynamicNotifications } from "@/src/features/notifications/hooks/useDynamicNotifications";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { WebNotificationProvider } from "@/src/features/notifications/reminderEngine/WebNotificationProvider";
import { PaymentReminderSync } from "@/src/features/notifications/services/PaymentReminderSync";
import { useToast } from "@/src/features/core/context/ToastContext";

export function NotificationSettings() {
  const { settings, updateSettings } = useNotificationSettings();
  const { markAllAsRead, clearAllNotifications } = useDynamicNotifications();
  const { toast } = useToast();

  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const handleToggle = (key: keyof typeof settings) => {
    updateSettings({ [key]: !settings[key] });
  };

  const handleClearAll = async () => {
    await clearAllNotifications();
    toast("All notifications cleared", "success");
    setShowConfirmClear(false);
  };

  const handleMarkAllRead = async () => {
    await markAllAsRead();
    toast("All notifications marked as read", "success");
  };

  return (
    <div className="flex flex-col absolute inset-0 w-full bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
          <div className="px-6 pt-safe-top-32 pb-6 flex items-center">
            <Link
              to="/settings"
              className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
            >
              <ChevronLeft size={24} />
            </Link>
            <h1 className="text-[28px] font-bold text-white tracking-wide">
              Notifications
            </h1>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] bg-background">
        <div className="px-5 py-6 space-y-8">
          <LockScreenPushSection />

          <section>
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Bell size={16} /> General
            </h2>
            <div className="bg-surface rounded-[24px] border border-border shadow-sm divide-y divide-border overflow-hidden">
              <ToggleRow
                label="In-App Notifications"
                checked={settings.inAppNotifications}
                onChange={() => handleToggle("inAppNotifications")}
                disabled={!settings.enableNotifications}
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <ReceiptIndianRupee size={16} /> Bills
            </h2>
            <div className="bg-surface rounded-[24px] border border-border shadow-sm divide-y divide-border overflow-hidden">
              <ToggleRow
                label="Payment Reminders"
                checked={settings.paymentReminders}
                onChange={() => handleToggle("paymentReminders")}
                disabled={!settings.enableNotifications}
              />
              <div
                className={`flex flex-col border-t border-border bg-surface-hover/30 transition-opacity ${
                  !settings.enableNotifications || !settings.paymentReminders
                    ? "opacity-50 pointer-events-none"
                    : ""
                }`}
              >
                <div className="pl-8 pr-5">
                  <ToggleRow
                    label="3 days before"
                    icon={<CalendarDays size={18} className="text-text-secondary" />}
                    checked={settings.paymentReminders3Days}
                    onChange={() => handleToggle("paymentReminders3Days")}
                  />
                  <ToggleRow
                    label="1 day before"
                    icon={<Calendar size={18} className="text-text-secondary" />}
                    checked={settings.paymentReminders1Day}
                    onChange={() => handleToggle("paymentReminders1Day")}
                  />
                  <ToggleRow
                    label="Due today"
                    icon={<Clock size={18} className="text-text-secondary" />}
                    checked={settings.paymentRemindersToday}
                    onChange={() => handleToggle("paymentRemindersToday")}
                  />
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Users size={16} /> People
            </h2>
            <div className="bg-surface rounded-[24px] border border-border shadow-sm overflow-hidden">
              <ToggleRow
                label="Repayment Reminders"
                checked={settings.repaymentReminders}
                onChange={() => handleToggle("repaymentReminders")}
                disabled={!settings.enableNotifications}
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <PieChart size={16} /> Budgets
            </h2>
            <div className="bg-surface rounded-[24px] border border-border shadow-sm overflow-hidden">
              <ToggleRow
                label="Budget Alerts"
                checked={settings.budgetAlerts}
                onChange={() => handleToggle("budgetAlerts")}
                disabled={!settings.enableNotifications}
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Sparkles size={16} /> AI & Cloud
            </h2>
            <div className="bg-surface rounded-[24px] border border-border shadow-sm divide-y divide-border overflow-hidden">
              <ToggleRow
                label="Import Notifications"
                checked={settings.importNotifications}
                onChange={() => handleToggle("importNotifications")}
                disabled={!settings.enableNotifications}
              />
              <ToggleRow
                label="Cloud Sync"
                checked={settings.cloudSync}
                onChange={() => handleToggle("cloudSync")}
                disabled={!settings.enableNotifications}
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Clock size={16} /> Quiet Hours
            </h2>
            <div className="bg-surface rounded-[24px] border border-border shadow-sm divide-y divide-border overflow-hidden">
              <ToggleRow
                label="Enable Quiet Hours"
                checked={settings.quietHoursEnabled}
                onChange={() => handleToggle("quietHoursEnabled")}
                disabled={!settings.enableNotifications}
              />
              {settings.quietHoursEnabled && (
                <div
                  className={`p-5 flex items-center justify-between transition-opacity ${
                    !settings.enableNotifications
                      ? "opacity-50 pointer-events-none"
                      : ""
                  }`}
                >
                  <div className="flex gap-4 items-center">
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] text-text-secondary font-medium">
                        Start
                      </span>
                      <input
                        type="time"
                        value={settings.quietHoursStart}
                        onChange={(e) =>
                          updateSettings({ quietHoursStart: e.target.value })
                        }
                        className="bg-border border border-border text-text-primary rounded-xl px-3 py-2 font-bold focus:border-primary outline-none"
                      />
                    </div>
                    <span className="text-text-secondary mt-5">to</span>
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] text-text-secondary font-medium">
                        End
                      </span>
                      <input
                        type="time"
                        value={settings.quietHoursEnd}
                        onChange={(e) =>
                          updateSettings({ quietHoursEnd: e.target.value })
                        }
                        className="bg-border border border-border text-text-primary rounded-xl px-3 py-2 font-bold focus:border-primary outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>


        </div>
      </main>

      <AnimatePresence>
        {showConfirmClear && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowConfirmClear(false)}
              className="fixed inset-0 bg-black/60 z-[110] backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-surface rounded-[28px] p-6 shadow-2xl z-[120] border border-border"
            >
              <div className="w-12 h-12 bg-red-100 text-red-500 rounded-full flex items-center justify-center mb-4">
                <Trash2 size={24} />
              </div>
              <h3 className="text-[20px] font-bold text-text-primary mb-2">
                Clear All Notifications?
              </h3>
              <p className="text-[15px] text-text-secondary mb-6 leading-relaxed">
                This will permanently delete all your notifications. This action
                cannot be undone.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setShowConfirmClear(false)}
                  className="py-3 px-4 bg-border border border-border text-text-primary rounded-xl font-bold hover:bg-border/80 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleClearAll}
                  className="py-3 px-4 bg-red-600 text-white rounded-xl font-bold shadow-sm active:scale-95 transition-transform"
                >
                  Yes, Clear All
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

import { LocalNotifications } from "@capacitor/local-notifications";
import { Capacitor } from "@capacitor/core";
import { isNativeApp } from "@/src/native/platform";

function LockScreenPushSection() {
  const { settings, updateSettings } = useNotificationSettings();
  const { user } = useAuth();
  const { toast } = useToast();
  const [status, setStatus] = useState<string>("disabled");
  const [isBusy, setIsBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const checkStatus = async () => {
    try {
      if (isNativeApp()) {
        if (Capacitor.getPlatform() === 'ios') {
          const { FinLensNotificationScheduler } = await import('@/src/features/notifications/services/FinLensNotificationSchedulerPlugin');
          const perm = await FinLensNotificationScheduler.getPermissionStatus();
          if (perm.status === "authorized") {
            setStatus(settings.pushNotifications ? "enabled" : "disabled");
          } else if (perm.status === "denied") {
            setStatus("permission-denied");
          } else {
            setStatus("permission-required");
          }
        } else {
          const perm = await LocalNotifications.checkPermissions();
          if (perm.display === "granted") {
            setStatus(settings.pushNotifications ? "enabled" : "disabled");
          } else if (perm.display === "denied") {
            setStatus("permission-denied");
          } else {
            setStatus("permission-required");
          }
        }
        return;
      }

      if (!WebNotificationProvider.isSupported()) {
        setStatus("unsupported");
        return;
      }
      const permission = Notification.permission;
      if (permission === "granted") {
        setStatus(settings.pushNotifications ? "enabled" : "disabled");
      } else if (permission === "denied") {
        setStatus("permission-denied");
      } else {
        setStatus("permission-required");
      }
    } catch (e) {
      console.error("Check Status Error:", e);
      setStatus("disabled");
    }
  };

  useEffect(() => {
    checkStatus();
  }, [settings.pushNotifications]);

  const handleTogglePush = async () => {
    setIsBusy(true);
    try {
      if (settings.pushNotifications) {
        updateSettings({ pushNotifications: false });
        toast("Push notifications disabled", "success");
        await checkStatus();
      } else {
        let granted = false;
        if (isNativeApp()) {
          if (Capacitor.getPlatform() === 'ios') {
            const { FinLensNotificationScheduler } = await import('@/src/features/notifications/services/FinLensNotificationSchedulerPlugin');
            const res = await FinLensNotificationScheduler.requestPermission();
            granted = res.granted;
          } else {
            const res = await LocalNotifications.requestPermissions();
            granted = res.display === "granted";
          }
        } else {
          const res = await WebNotificationProvider.requestPermission();
          granted = res === "granted";
        }

        if (granted) {
          updateSettings({ pushNotifications: true, enableNotifications: true });
          toast("Push notifications enabled!", "success");
          await PaymentReminderSync.syncUpcomingPaymentReminders();
          await checkStatus();
        } else {
          toast("Failed enabling push notifications. Permission denied.", "error");
          await checkStatus();
        }
      }
    } catch (e: any) {
      console.error("Toggle Push Error:", e);
      toast(`Error: ${e.message || "Something went wrong"}`, "error");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSendTestPush = async () => {
    setTesting(true);
    if (isNativeApp()) {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 99999,
            title: "FinLens Test Notification",
            body: "This is a test notification generated completely offline!",
            schedule: { at: new Date(Date.now() + 2000) }, // 2 seconds from now
            smallIcon: "ic_stat_notification",
            iconColor: "#00bcd4",
          }
        ]
      });
      toast("Test notification scheduled! Check your device in 2s.", "success");
    } else {
      const success = await WebNotificationProvider.showNotification(
        "FinLens Test Notification",
        "This is a test notification generated completely offline!",
        "test_123",
        "TEST"
      );
      if (success) {
        toast("Test notification sent! Check your device.", "success");
      } else {
        toast("Failed to send test notification.", "error");
      }
    }
    setTesting(false);
  };

  return (
    <section>
      <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
        <Smartphone size={16} /> Push Notifications
      </h2>

      <div className="bg-surface rounded-[24px] border border-border shadow-sm p-5 space-y-4 overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[17px] font-bold text-text-primary">
                Enable Notifications
              </span>
            </div>
            <span className="text-[13px] text-text-secondary font-medium block mt-0.5">
              Receive payment reminders natively (offline)
            </span>
          </div>

          <button
            onClick={handleTogglePush}
            disabled={isBusy}
            className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${
              settings.pushNotifications
                ? "bg-gradient-to-r from-blue-600 to-emerald-500 border-transparent"
                : "bg-border border border-border"
            } ${isBusy ? "opacity-50" : ""}`}
          >
            <motion.div
              layout
              className={`w-5 h-5 rounded-full shadow-sm ${
                settings.pushNotifications ? "bg-surface" : "bg-border"
              }`}
              animate={{ x: settings.pushNotifications ? 20 : 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
            />
          </button>
        </div>

        {/* Collapsible Additional Info Section */}
        <AnimatePresence>
          {showDetails && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="space-y-4 overflow-hidden pt-2"
            >
              {/* Status Badge */}
              <div className="flex items-center justify-between pt-3 border-t border-border text-[13px]">
                <span className="text-text-secondary font-medium flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-blue-600" /> Web Push Status
                </span>
                {status === "enabled" && settings.pushNotifications && (
                  <span className="px-3 py-1 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 font-bold rounded-full flex items-center gap-1">
                    <CheckCircle2 size={13} /> Enabled & Active
                  </span>
                )}
                {status === "unsupported" && (
                  <span className="px-3 py-1 bg-amber-50 dark:bg-amber-500/15 text-amber-700 font-bold rounded-full flex items-center gap-1">
                    <AlertTriangle size={13} /> Unsupported Browser
                  </span>
                )}
                {status === "permission-denied" && (
                  <span className="px-3 py-1 bg-red-50 dark:bg-red-500/15 text-red-700 font-bold rounded-full flex items-center gap-1">
                    <AlertTriangle size={13} /> Blocked in Browser
                  </span>
                )}
                {status === "permission-required" && !settings.pushNotifications && (
                  <span className="px-3 py-1 bg-blue-50 dark:bg-blue-500/15 text-blue-700 font-bold rounded-full">
                    Ready to Enable
                  </span>
                )}
                {status === "disabled" && (
                  <span className="px-3 py-1 bg-border text-text-secondary font-bold rounded-full">
                    Disabled
                  </span>
                )}
              </div>

              {/* Mode / Sign-in Status Info */}
              <div className="bg-background rounded-2xl p-3.5 border border-border text-[13px] space-y-1">
                <div className="flex items-center gap-2 font-bold text-text-primary">
                  <Zap size={15} className="text-amber-500" />
                  <span>Local-First Offline Mode</span>
                </div>
                <p className="text-text-secondary leading-relaxed pl-5">
                  Notifications work completely offline/local-first without requiring Google sign-in or a backend connection.
                </p>
              </div>

              {/* Test Push Button */}
              {settings.pushNotifications && (
                <button
                  onClick={handleSendTestPush}
                  disabled={testing}
                  className="w-full py-2.5 px-4 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100/80 text-indigo-700 rounded-xl font-bold text-[14px] transition-colors flex items-center justify-center gap-2"
                >
                  <Send size={15} />
                  {testing ? "Sending Test Push..." : "Send Test Notification"}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function ToggleRow({
  label,
  icon,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  icon?: React.ReactNode;
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={`p-5 flex items-center justify-between transition-opacity ${
        disabled ? "opacity-50 pointer-events-none" : ""
      }`}
    >
      <div className="flex items-center gap-2">
        {icon && <span>{icon}</span>}
        <span className="text-[17px] font-bold text-text-primary">{label}</span>
      </div>
      <button
        onClick={onChange}
        className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 ${
          checked
            ? "bg-gradient-to-r from-blue-600 to-cyan-500 border-transparent"
            : "bg-border border border-border"
        }`}
      >
        <motion.div
          layout
          className={`w-5 h-5 rounded-full shadow-sm ${
            checked ? "bg-surface" : "bg-border"
          }`}
          animate={{ x: checked ? 20 : 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      </button>
    </div>
  );
}
