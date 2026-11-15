import React, { useState, useEffect } from "react";
import {
  X,
  ChevronLeft,
  History,
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  ArrowUpRight,
  ShieldCheck,
  AlertCircle,
  ExternalLink,
} from "lucide-react";
import { motion } from "motion/react";
import { UPIPaymentAttempt, UPIPaymentStatus } from "../types/upi";
import { UPIStorageService } from "../services/upiStorage";
import { useNavigate } from "react-router-dom";

interface UPIPaymentHistorySheetProps {
  onClose: () => void;
}

export function UPIPaymentHistorySheet({ onClose }: UPIPaymentHistorySheetProps) {
  const navigate = useNavigate();
  const [history, setHistory] = useState<UPIPaymentAttempt[]>([]);

  useEffect(() => {
    setHistory(UPIStorageService.getHistory());
  }, []);

  const getStatusBadge = (status: UPIPaymentStatus, isVerified: boolean) => {
    switch (status) {
      case "COMPLETED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 size={12} /> Bank Verified
          </span>
        );
      case "USER_CONFIRMED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
            <CheckCircle2 size={12} /> User Confirmed (Unverified)
          </span>
        );
      case "PENDING":
      case "INITIATED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock size={12} /> Pending
          </span>
        );
      case "FAILED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20">
            <XCircle size={12} /> Failed
          </span>
        );
      case "CANCELLED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-500/10 text-text-secondary border border-zinc-500/20">
            <Ban size={12} /> Cancelled
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-zinc-500/10 text-text-secondary border border-zinc-500/20">
            Unknown
          </span>
        );
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <motion.div
        initial={{ y: "100%", opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: "100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }}
        className="w-full max-w-lg bg-surface rounded-t-[32px] sm:rounded-[32px] max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-border"
      >
        {/* Header with Top-Left Back Button */}
        <div className="shrink-0 px-5 pt-5 pb-4 border-b border-border/60 flex items-center justify-between bg-surface">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-surface-hover text-text-secondary hover:text-text-primary active:scale-95 transition-all -ml-1.5"
              aria-label="Back"
            >
              <ChevronLeft size={24} />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <History size={18} />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-text-primary tracking-tight">UPI Payment History</h2>
                <p className="text-xs text-text-secondary">Track payments initiated via UPI Pay</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-border/60 text-text-secondary transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar p-5 space-y-3 pb-[calc(env(safe-area-inset-bottom,16px)+16px)]">
          {history.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-surface border border-border text-text-secondary mx-auto flex items-center justify-center">
                <History size={26} />
              </div>
              <h3 className="font-bold text-base text-text-primary">No UPI Payments Yet</h3>
              <p className="text-xs text-text-secondary max-w-xs mx-auto leading-relaxed">
                Whenever you scan and pay via UPI Pay, the payment history and verification status will appear here.
              </p>
            </div>
          ) : (
            history.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-background border border-border space-y-2.5 transition-all hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h4 className="font-bold text-sm text-text-primary truncate">
                      {item.qrData.pn || item.qrData.pa}
                    </h4>
                    <span className="font-mono text-xs text-text-secondary truncate block">
                      {item.qrData.pa}
                    </span>
                  </div>
                  <span className="font-bold text-base text-text-primary shrink-0">
                    ₹{item.amount.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-text-secondary pt-1 border-t border-border/40">
                  <span>
                    {new Date(item.initiatedAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span>App: <strong>{item.appChosen}</strong></span>
                </div>

                <div className="flex items-center justify-between pt-1">
                  {getStatusBadge(item.status, item.isVerified)}

                  {item.transactionId && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate(`/transactions`);
                      }}
                      className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
                    >
                      <span>View in Timeline</span>
                      <ExternalLink size={12} />
                    </button>
                  )}
                </div>

                <div className="text-[10px] text-text-secondary/70 font-mono">
                  Ref: {item.paymentRef}
                </div>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
}

