import React, { useState } from "react";
import {
  ChevronLeft,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { motion } from "motion/react";
import { UPIPaymentAttempt, UPIPaymentStatus } from "../types/upi";
import { UPIVerificationService } from "../services/upiVerification";

interface UPIReturnModalProps {
  attempt: UPIPaymentAttempt;
  onResolve: (
    status: "USER_CONFIRMED" | "PENDING" | "FAILED" | "CANCELLED",
    isVerified?: boolean
  ) => void;
  onDismiss: () => void;
}

export function UPIReturnModal({
  attempt,
  onResolve,
  onDismiss,
}: UPIReturnModalProps) {
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [verificationFeedback, setVerificationFeedback] = useState<string | null>(null);

  const handleCheckStatus = async () => {
    setIsCheckingStatus(true);
    setVerificationFeedback(null);
    try {
      const res = await UPIVerificationService.checkStatus(attempt);
      setVerificationFeedback(res.message);
    } catch (e: any) {
      setVerificationFeedback(e?.message || "Status check failed.");
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const displayName = attempt.qrData.pn || attempt.qrData.pa;

  return (
    <div className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }}
        className="w-full max-w-md bg-surface rounded-t-[32px] sm:rounded-[32px] max-h-[92vh] flex flex-col overflow-hidden shadow-2xl border border-border"
      >
        {/* Header Banner with Top-Left Back Button */}
        <div className="shrink-0 p-6 pb-4 bg-gradient-to-br from-blue-600/10 via-cyan-500/10 to-emerald-500/10 border-b border-border/60">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDismiss}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-text-primary active:scale-95 transition-all -ml-1.5"
                aria-label="Back"
              >
                <ChevronLeft size={22} />
              </button>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                Payment Initiated
              </span>
            </div>
            <span className="font-mono text-[11px] text-text-secondary">
              Ref: {attempt.paymentRef}
            </span>
          </div>

          <div className="text-center py-2">
            <span className="text-xs uppercase font-bold text-text-secondary tracking-wider block">
              Paying to {displayName}
            </span>
            <div className="text-3xl font-extrabold text-text-primary mt-1 tracking-tight">
              ₹{attempt.amount.toFixed(2)}
            </div>
            <p className="text-xs text-text-secondary mt-1">
              App opened: <strong>{attempt.appChosen}</strong>
            </p>
          </div>
        </div>

        {/* Options */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-6 space-y-4 pb-[calc(env(safe-area-inset-bottom,16px)+16px)]">
          <p className="text-xs text-text-secondary text-center leading-relaxed font-medium">
            Did you complete the payment in your UPI app? Select the actual outcome below:
          </p>

          <div className="space-y-2.5">
            {/* 1. Payment Completed (USER_CONFIRMED) */}
            <button
              type="button"
              onClick={() => onResolve("USER_CONFIRMED", false)}
              className="w-full p-4 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-bold text-sm flex items-center justify-between transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <CheckCircle2 size={20} className="text-emerald-500 shrink-0" />
                <div className="text-left">
                  <span className="block font-bold">Payment Completed</span>
                  <span className="text-[11px] font-normal opacity-80 block">
                    Record this expense in FinLens as User Confirmed
                  </span>
                </div>
              </div>
              <ArrowRight size={16} />
            </button>

            {/* 2. Payment Still Pending */}
            <button
              type="button"
              onClick={() => onResolve("PENDING", false)}
              className="w-full p-3.5 rounded-2xl bg-background hover:bg-surface-hover border border-border text-text-primary font-semibold text-xs flex items-center justify-between transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <Clock size={18} className="text-amber-500 shrink-0" />
                <div className="text-left">
                  <span className="block font-bold text-text-primary">Payment Still Pending</span>
                  <span className="text-[11px] text-text-secondary block">
                    Keep attempt saved so you can check later
                  </span>
                </div>
              </div>
            </button>

            {/* 3. Payment Failed */}
            <button
              type="button"
              onClick={() => onResolve("FAILED", false)}
              className="w-full p-3.5 rounded-2xl bg-background hover:bg-surface-hover border border-border text-text-primary font-semibold text-xs flex items-center justify-between transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <XCircle size={18} className="text-red-500 shrink-0" />
                <div className="text-left">
                  <span className="block font-bold text-text-primary">Payment Failed</span>
                  <span className="text-[11px] text-text-secondary block">
                    Money was not debited; do not create expense
                  </span>
                </div>
              </div>
            </button>

            {/* 4. Cancelled */}
            <button
              type="button"
              onClick={() => onResolve("CANCELLED", false)}
              className="w-full p-3.5 rounded-2xl bg-background hover:bg-surface-hover border border-border text-text-primary font-semibold text-xs flex items-center justify-between transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-3">
                <Ban size={18} className="text-text-secondary shrink-0" />
                <div className="text-left">
                  <span className="block font-bold text-text-primary">I Cancelled the Payment</span>
                  <span className="text-[11px] text-text-secondary block">
                    Cancelled inside UPI app
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Verification check option */}
          <div className="pt-2 border-t border-border/60">
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={isCheckingStatus}
              className="w-full py-2.5 px-3 rounded-xl bg-surface border border-border hover:bg-surface-hover text-xs font-semibold text-text-secondary hover:text-text-primary flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw size={14} className={isCheckingStatus ? "animate-spin" : ""} />
              <span>{isCheckingStatus ? "Checking status..." : "Check Status (External Verification)"}</span>
            </button>

            {verificationFeedback && (
              <p className="mt-2 text-[11px] text-text-secondary p-2.5 rounded-xl bg-background border border-border leading-relaxed">
                {verificationFeedback}
              </p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

