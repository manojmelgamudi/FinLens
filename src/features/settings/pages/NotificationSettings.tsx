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
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useNotificationSettings } from "@/src/features/notifications/store/NotificationSettingsStore";
import { useDynamicNotifications } from "@/src/features/notifications/hooks/useDynamicNotifications";
import { useAuth } from "@/src/features/auth/context/AuthContext";
import { WebPushManager, PushPermissionStatus } from "@/src/features/notifications/services/WebPushManager";
import { PaymentReminderSync } from "@/src/features/notifications/services/PaymentReminderSync";
import toast from "react-hot-toast";

export function NotificationSettings() {
  const { settings, updateSettings } = useNotificationSettings();
  const { markAllAsRead, clearAllNotifications } = useDynamicNotifications();

  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const handleToggle = (key: keyof typeof settings) => {
    updateSettings({ [key]: !settings[key] });
  };

  const handleClearAll = async () => {
    await clearAllNotifications();
    toast.success("All notifications cleared");
    setShowConfirmClear(false);
  };

  const handleMarkAllRead = async () => {
    await markAllAsRead();
    toast.success("All notifications marked as read");
  };

  return (
    <div className="flex flex-col h-full bg-[#F8F9FB] overflow-hidden relative">
      <div className="bg-[#F8F9FB]">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 rounded-b-[32px] shadow-sm">
          <div className="px-6 pt-28 pb-6 flex items-center">
            <Link
              to="/settings"
              className="p-2 -ml-2 mr-2 text-white hover:bg-white/20 rounded-full transition-colors"
            >
              <ChevronLeft size={24} />
            </Link>
            <h1 className="text-[28px] font-bold text-white tracking-wide">
              Notifications
            </h1>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-4 bg-[#F8F9FB]">
        <div className="px-5 py-6 space-y-8">
          <LockScreenPushSection />

          <section>
            <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Bell size={16} /> General
            </h2>
            <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm divide-y divide-gray-100 overflow-hidden">
              <ToggleRow
                label="Enable Notifications"
                checked={settings.enableNotifications}
                onChange={() => handleToggle("enableNotifications")}
              />
              <ToggleRow
                label="In-App Notifications"
                checked={settings.inAppNotifications}
                onChange={() => handleToggle("inAppNotifications")}
                disabled={!settings.enableNotifications}
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <ReceiptIndianRupee size={16} /> Bills
            </h2>
            <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm divide-y divide-gray-100 overflow-hidden">
              <ToggleRow
                label="Payment Reminders"
                checked={settings.paymentReminders}
                onChange={() => handleToggle("paymentReminders")}
                disabled={!settings.enableNotifications}
              />
              <div
                className={`p-5 flex items-center justify-between transition-opacity ${
                  !settings.enableNotifications || !settings.paymentReminders
                    ? "opacity-50 pointer-events-none"
                    : ""
                }`}
              >
                <span className="text-[17px] font-bold text-gray-900">
                  Reminder Timing
                </span>
                <select
                  value={settings.reminderTiming}
                  onChange={(e) =>
                    updateSettings({ reminderTiming: Number(e.target.value) })
                  }
                  className="bg-gray-100 border border-gray-200 text-gray-900 rounded-xl px-4 py-2 font-bold appearance-none outline-none focus:border-primary"
                >
                  <option value={1}>1 day before</option>
                  <option value={3}>3 days before</option>
                  <option value={7}>7 days before</option>
                </select>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Users size={16} /> People
            </h2>
            <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm overflow-hidden">
              <ToggleRow
                label="Repayment Reminders"
                checked={settings.repaymentReminders}
                onChange={() => handleToggle("repaymentReminders")}
                disabled={!settings.enableNotifications}
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <PieChart size={16} /> Budgets
            </h2>
            <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm overflow-hidden">
              <ToggleRow
                label="Budget Alerts"
                checked={settings.budgetAlerts}
                onChange={() => handleToggle("budgetAlerts")}
                disabled={!settings.enableNotifications}
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Sparkles size={16} /> AI & Cloud
            </h2>
            <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm divide-y divide-gray-100 overflow-hidden">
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
            <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
              <Clock size={16} /> Quiet Hours
            </h2>
            <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm divide-y divide-gray-100 overflow-hidden">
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
                      <span className="text-[13px] text-gray-500 font-medium">
                        Start
                      </span>
                      <input
                        type="time"
                        value={settings.quietHoursStart}
                        onChange={(e) =>
                          updateSettings({ quietHoursStart: e.target.value })
                        }
                        className="bg-gray-100 border border-gray-200 text-gray-900 rounded-xl px-3 py-2 font-bold focus:border-primary outline-none"
                      />
                    </div>
                    <span className="text-gray-500 mt-5">to</span>
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] text-gray-500 font-medium">
                        End
                      </span>
                      <input
                        type="time"
                        value={settings.quietHoursEnd}
                        onChange={(e) =>
                          updateSettings({ quietHoursEnd: e.target.value })
                        }
                        className="bg-gray-100 border border-gray-200 text-gray-900 rounded-xl px-3 py-2 font-bold focus:border-primary outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1">
              Manage
            </h2>
            <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm divide-y divide-gray-100 overflow-hidden">
              <button
                onClick={handleMarkAllRead}
                className="w-full p-5 flex items-center justify-between hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center text-gray-900">
                  <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center text-gray-700 mr-4">
                    <CheckCircle2 size={20} />
                  </div>
                  <span className="text-[17px] font-bold">Mark All Read</span>
                </div>
              </button>
              <button
                onClick={() => setShowConfirmClear(true)}
                className="w-full p-5 flex items-center justify-between hover:bg-red-50 transition-colors"
              >
                <div className="flex items-center text-red-500">
                  <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center text-red-500 mr-4">
                    <Trash2 size={20} />
                  </div>
                  <span className="text-[17px] font-bold">
                    Clear All Notifications
                  </span>
                </div>
              </button>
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
              className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-sm bg-white rounded-[28px] p-6 shadow-2xl z-[120] border border-gray-200"
            >
              <div className="w-12 h-12 bg-red-100 text-red-500 rounded-full flex items-center justify-center mb-4">
                <Trash2 size={24} />
              </div>
              <h3 className="text-[20px] font-bold text-gray-900 mb-2">
                Clear All Notifications?
              </h3>
              <p className="text-[15px] text-gray-500 mb-6 leading-relaxed">
                This will permanently delete all your notifications. This action
                cannot be undone.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setShowConfirmClear(false)}
                  className="py-3 px-4 bg-gray-100 border border-gray-200 text-gray-900 rounded-xl font-bold hover:bg-gray-100/80 transition-colors"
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

function LockScreenPushSection() {
  const { settings, updateSettings } = useNotificationSettings();
  const { user } = useAuth();
  const [status, setStatus] = useState<PushPermissionStatus>("disabled");
  const [isBusy, setIsBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  const checkStatus = async () => {
    const s = await WebPushManager.getPermissionStatus();
    setStatus(s);
  };

  useEffect(() => {
    checkStatus();
  }, [settings.pushNotifications]);

  const handleTogglePush = async () => {
    setIsBusy(true);
    if (settings.pushNotifications) {
      await WebPushManager.disablePushNotifications();
      updateSettings({ pushNotifications: false });
      toast.success("Push notifications disabled");
      await checkStatus();
    } else {
      const res = await WebPushManager.enablePushNotifications(user?.uid);
      if (res.success) {
        updateSettings({ pushNotifications: true, enableNotifications: true });
        toast.success("Push notifications enabled!");
        await PaymentReminderSync.syncUpcomingPaymentReminders(user?.uid);
        await checkStatus();
      } else {
        toast.error(res.message || "Failed enabling push notifications.");
        await checkStatus();
      }
    }
    setIsBusy(false);
  };

  const handleSendTestPush = async () => {
    setTesting(true);
    const res = await WebPushManager.sendTestPush();
    if (res.success) {
      toast.success(res.message);
    } else {
      toast.error(res.message);
    }
    setTesting(false);
  };

  const instId = WebPushManager.getInstallationId();

  return (
    <section>
      <h2 className="text-[14px] font-bold text-gray-500 uppercase tracking-widest mb-4 ml-1 flex items-center gap-2">
        <Smartphone size={16} /> Push Notifications
      </h2>

      <div className="bg-white rounded-[24px] border border-gray-200 shadow-sm p-5 space-y-4 overflow-hidden">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[17px] font-bold text-gray-900">
                Enable Push Notifications
              </span>
              <button
                type="button"
                onClick={() => setShowDetails((prev) => !prev)}
                className={`p-1 transition-colors rounded-full ${
                  showDetails
                    ? "text-blue-600 bg-blue-50"
                    : "text-gray-400 hover:text-blue-600 hover:bg-gray-100"
                }`}
                title="Toggle notification status details"
              >
                <Info size={18} />
              </button>
            </div>
            <span className="text-[13px] text-gray-500 font-medium block mt-0.5">
              Receive payment reminders when device is locked
            </span>
          </div>

          <button
            onClick={handleTogglePush}
            disabled={isBusy}
            className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${
              settings.pushNotifications
                ? "bg-gradient-to-r from-blue-600 to-emerald-500 border-transparent"
                : "bg-gray-100 border border-gray-200"
            } ${isBusy ? "opacity-50" : ""}`}
          >
            <motion.div
              layout
              className={`w-5 h-5 rounded-full shadow-sm ${
                settings.pushNotifications ? "bg-white" : "bg-gray-400"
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
              <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-[13px]">
                <span className="text-gray-500 font-medium flex items-center gap-1.5">
                  <ShieldCheck size={16} className="text-blue-600" /> Web Push Status
                </span>
                {status === "enabled" && settings.pushNotifications && (
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-700 font-bold rounded-full flex items-center gap-1">
                    <CheckCircle2 size={13} /> Enabled & Active
                  </span>
                )}
                {status === "ios-pwa-required" && (
                  <span className="px-3 py-1 bg-amber-50 text-amber-700 font-bold rounded-full flex items-center gap-1">
                    <AlertTriangle size={13} /> Add to Home Screen
                  </span>
                )}
                {status === "permission-denied" && (
                  <span className="px-3 py-1 bg-red-50 text-red-700 font-bold rounded-full flex items-center gap-1">
                    <AlertTriangle size={13} /> Blocked in Browser
                  </span>
                )}
                {status === "permission-required" && !settings.pushNotifications && (
                  <span className="px-3 py-1 bg-blue-50 text-blue-700 font-bold rounded-full">
                    Ready to Enable
                  </span>
                )}
                {status === "disabled" && (
                  <span className="px-3 py-1 bg-gray-100 text-gray-600 font-bold rounded-full">
                    Disabled
                  </span>
                )}
              </div>

              {/* Mode / Sign-in Status Info */}
              <div className="bg-gray-50 rounded-2xl p-3.5 border border-gray-100 text-[13px] space-y-1">
                <div className="flex items-center gap-2 font-bold text-gray-800">
                  <Zap size={15} className="text-amber-500" />
                  {user ? (
                    <span>Google Signed In ({user.displayName || user.email})</span>
                  ) : (
                    <span>Local-First Anonymous Mode</span>
                  )}
                </div>
                <p className="text-gray-500 leading-relaxed pl-5">
                  {user
                    ? "Your push notification subscription is linked to your Google account and synced across your authorized devices."
                    : "Notifications work completely offline/local-first without requiring Google sign-in. If you choose to sign in later, your device notifications will stay connected automatically."}
                </p>
              </div>

              {/* Test Push Button */}
              {settings.pushNotifications && (
                <button
                  onClick={handleSendTestPush}
                  disabled={testing}
                  className="w-full py-2.5 px-4 bg-indigo-50 hover:bg-indigo-100/80 text-indigo-700 rounded-xl font-bold text-[14px] transition-colors flex items-center justify-center gap-2"
                >
                  <Send size={15} />
                  {testing ? "Sending Test Push..." : "Send Test Lock Screen Notification"}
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
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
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
      <span className="text-[17px] font-bold text-gray-900">{label}</span>
      <button
        onClick={onChange}
        className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 ${
          checked
            ? "bg-gradient-to-r from-blue-600 to-cyan-500 border-transparent"
            : "bg-gray-100 border border-gray-200"
        }`}
      >
        <motion.div
          layout
          className={`w-5 h-5 rounded-full shadow-sm ${
            checked ? "bg-white" : "bg-gray-400"
          }`}
          animate={{ x: checked ? 20 : 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      </button>
    </div>
  );
}
