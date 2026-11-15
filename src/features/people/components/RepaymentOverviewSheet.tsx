import React, { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { 
  X, 
  Edit2, 
  Trash2, 
  Calendar,
  Camera,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { Transaction, Person } from "@/src/features/core/types/types";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { TransactionEngine } from "../../../features/timeline/utils/transactions";
import { getLocalTodayDate } from "@/src/features/core/utils/date-policy";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { generatePersonLoanSchedule } from "../utils/loanSchedule";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";

interface RepaymentOverviewSheetProps {
  transaction: Transaction;
  parentLoan: Transaction;
  person: Person;
  personTransactions: Transaction[];
  onClose: () => void;
  onDelete?: () => void;
}

export function RepaymentOverviewSheet({
  transaction,
  parentLoan,
  person,
  personTransactions,
  onClose,
  onDelete
}: RepaymentOverviewSheetProps) {
  const [viewState, setViewState] = useState<"overview" | "edit" | "delete">("overview");

  // Edit Form State
  const [paymentAmount, setPaymentAmount] = useState(transaction.amount.toString());
  const [paymentDate, setPaymentDate] = useState(DateUtils.getCalendarDate(transaction.date) || DateUtils.todayCalendarDate());
  const [paymentNote, setPaymentNote] = useState(transaction.note || "");
  const [receiptUrl, setReceiptUrl] = useState(transaction.receiptUrl || "");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const displayContext = useTransactionDisplayContext();
  
  // Need to pass the original transaction to resolveTransactionDisplay so it gets the right labels
  const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(transaction, { 
    ...displayContext, 
    hidePersonName: true, 
    transactions: personTransactions 
  });

  const rp = parentLoan.repaymentPlan;
  const isEmi = rp?.type === "standard-emi" || rp?.type === "installments";
  
  // Calculate remaining total based on the parent loan and all its current payments
  const { remainingTotal, totalDue } = useMemo(() => {
    const payments = personTransactions.filter(
      (t) => t.loanId === parentLoan.id && !t.isDeleted
    );
    const scheduleData = generatePersonLoanSchedule(parentLoan, payments);
    const paid = payments.reduce((sum, t) => sum + t.amount, 0);
    const remaining = Math.max(0, scheduleData.totalDue - paid);
    return { remainingTotal: remaining, totalDue: scheduleData.totalDue, totalPaid: paid };
  }, [parentLoan, personTransactions]);

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const pAmt = Number(paymentAmount);
    if (!pAmt || isNaN(pAmt) || pAmt <= 0) return;
    if (isLoading) return;

    setIsLoading(true);
    try {
      const txData = {
        amount: pAmt,
        date: DateUtils.serializeDateOnly(paymentDate) as string,
        note: paymentNote,
        receiptUrl: receiptUrl || undefined,
      };
      await TransactionEngine.update(transaction.id!, txData);
      setViewState("overview");
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      await TransactionEngine.delete(transaction.id!);
      if (onDelete) onDelete();
      onClose();
    } catch (err) {
      console.error(err);
      setIsLoading(false);
    }
  };

  const renderOverview = () => (
    <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
      <div className="flex flex-col items-center text-center mt-4 mb-8">
        <TransactionDisplayIcon 
          category={transaction.category} 
          subcategory={transaction.note} 
          transactionType={transaction.type} 
          className="mb-4 w-16 h-16"
          size={32}
          containerSize={64}
        />
        <h2 className="text-[20px] font-medium text-text-primary mb-1">
          {primaryLabel}
        </h2>
        {secondaryLabel && (
          <p className="text-[14px] font-medium text-text-secondary mb-2">
            {secondaryLabel}
          </p>
        )}
        <h3 className="text-4xl font-black tracking-tight leading-none text-text-primary">
          {formatCurrency(transaction.amount)}
        </h3>
        <span className="text-text-secondary text-[13px] flex items-center justify-center mt-3">
          <Calendar size={14} className="mr-1.5" />
          {transaction.date.includes("T") 
            ? DateUtils.formatLocalTimestamp(transaction.date, { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) 
            : DateUtils.formatDateOnly(transaction.date, { month: "long", day: "numeric", year: "numeric" })}
        </span>
      </div>

      <div className="bg-background rounded-3xl p-5 mx-6 border border-border shadow-sm flex flex-col [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0 divide-y divide-border/50">
        <div className="flex justify-between items-center">
          <span className="text-[14px] text-text-secondary font-medium">Plan</span>
          <span className="text-[15px] font-semibold text-text-primary text-right flex items-center gap-2">
            <span className="inline-block bg-surface border border-border px-1.5 py-0.5 rounded text-[9px] font-bold tracking-widest uppercase">
              {isEmi ? "EMI PLAN" : "ONE-TIME"}
            </span>
            {parentLoan.note || parentLoan.category || "Plan"}
          </span>
        </div>

        {transaction.monthIndex !== undefined && transaction.monthIndex !== null && (
          <div className="flex justify-between items-center">
            <span className="text-[14px] text-text-secondary font-medium">Installment</span>
            <span className="text-[15px] font-semibold text-text-primary">
              Month {transaction.monthIndex}
            </span>
          </div>
        )}

        <div className="flex justify-between items-center">
          <span className="text-[14px] text-text-secondary font-medium">Total Plan Amount</span>
          <span className="text-[15px] font-semibold text-text-primary">
            {formatCurrency(totalDue)}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-[14px] text-text-secondary font-medium">Remaining Amount</span>
          <span className={`text-[15px] font-bold ${remainingTotal === 0 ? "text-success" : "text-[#FFB000]"}`}>
            {formatCurrency(remainingTotal)}
          </span>
        </div>

        {transaction.receiptUrl && (
          <div>
            <span className="text-[12px] text-text-secondary font-bold uppercase tracking-wider block mb-2">
              Receipt
            </span>
            <img src={transaction.receiptUrl} alt="Receipt" className="max-h-32 object-contain rounded-xl border border-border" />
          </div>
        )}

        {transaction.note && transaction.note.trim() !== primaryLabel.trim() && (
          <div className="pt-2">
            <span className="text-[12px] text-text-secondary font-bold uppercase tracking-wider block mb-2">
              Note
            </span>
            <p className="text-[15px] text-text-primary bg-surface p-4 rounded-2xl border border-border">
              {transaction.note}
            </p>
          </div>
        )}
      </div>
      
      <div className="px-6 mt-8 space-y-3">
        <button
          onClick={() => setViewState("edit")}
          className="w-full flex items-center justify-center space-x-2 py-4 bg-surface border border-border rounded-xl text-[16px] font-bold text-text-primary hover:bg-black/5 dark:hover:bg-surface/5 transition-colors active:scale-95"
        >
          <Edit2 size={18} />
          <span>Edit Repayment</span>
        </button>
        <button
          onClick={() => setViewState("delete")}
          className="w-full flex items-center justify-center space-x-2 py-4 bg-danger/10 rounded-xl text-[16px] font-bold text-danger transition-colors active:scale-95"
        >
          <Trash2 size={18} />
          <span>Delete Repayment</span>
        </button>
      </div>
    </div>
  );

  const renderEdit = () => (
    <form id="payment-modal-form" onSubmit={handleSavePayment} className="space-y-4 p-6 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] h-full flex flex-col">
      <div className="flex-1 space-y-5">
        <div>
          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
            Amount
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-primary text-[24px] font-bold">
              {getCurrencyConfig().symbol}
            </span>
            <input
              type="number"
              step="0.01"
              required
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-xl text-xl font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
            />
          </div>
        </div>
        <div>
          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
            Date
          </label>
          <input
            type="date"
            max={getLocalTodayDate()}
            required
            value={paymentDate}
            onChange={(e) => {
              const val = e.target.value;
              if (val && val > getLocalTodayDate()) return;
              setPaymentDate(val);
            }}
            onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
            className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
          />
        </div>
        <div>
          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
            Note
          </label>
          <input
            type="text"
            value={paymentNote}
            onChange={(e) => setPaymentNote(e.target.value)}
            className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
          />
        </div>
        <div>
          <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
            Attachment
          </label>
          <button
            type="button"
            onClick={() => setShowReceiptPicker(true)}
            className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative"
          >
            {receiptUrl ? (
              <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
            ) : (
              <>
                <Camera size={24} className="mb-2 text-text-secondary" />
                <span className="text-[14px] font-semibold text-text-secondary">Attach Receipt</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );

  const renderDelete = () => (
    <div className="flex flex-col items-center text-center p-6 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] mt-8">
      <div className="w-16 h-16 bg-danger/10 rounded-full flex items-center justify-center mb-4">
        <Trash2 size={32} className="text-danger" />
      </div>
      <h3 className="text-[20px] font-bold text-text-primary mb-2">Delete Repayment?</h3>
      <p className="text-[15px] text-text-secondary mb-8">
        Deleting this repayment will update {person.name}'s outstanding balance and recalculate the repayment plan.
      </p>
      
      <div className="w-full space-y-3 mt-auto">
        <button
          onClick={handleDeleteConfirm}
          disabled={isLoading}
          className="w-full py-4 bg-danger text-white font-bold rounded-xl shadow-lg shadow-danger/20 active:scale-95 transition-transform disabled:opacity-50"
        >
          {isLoading ? "Deleting..." : "Delete Repayment"}
        </button>
        <button
          onClick={() => setViewState("overview")}
          disabled={isLoading}
          className="w-full py-4 bg-surface border border-border text-text-primary font-bold rounded-xl active:scale-95 transition-transform disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );

  return createPortal(
    <>
      <SafeSheetLayout
        title={viewState === "edit" ? "Edit Repayment" : viewState === "delete" ? "" : "Repayment Overview"}
      onClose={onClose}
      isDragEnabled={viewState === "overview" && !isLoading}
      customHeader={
        viewState === "overview" ? (
          <div className="flex items-center justify-end p-6 pb-2">
          </div>
        ) : viewState === "edit" ? (
          <div className="flex items-center space-x-3 p-6 pb-2 border-b border-border/50">
            <button onClick={() => setViewState("overview")} className="p-2 -ml-2 rounded-full text-text-secondary">
              <X size={20} />
            </button>
            <h3 className="text-[18px] font-bold text-text-primary">Edit Repayment</h3>
          </div>
        ) : null
      }
      footer={
        viewState === "edit" ? (
          <div className="w-full">
            <button
              type="submit"
              form="payment-modal-form"
              disabled={!paymentAmount || !paymentDate || isLoading}
              className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-xl shadow-lg shadow-primary/20 disabled:opacity-50 active:scale-95 transition-transform"
            >
              {isLoading ? "Saving..." : "Save Changes"}
            </button>
          </div>
        ) : undefined
      }
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={viewState}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
          className="h-full"
        >
          {viewState === "overview" && renderOverview()}
          {viewState === "edit" && renderEdit()}
          {viewState === "delete" && renderDelete()}
        </motion.div>
      </AnimatePresence>
    </SafeSheetLayout>

    {showReceiptPicker && (
      <ReceiptSourcePicker
        onClose={() => setShowReceiptPicker(false)}
        onFileSelected={(file) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            setReceiptUrl(reader.result as string);
            setShowReceiptPicker(false);
          };
          reader.readAsDataURL(file);
        }}
      />
    )}
  </>,
  document.body
);
}
