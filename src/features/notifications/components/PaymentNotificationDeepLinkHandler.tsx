import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, X, Calendar, DollarSign, Clock, AlertCircle, ArrowUpRight } from "lucide-react";
import { db } from "@/src/features/core/db/db";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { PaymentReminderSync } from "@/src/features/notifications/services/PaymentReminderSync";
import { useToast } from "@/src/features/core/context/ToastContext";
import { formatCurrency } from "@/src/features/core/utils/utils";

export function PaymentNotificationDeepLinkHandler() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [paymentDetails, setPaymentDetails] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  const paymentIdParam = searchParams.get("paymentId");

  const resolveAndShowPayment = async (rawPaymentId: string) => {
    if (!rawPaymentId) return;
    setLoading(true);

    try {
      let cleanId = rawPaymentId.replace(/^(occ_|tx_|rec_|rem_)/, "");

      // 1. Check db.transactions
      const tx = await db.transactions.get(cleanId);
      if (tx) {
        const txAny = tx as any;
        setPaymentDetails({
          type: "transaction",
          raw: tx,
          title: txAny.merchant || txAny.title || tx.category || tx.note || "Payment",
          amount: tx.amount,
          date: tx.dueDate || txAny.nextDueDate || tx.date,
          status: txAny.status || "pending",
          isDeleted: tx.isDeleted,
          category: tx.category || tx.type,
        });
        setLoading(false);
        return;
      }

      // 2. Check db.recurringOccurrences (preferred for occ_ IDs)
      try {
        const occ = await db.recurringOccurrences.get(cleanId);
        if (occ) {
          const item = await db.recurringItems.get(occ.recurringId);
          setPaymentDetails({
            type: "recurring_occurrence",
            raw: occ,
            title: item?.name || "Subscription",
            amount: occ.amount,
            date: occ.occurrenceDate,
            status: occ.status,
            isDeleted: occ.isDeleted,
            category: item?.category || "Subscription",
            accountId: (item as any)?.accountId // For marking paid automatically
          });
          setLoading(false);
          return;
        }
        
        // Fallback to db.recurringItems for legacy notification IDs
        const rec = await db.recurringItems.get(cleanId);
        if (rec) {
          const recAny = rec as any;
          setPaymentDetails({
            type: "recurring",
            raw: rec,
            title: rec.name || recAny.title || recAny.merchant || "Subscription",
            amount: rec.amount,
            date: rec.nextDueDate,
            status: rec.status === "active" ? "pending" : rec.status,
            isDeleted: rec.isDeleted,
            category: "Subscription",
            accountId: (rec as any).accountId
          });
          setLoading(false);
          return;
        }
      } catch (e) {}

      // 3. Check db.reminders
      try {
        const rem = await (db as any).reminders.get(cleanId);
        if (rem) {
          const remAny = rem as any;
          setPaymentDetails({
            type: "reminder",
            raw: rem,
            title: remAny.title || remAny.name || "Bill Reminder",
            amount: remAny.amount,
            date: remAny.dueDate || remAny.date,
            status: remAny.isCompleted ? "completed" : "pending",
            isDeleted: remAny.isDeleted,
            category: "Bill",
          });
          setLoading(false);
          return;
        }
      } catch (e) {}

      // If test payment notification or unknown
      if (rawPaymentId === "test_notification" || rawPaymentId === "test_tx") {
        toast("Test Lock Screen Push Notification received successfully!", "success");
        clearQuery();
      } else {
        toast("Payment details not found or already removed.", "error");
        clearQuery();
      }
    } catch (err) {
      console.error("[DeepLinkHandler] Error resolving payment ID:", err);
    } finally {
      setLoading(false);
    }
  };

  const clearQuery = () => {
    searchParams.delete("paymentId");
    setSearchParams(searchParams, { replace: true });
    setPaymentDetails(null);
  };

  useEffect(() => {
    if (paymentIdParam) {
      resolveAndShowPayment(paymentIdParam);
    }
  }, [paymentIdParam]);

  useEffect(() => {
    // Listen for Service Worker postMessage events when app is already in background/open
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === "NOTIFICATION_CLICK" && event.data.paymentId) {
        resolveAndShowPayment(event.data.paymentId);
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }

    return () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
    };
  }, []);

  const handleMarkAsPaid = async () => {
    if (!paymentDetails) return;

    try {
      if (paymentDetails.type === "transaction" && paymentDetails.raw?.id) {
        await TransactionEngine.update(paymentDetails.raw.id, {
          isPending: false,
          dueDate: undefined
        });
      } else if (paymentDetails.type === "recurring_occurrence" && paymentDetails.raw?.id) {
        const occ = paymentDetails.raw;
        const { RecurringOccurrenceService } = await import("@/src/features/recurring/services/RecurringOccurrenceService");
        await RecurringOccurrenceService.markPaid(occ.id, {
          amount: occ.amount,
          date: occ.occurrenceDate,
          accountId: paymentDetails.accountId || "default_cash", // Fallback, will be replaced by TransactionEngine if empty
          category: paymentDetails.category,
          note: paymentDetails.title
        });
      } else if (paymentDetails.type === "recurring" && paymentDetails.raw?.id) {
        // Fallback for legacy notification format
        await db.recurringItems.update(paymentDetails.raw.id, {
          updatedAt: Date.now(),
        });
      } else if (paymentDetails.type === "reminder" && paymentDetails.raw?.id) {
        await (db as any).reminders.update(paymentDetails.raw.id, {
          isCompleted: true,
          updatedAt: Date.now(),
        });
      }

      toast(`Payment "${paymentDetails.title}" marked as paid!`, "success");
      PaymentReminderSync.syncUpcomingPaymentReminders().catch(console.error);
      clearQuery();
    } catch (err) {
      console.error("[DeepLinkHandler] Error marking payment paid:", err);
      toast("Failed to update payment status.", "error");
    }
  };

  const handleViewInUpcoming = () => {
    clearQuery();
    navigate("/recurring");
  };

  if (!paymentDetails) return null;

  const isAlreadyPaid =
    paymentDetails.status === "paid" ||
    paymentDetails.status === "completed" ||
    paymentDetails.isDeleted;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={clearQuery}
        className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-surface rounded-[28px] p-6 shadow-2xl max-w-sm w-full border border-border relative overflow-hidden"
        >
          <button
            onClick={clearQuery}
            className="absolute top-4 right-4 p-2 text-text-secondary hover:text-text-secondary rounded-full hover:bg-border transition-colors"
          >
            <X size={20} />
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${isAlreadyPaid ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'}`}>
              {isAlreadyPaid ? <CheckCircle2 size={24} /> : <Clock size={24} />}
            </div>
            <div>
              <span className="text-[12px] font-bold tracking-wider text-text-secondary uppercase">
                {paymentDetails.category || "Payment Reminder"}
              </span>
              <h3 className="text-[20px] font-bold text-text-primary leading-tight">
                {paymentDetails.title}
              </h3>
            </div>
          </div>

          <div className="bg-background rounded-2xl p-4 my-4 space-y-3 border border-border">
            <div className="flex flex-col">
              <span className="text-[14px] text-text-secondary font-medium">Amount</span>
              <span className="text-[28px] font-bold text-text-primary tabular-nums tracking-tight">
                {formatCurrency(Number(paymentDetails.amount || 0))}
              </span>
            </div>

            {paymentDetails.date && (
              <div className="flex justify-between items-center pt-2 border-t border-border/60">
                <span className="text-[14px] text-text-secondary font-medium flex items-center gap-1.5">
                  <Calendar size={15} /> Due Date
                </span>
                <span className="text-[14px] font-bold text-text-primary">
                  {new Date(paymentDetails.date).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
            )}

            <div className="flex justify-between items-center pt-2 border-t border-border/60">
              <span className="text-[14px] text-text-secondary font-medium">Status</span>
              <span
                className={`text-[13px] font-bold px-3 py-1 rounded-full ${
                  isAlreadyPaid
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-amber-100 text-amber-700"
                }`}
              >
                {isAlreadyPaid ? "Paid / Completed" : "Payment Pending"}
              </span>
            </div>
          </div>

          <div className="space-y-2.5 mt-6">
            {!isAlreadyPaid && (
              <button
                onClick={handleMarkAsPaid}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 to-cyan-500 text-white rounded-xl font-bold shadow-md hover:shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 size={18} /> Mark as Paid
              </button>
            )}

            <button
              onClick={handleViewInUpcoming}
              className="w-full py-3 px-4 bg-border hover:bg-border/80 text-text-primary rounded-xl font-bold transition-colors flex items-center justify-center gap-2"
            >
              View in Upcoming Payments <ArrowUpRight size={16} />
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
