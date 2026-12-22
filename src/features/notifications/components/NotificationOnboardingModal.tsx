import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Bell, X, ShieldCheck } from "lucide-react";
import { isNativeApp, isPWA } from "@/src/native/platform";
import { LocalNotifications } from "@capacitor/local-notifications";
import { Capacitor } from "@capacitor/core";
import { useNotificationSettings } from "../store/NotificationSettingsStore";
import { PaymentReminderSync } from "../services/PaymentReminderSync";

export function NotificationOnboardingModal() {
  const [show, setShow] = useState(false);
  const { updateSettings } = useNotificationSettings();

  useEffect(() => {
    const checkAndShow = async () => {
      if (!isNativeApp() && !isPWA()) return;
      
      const hasSeenOnboarding = localStorage.getItem("finlens_notification_onboarding_seen");
      if (hasSeenOnboarding === "true") return;
      let permStatus = "notDetermined";
      
      if (isNativeApp()) {
        const perm = await LocalNotifications.checkPermissions();
        permStatus = perm.display;
      } else if (isPWA()) {
        const { NotificationPermissionService } = await import('../services/NotificationPermissionService');
        const status = NotificationPermissionService.getPermissionStatus();
        if (status === "default") {
          permStatus = "notDetermined";
        } else if (status === "granted") {
          permStatus = "granted";
        } else {
          permStatus = "denied";
        }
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
    
    let isGranted = false;
    if (isNativeApp()) {
      const perm = await LocalNotifications.requestPermissions();
      isGranted = perm.display === "granted";
    } else if (isPWA()) {
      const { NotificationPermissionService } = await import('../services/NotificationPermissionService');
      isGranted = await NotificationPermissionService.requestPermission();
    }

    if (isGranted) {
      updateSettings({ pushNotifications: true, paymentReminders: true, enableNotifications: true });
      await PaymentReminderSync.syncUpcomingPaymentReminders();
      const { Daily9AMNotificationService } = await import("../services/Daily9AMNotificationService");
      await Daily9AMNotificationService.verifyAndCatchUp9AMCheck("onboarding-enable");
      await Daily9AMNotificationService.registerPeriodicBackgroundSync();
    }
  };

  const handleDismiss = () => {
    setShow(false);
    localStorage.setItem("finlens_notification_onboarding_seen", "true");
  };

  return (
    <AnimatePresence>
      {show && [
        <motion.div
          key="notif-onboarding-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
        />,
        <motion.div
          key="notif-onboarding-dialog"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[90%] max-w-[340px] bg-surface rounded-[32px] p-6 shadow-2xl z-[210] border border-border"
        >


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
        </motion.div>,
      ]}
    </AnimatePresence>
  );
}
