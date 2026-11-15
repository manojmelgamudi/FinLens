import React from "react";
import { AlertCircle, ArrowRight, X, Clock } from "lucide-react";
import { motion } from "motion/react";
import { UPIPaymentAttempt } from "../types/upi";

interface UPIPendingRecoveryBannerProps {
  pendingAttempt: UPIPaymentAttempt;
  onOpenResolve: () => void;
  onDismiss: () => void;
}

export function UPIPendingRecoveryBanner({
  pendingAttempt,
  onOpenResolve,
  onDismiss,
}: UPIPendingRecoveryBannerProps) {
  const displayName = pendingAttempt.qrData.pn || pendingAttempt.qrData.pa;

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="mx-5 mb-4 p-4 rounded-3xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-500/30 shadow-sm relative overflow-hidden"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
            <Clock size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-sm text-text-primary">
                Unconfirmed UPI Payment
              </h4>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300">
                Pending
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">
              You initiated ₹{pendingAttempt.amount.toFixed(2)} to <strong>{displayName}</strong>. Did the payment complete?
            </p>
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenResolve}
                className="py-1.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
              >
                <span>Update Status</span>
                <ArrowRight size={14} />
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="text-xs font-semibold text-text-secondary hover:text-text-primary"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-text-secondary"
          aria-label="Dismiss banner"
        >
          <X size={16} />
        </button>
      </div>
    </motion.div>
  );
}

