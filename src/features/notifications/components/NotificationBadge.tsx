import React from "react";
import { useNotificationStore } from "../store/NotificationStore";
import { useDynamicNotifications } from "../hooks/useDynamicNotifications";
import { Bell } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export function NotificationBadge() {
  const { setIsCenterOpen } = useNotificationStore();
  const { unreadCount } = useDynamicNotifications();

  return (
    <button
      onClick={() => setIsCenterOpen(true)}
      className="relative w-11 h-11 rounded-full bg-background border border-border text-text-primary flex items-center justify-center shadow-sm transition-colors hover:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
      aria-label="Open notifications"
    >
      <Bell size={20} className="text-text-primary" />
      <AnimatePresence>
        {unreadCount > 0 && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            className="absolute -top-1 -right-1 min-w-[20px] h-5 bg-red-500 rounded-full flex items-center justify-center px-1"
          >
            <span className="text-[11px] font-bold text-white leading-none">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </button>
  );
}
