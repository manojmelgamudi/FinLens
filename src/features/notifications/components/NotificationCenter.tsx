import React, { useEffect } from "react";
import { useNotificationStore } from "../store/NotificationStore";
import { useDynamicNotifications } from "../hooks/useDynamicNotifications";
import { motion, AnimatePresence } from "motion/react";
import { X } from "lucide-react";
import { NotificationCalendarView } from "./NotificationCalendarView";

export function NotificationCenter() {
  const { isCenterOpen, setIsCenterOpen } = useNotificationStore();
  const { unreadCount } = useDynamicNotifications();

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsCenterOpen(false);
      }
    };
    if (isCenterOpen) window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isCenterOpen, setIsCenterOpen]);

  return (
    <AnimatePresence>
      {isCenterOpen && (
        <motion.div
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 30, stiffness: 300, mass: 0.8 }}
          className="fixed inset-0 z-[100] bg-background/80 backdrop-blur-3xl flex flex-col sm:p-6 sm:items-center sm:justify-center"
        >
          <div className="w-full h-full sm:max-h-[85vh] max-w-2xl mx-auto flex flex-col bg-surface/50 sm:rounded-[32px] sm:shadow-2xl sm:border sm:border-border overflow-hidden">
            {/* Header */}
            <div className="relative w-full z-20 overflow-visible shadow-sm pt-safe-top-32 pb-16 px-6 flex items-center justify-between shrink-0 sm:rounded-t-[32px]">
              <div className="absolute top-0 left-0 right-0 bottom-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 pointer-events-none -z-10" />
              <div className="relative z-10 flex items-center gap-3 text-white">
                <h1 className="text-2xl font-bold tracking-tight">Upcoming Payments</h1>
                {unreadCount > 0 && (
                  <span className="px-3 py-1 bg-surface/20 backdrop-blur-md text-white text-sm font-bold rounded-full border border-white/20">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="relative z-10 flex items-center gap-2 text-white">
                <button
                  onClick={() => {
                    setIsCenterOpen(false);
                  }}
                  className="p-3 rounded-full bg-surface/10 hover:bg-surface/20 transition-colors"
                  aria-label="Close notifications"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] relative z-40 bg-surface rounded-t-[40px] -mt-12 pt-6 shadow-[0_-8px_30px_rgba(0,0,0,0.08)]">
              <NotificationCalendarView />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
