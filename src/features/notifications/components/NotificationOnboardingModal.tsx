import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Bell, X, ShieldCheck } from "lucide-react";
import { isNativeApp } from "@/src/native/platform";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Capacitor } from "@capacitor/core";
import { useNotificationSettings } from "../store/NotificationSettingsStore";
import { PaymentReminderSync } from "../services/PaymentReminderSync";

export function NotificationOnboardingModal() {
  const [show, setShow] = useState(false);
  const { updateSettings } = useNotificationSettings();

  useEffect(() => {
    const checkAndShow = async () => {
      if (!isNativeApp()) return;
      
      const hasSeenOnboarding = localStorage.getItem("finlens_notification_onboarding_seen");
      if (hasSeenOnboarding === "true") return;
      let permStatus = "notDetermined";
      if (Capacitor.getPlatform() === 'ios') {
        const { FinLensNotificationScheduler } = await import('../services/FinLensNotificationSchedulerPlugin');
        const perm = await FinLensNotificationScheduler.getPermissionStatus();
        permStatus = perm.status;
      } else {
        const perm = await LocalNotifications.checkPermissions();
        permStatus = perm.display;
      }
      
      // Only show if we haven't requested permission yet
      if (permStatus === "prompt" || permStatus === "prompt-with-rationale" || permStatus === "notDetermined") {
        setShow(true);
      }
    };
    // Delay slightly so it doesn't clash with App Lock
    setTimeout(checkAndShow, 1500);
  }, []);

  const handleEnable = async () => {
    setShow(false);
    localStorage.setItem("finlens_notification_onboarding_seen", "true");
    
    if (isNativeApp()) {
      let isGranted = false;
      if (Capacitor.getPlatform() === 'ios') {
        const { FinLensNotificationScheduler } = await import('../services/FinLensNotificationSchedulerPlugin');
        const perm = await FinLensNotificationScheduler.requestPermission();
        isGranted = perm.granted;
      } else {
        const perm = await LocalNotifications.requestPermissions();
        isGranted = perm.display === "granted";
      }

      if (isGranted) {
        updateSettings({ pushNotifications: true, paymentReminders: true });
        await PaymentReminderSync.syncUpcomingPaymentReminders();
      }
    }
  };

  const handleDismiss = () => {
    setShow(false);
    localStorage.setItem("finlens_notification_onboarding_seen", "true");
  };

  return (
    <AnimatePresence>
      {show && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-[340px] bg-surface rounded-[32px] p-6 shadow-2xl z-[210] border border-border"
          >
            <button
              onClick={handleDismiss}
              className="absolute top-4 right-4 p-2 text-text-secondary hover:bg-border rounded-full transition-colors"
            >
              <X size={20} />
            </button>

            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center mb-5 mx-auto shadow-lg shadow-blue-500/20">
              <Bell size={32} className="text-white" />
            </div>

            <h2 className="text-[22px] font-bold text-text-primary text-center leading-tight mb-3">
              Stay ahead of your payments
            </h2>
            
            <p className="text-[15px] text-text-secondary text-center leading-relaxed mb-6">
              Get timely reminders for your upcoming bills and recurring expenses so you never miss a due date.
            </p>

            <div className="bg-border/50 rounded-2xl p-4 mb-6">
              <div className="flex items-start gap-3">
                <ShieldCheck size={20} className="text-emerald-500 shrink-0 mt-0.5" />
                <p className="text-[13px] text-text-secondary leading-snug">
                  <strong className="text-text-primary font-bold block mb-1">Privacy First</strong>
                  Your financial data remains on your device. Notifications are scheduled locally without any cloud servers.
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <button
                onClick={handleEnable}
                className="w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-bold rounded-[16px] active:scale-[0.98] transition-transform shadow-lg shadow-blue-500/20"
              >
                Enable Notifications
              </button>
              <button
                onClick={handleDismiss}
                className="w-full py-3.5 text-text-secondary font-bold rounded-[16px] hover:bg-border transition-colors active:bg-border/80"
              >
                Maybe Later
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
