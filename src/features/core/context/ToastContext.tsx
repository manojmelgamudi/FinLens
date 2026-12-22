import React, { createContext, useContext, useState, useCallback, useRef, ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, AlertCircle, Info } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextToastIdRef = useRef(0);

  const toast = useCallback((message: string, type: ToastType = "success") => {
    nextToastIdRef.current += 1;
    const id = `toast-${Date.now()}-${nextToastIdRef.current}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed top-0 left-0 right-0 z-[150] flex flex-col items-center p-4 space-y-2 pointer-events-none" style={{ paddingTop: 'var(--finlens-toast-top-inset, calc(env(safe-area-inset-top, 0px) + 1rem))' }}>
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: -50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.9 }}
              className="pointer-events-auto flex items-center space-x-3 px-4 py-3 rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.18)] border border-white/10 bg-[#123B72] text-white"
            >
              {t.type === "success" && <CheckCircle2 size={20} color="#53D89A" />}
              {t.type === "error" && <AlertCircle size={20} color="#FF6B78" />}
              {t.type === "info" && <Info size={20} color="#72A9FF" />}
              <span className="text-[14px] font-medium text-white">{t.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return context;
}
