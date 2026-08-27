import { generatePersonLoanSchedule } from "../utils/loanSchedule";
import React, { useMemo, useState } from "react";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import {
  X,
  Edit2,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  Camera, 
  ChevronLeft
} from "lucide-react";
import { Transaction, Person } from "@/src/features/core/types/types";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { getLocalTodayDate } from "@/src/features/core/utils/date-policy";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";

interface Props {
  transaction: Transaction;
  person: Person;
  personTransactions: Transaction[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function PersonLoanDetailsSheet({
  transaction,
  person,
  personTransactions,
  onClose,
  onEdit,
  onDelete,
}: Props) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<"timeline" | "upcoming">("timeline");
  const [timelineSubFilter, setTimelineSubFilter] = useState<"all" | "emi" | "lumpsum">("all");
  
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMonthIndex, setPaymentMonthIndex] = useState<number | null>(null);
  const [paymentNote, setPaymentNote] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [paymentDate, setPaymentDate] = useState(DateUtils.todayCalendarDate());
  const [editingPayment, setEditingPayment] = useState<Transaction | null>(null);
  
  const displayContext = useTransactionDisplayContext();
  const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(transaction, { ...displayContext, hidePersonName: true, transactions: personTransactions });

  const handleDelete = async () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      setTimeout(() => setIsConfirmingDelete(false), 3000);
      return;
    }
    const payments = personTransactions.filter((t) => t.loanId === transaction.id);
    for (const p of payments) {
      await TransactionEngine.delete(p.id!);
    }
    await TransactionEngine.delete(transaction.id!);
    onDelete();
  };

  const isLent = transaction.type === "loan_given";
  const rp = transaction.repaymentPlan;
  
  const payments = useMemo(() => {
    return personTransactions
      .filter((t) => t.loanId === transaction.id && !t.isDeleted)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [personTransactions, transaction.id]);
  const totalPaid = payments.reduce((sum, t) => sum + t.amount, 0);

  const baseMonthDateStr = useMemo(() => {
    let base = rp?.emiStartDate || transaction.date;
    let baseD = new Date(base.includes("T") ? base : `${base}T00:00:00`);
    const emiPayments = payments.filter(p => p.monthIndex != null);
    if (emiPayments.length > 0) {
      const oldestPayment = emiPayments[emiPayments.length - 1];
      const oldestD = new Date(oldestPayment.date.includes("T") ? oldestPayment.date : `${oldestPayment.date}T00:00:00`);
      if (oldestD < baseD) {
        baseD = oldestD;
      }
    }
    return baseD.toISOString();
  }, [payments, rp?.emiStartDate, transaction.date]);

  const getDynamicEmiNumber = (paymentDate: string) => {
    const pDate = new Date(paymentDate.includes("T") ? paymentDate : `${paymentDate}T00:00:00`);
    const sDate = new Date(baseMonthDateStr);
    const monthsDiff = (pDate.getFullYear() - sDate.getFullYear()) * 12 + (pDate.getMonth() - sDate.getMonth());
    return monthsDiff + 1;
  };
  
  const {
    schedule,
    totalDue,
    lumpsumPayments,
    totalInterest,
  } = useMemo(() => {
    return generatePersonLoanSchedule(transaction, payments);
  }, [transaction, payments]);
  
  const remainingTotal = Math.max(0, totalDue - totalPaid);
  const progress = totalDue > 0 ? Math.min(100, (totalPaid / totalDue) * 100) : 0;
  const completedInstallments = schedule.filter((s) => s.status === "Paid").length;
  
  const openPaymentModal = (
    monthIndex: number | null,
    amountToPay: number,
    existingPayment?: Transaction,
  ) => {
    if (existingPayment) {
      setEditingPayment(existingPayment);
      setPaymentAmount(existingPayment.amount.toString());
      setPaymentMonthIndex(existingPayment.monthIndex ?? null);
      setPaymentNote(existingPayment.note || "");
      setPaymentDate(existingPayment.date.split("T")[0]);
      setReceiptUrl(existingPayment.receiptUrl || "");
    } else {
      setEditingPayment(null);
      setPaymentAmount(amountToPay.toFixed(2));
      setPaymentMonthIndex(monthIndex);
      setPaymentNote(
        monthIndex === null
          ? "Lump Sum Payment"
          : `Installment Payment (Month ${monthIndex})`,
      );
      setPaymentDate(DateUtils.todayCalendarDate());
      setReceiptUrl("");
    }
    setIsPaymentModalOpen(true);
  };

  const handleLogRepayment = () => {
    const nextEMI = schedule.find(s => s.status !== "Paid");
    if (nextEMI && rp?.type !== "one-time") {
      openPaymentModal(nextEMI.monthIndex, nextEMI.remainingAmount);
    } else {
      openPaymentModal(null, remainingTotal);
    }
  };

  const handlePaymentModeChange = (mode: "emi" | "lumpsum") => {
    if (mode === "emi") {
      const nextEMI = schedule.find(s => s.status !== "Paid");
      if (nextEMI) {
        setPaymentMonthIndex(nextEMI.monthIndex);
        setPaymentAmount(nextEMI.remainingAmount.toFixed(2));
        setPaymentNote(`Installment Payment (Month ${nextEMI.monthIndex})`);
      } else {
        setPaymentMonthIndex(1);
        setPaymentAmount("");
        setPaymentNote(`Installment Payment`);
      }
    } else {
      setPaymentMonthIndex(null);
      setPaymentAmount("");
      setPaymentNote("Lump Sum Payment");
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const pAmt = Number(paymentAmount);
    if (!pAmt || isNaN(pAmt)) return;
    const txData = {
      personId: person.id,
      amount: pAmt,
      type: isLent ? ("refund" as const) : ("loan_payment" as const),
      category: "Person Ledger",
      loanId: transaction.id,
      date: DateUtils.serializeDateOnly(paymentDate) as string,
      note: paymentNote,
      receiptUrl: receiptUrl || undefined,
      monthIndex: paymentMonthIndex ?? undefined,
    };
    if (editingPayment) {
      await TransactionEngine.update(editingPayment.id, txData);
    } else {
      await TransactionEngine.add(txData);
    }
    setIsPaymentModalOpen(false);
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (confirm("Are you sure you want to delete this payment?")) {
      await TransactionEngine.delete(paymentId);
      setIsPaymentModalOpen(false);
    }
  };

  return createPortal(
    <>
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        footer={
          remainingTotal > 0 ? (
            <div className="w-full">
              <button
                onClick={handleLogRepayment}
                className="w-full py-4 bg-[#1D2939] dark:bg-[#F2F4F7] text-white dark:text-black font-bold text-[15px] rounded-2xl shadow-lg active:scale-[0.98] transition-transform"
              >
                + Log repayment
              </button>
            </div>
          ) : undefined
        }
        customHeader={
          <div className="flex-none bg-surface/90 dark:bg-transparent backdrop-blur-md z-20 sticky top-0 px-4 pt-6 pb-2">
            <div className="flex items-center justify-between gap-1">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <button
                  onClick={onClose}
                  className="p-1 -ml-1 text-text-secondary active:scale-95 transition-transform shrink-0"
                >
                  <ChevronLeft size={24} />
                </button>
                
                <TransactionDisplayIcon 
                  category={transaction.category} 
                  subcategory={transaction.note} 
                  transactionType={transaction.type} 
                  size={32}
                />
                
                <div className="flex-1 min-w-0">
                  <h2 className="text-[15px] font-bold text-text-primary truncate leading-tight">
                    {primaryLabel}
                  </h2>
                  <div className="flex items-center gap-1 mt-0.5 text-[11px] text-text-secondary truncate">
                    <span className="font-bold uppercase tracking-widest shrink-0">
                      {rp?.type === "standard-emi" ? "EMI" : rp?.type === "installments" ? "INSTALLMENTS" : "ONE-TIME"}
                    </span>
                    <span className="text-border shrink-0">•</span>
                    <span className="truncate">
                      {DateUtils.formatDateOnly(transaction.date, { month: "short", day: "numeric", year: "2-digit" })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  onClick={onEdit}
                  className="p-1.5 text-text-secondary active:scale-95 transition-transform"
                >
                  <Edit2 size={18} />
                </button>
                <button
                  onClick={handleDelete}
                  className={`p-1.5 transition-all active:scale-95 ${isConfirmingDelete ? "bg-danger text-white rounded-full px-2 mx-1 text-[11px] font-bold" : "text-text-secondary hover:text-danger"}`}
                >
                  {isConfirmingDelete ? "Confirm" : <Trash2 size={18} />}
                </button>
              </div>
            </div>
          </div>
        }
      >
        <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-6">
          
          {/* Balance Summary */}
          <div className="flex flex-col items-center justify-center py-6 px-6">
            <p className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-1">
              Outstanding Balance
            </p>
            <p className={`text-[36px] font-bold truncate leading-none mb-6 tracking-tighter ${remainingTotal <= 0 ? "text-success" : "text-text-primary"}`}>
              {remainingTotal <= 0 ? "Settled up" : formatCurrency(remainingTotal)}
            </p>
            
            <div className="w-full mb-5">
              <div className="flex justify-between items-center text-[10px] font-bold text-text-secondary uppercase tracking-widest mb-2">
                <span>{Math.round(progress)}% Settled</span>
                <span>{formatCurrency(transaction.amount)} Total</span>
              </div>
              <div className="h-2 bg-border/50 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-gradient rounded-full transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            
            <div className="flex justify-between items-center w-full text-center">
              <div className="flex-1">
                <p className="font-bold text-text-primary text-[15px]">{formatCurrency(totalPaid)}</p>
                <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-0.5">{isLent ? "Received" : "Paid"}</p>
              </div>
              {rp?.type !== "one-time" && (
                <div className="flex-1 border-x border-border/50">
                  <p className="font-bold text-text-primary text-[15px]">{completedInstallments} / {schedule.length}</p>
                  <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-0.5">EMI Completed</p>
                </div>
              )}
              <div className="flex-1">
                <p className="font-bold text-text-primary text-[15px]">{formatCurrency(lumpsumPayments.reduce((a,b)=>a+b.amount,0))}</p>
                <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-0.5">Lump Sum</p>
              </div>
            </div>
          </div>

          <div className="h-px bg-border/50 mx-6 mb-6" />

          {/* Simplify Navigation */}
          {rp?.type !== "one-time" && (
            <div className="flex p-1 bg-black/5 dark:bg-white/5 rounded-2xl mb-4 mx-6">
              <button 
                onClick={() => setTimelineFilter("timeline")} 
                className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${timelineFilter === "timeline" ? "bg-surface shadow-sm text-text-primary border border-border/50" : "bg-transparent text-text-secondary hover:text-text-primary"}`}
              >
                Timeline
              </button>
              <button 
                onClick={() => setTimelineFilter("upcoming")} 
                className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${timelineFilter === "upcoming" ? "bg-surface shadow-sm text-text-primary border border-border/50" : "bg-transparent text-text-secondary hover:text-text-primary"}`}
              >
                Upcoming
              </button>
            </div>
          )}

          {/* Upcoming View */}
          {(rp?.type !== "one-time" && timelineFilter === "upcoming") && (
            remainingTotal <= 0 ? (
              <div className="px-6 py-10 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 bg-success/10 rounded-full flex items-center justify-center mb-3">
                  <CheckCircle2 size={24} className="text-success" />
                </div>
                <h3 className="text-[15px] font-bold text-text-primary mb-1">All scheduled payments are complete</h3>
              </div>
            ) : schedule.filter(s => s.status !== "Paid").length > 0 ? (
              <div className="px-6 space-y-3 pb-6 mt-2">
                {schedule.filter(s => s.status !== "Paid").map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 bg-surface border border-border/50 rounded-2xl active:scale-[0.98] transition-transform cursor-pointer" onClick={() => openPaymentModal(item.monthIndex, item.remainingAmount)}>
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${item.status === 'Overdue' ? 'bg-danger/10 text-danger' : 'bg-black/5 dark:bg-white/5 text-text-secondary'}`}>
                        {item.status === 'Overdue' ? <AlertCircle size={20} /> : <Calendar size={20} />}
                      </div>
                      <div>
                        <p className={`font-bold text-[16px] leading-tight ${item.status === 'Overdue' ? 'text-danger' : 'text-text-primary'}`}>
                          {formatCurrency(item.targetAmount)}
                        </p>
                        <p className="text-[12px] font-medium text-text-secondary mt-0.5">
                          {item.status === 'Overdue' ? <span className="text-danger">Overdue · </span> : "Due "}{item.date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">
                        EMI {item.monthIndex}{rp?.tenureMonths ? '/' + rp.tenureMonths : ''}
                      </span>
                      <button className="bg-[#1D2939] dark:bg-[#F2F4F7] text-white dark:text-black text-[9px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full">
                        {isLent ? "RECEIVE" : "PAY"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null
          )}

          {/* Timeline View */}
          {(rp?.type === "one-time" || timelineFilter === "timeline") && (
            <>
              {payments.length > 0 && rp?.type !== "one-time" && (
                <div className="flex items-center gap-2 px-6 mb-4">
                  <button onClick={() => setTimelineSubFilter("all")} className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${timelineSubFilter === "all" ? "bg-text-primary text-background shadow-sm" : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"}`}>All</button>
                  <button onClick={() => setTimelineSubFilter("emi")} className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${timelineSubFilter === "emi" ? "bg-text-primary text-background shadow-sm" : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"}`}>EMI</button>
                  <button onClick={() => setTimelineSubFilter("lumpsum")} className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${timelineSubFilter === "lumpsum" ? "bg-text-primary text-background shadow-sm" : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"}`}>Lump Sum</button>
                </div>
              )}
              
              {payments.filter(p => timelineSubFilter === "all" ? true : timelineSubFilter === "emi" ? p.monthIndex != null : p.monthIndex == null).length > 0 ? (
                <div className="px-6 space-y-3 pb-6 mt-2">
                  {[...payments].filter(p => timelineSubFilter === "all" ? true : timelineSubFilter === "emi" ? p.monthIndex != null : p.monthIndex == null).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-3 bg-surface border border-border/50 rounded-2xl active:scale-[0.98] transition-transform cursor-pointer group" onClick={() => openPaymentModal(p.monthIndex || null, p.amount, p)}>
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${p.monthIndex != null ? 'bg-success/10 text-success' : 'bg-primary/10 text-primary'}`}>
                          {p.monthIndex != null ? <CheckCircle2 size={20} /> : (isLent ? <ArrowDownRight size={20} /> : <ArrowUpRight size={20} />)}
                        </div>
                        <div>
                          <p className="font-bold text-[16px] text-text-primary leading-tight">{formatCurrency(p.amount)}</p>
                          <p className="text-[12px] font-medium text-text-secondary mt-0.5">
                            {DateUtils.formatDateOnly(p.date, { month: "short", day: "numeric", year: "numeric" })} · {isLent ? "Received" : "Paid"}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">
                        {p.monthIndex != null ? `EMI ${getDynamicEmiNumber(p.date)}${rp?.tenureMonths ? '/' + rp.tenureMonths : ''}` : "LUMP SUM"}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
                  <div className="w-12 h-12 bg-black/5 dark:bg-white/5 rounded-full flex items-center justify-center mb-3">
                    <FileText size={24} className="text-text-secondary" />
                  </div>
                  <p className="text-[14px] font-bold text-text-primary mb-1">
                    {timelineSubFilter === "lumpsum" ? "No lump sum repayments yet" : "No payments found"}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </SafeSheetLayout>

      {/* Payment Modal inside details sheet */}
      <AnimatePresence>
        {isPaymentModalOpen && (
          <SafeSheetLayout
            title={editingPayment ? "Edit Payment" : "Log Payment"}
            onClose={() => setIsPaymentModalOpen(false)}
            isDragEnabled={true}
            zIndex={130}
            footer={
              <div className="flex space-x-3 w-full">
                {editingPayment && (
                  <button
                    type="button"
                    onClick={() => handleDeletePayment(editingPayment.id!)}
                    className="flex-1 py-4 bg-danger/10 text-danger rounded-xl font-bold"
                  >
                    Delete
                  </button>
                )}
                <button
                  type="submit"
                  form="payment-modal-form"
                  disabled={!paymentAmount || !paymentDate || !paymentNote}
                  className="flex-[2] py-4 bg-brand-gradient text-black font-bold border-0 rounded-xl shadow-lg shadow-primary/20 disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  {editingPayment ? "Save" : "Confirm"}
                </button>
              </div>
            }
          >
            <form id="payment-modal-form" onSubmit={handleSavePayment} className="space-y-6 p-6">
                {!editingPayment && rp?.type !== "one-time" && (
                  <div>
                    <label className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-3 block">Payment Type</label>
                    <div className="flex bg-black/5 dark:bg-white/5 rounded-[20px] p-[4px] mb-2">
                      <button 
                        type="button" 
                        onClick={() => handlePaymentModeChange("emi")} 
                        className={`flex-1 py-2 text-[14px] font-bold rounded-[16px] transition-all ${paymentMonthIndex !== null ? "bg-surface shadow-sm text-text-primary" : "text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5"}`}
                      >
                        EMI Payment
                      </button>
                      <button 
                        type="button" 
                        onClick={() => handlePaymentModeChange("lumpsum")} 
                        className={`flex-1 py-2 text-[14px] font-bold rounded-[16px] transition-all ${paymentMonthIndex === null ? "bg-surface shadow-sm text-text-primary" : "text-text-secondary hover:text-text-primary hover:bg-black/5 dark:hover:bg-white/5"}`}
                      >
                        Lump Sum
                      </button>
                    </div>
                  </div>
                )}

                {paymentMonthIndex !== null && !editingPayment ? (
                  <div className="bg-surface border border-border rounded-xl p-5 flex justify-between items-center">
                    <div>
                      <p className="text-[14px] font-bold text-text-primary mb-1">
                        EMI {paymentMonthIndex}{rp?.tenureMonths ? ` of ${rp.tenureMonths}` : ""}
                      </p>
                      <p className="text-[12px] font-medium text-text-secondary">
                        Due {schedule.find(s => s.monthIndex === paymentMonthIndex)?.date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                    <p className="text-[20px] font-bold text-text-primary tracking-tight">
                      {formatCurrency(Number(paymentAmount))}
                    </p>
                  </div>
                ) : (
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block">
                      Amount
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[20px] font-bold text-success">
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
                )}
                
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block">
                    Date
                  </label>
                  <input
                    type="date"
                    max={getLocalTodayDate()}
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                  />
                </div>
                
                {paymentMonthIndex === null && (
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block">
                      Note
                    </label>
                    <input
                      type="text"
                      value={paymentNote}
                      onChange={(e) => setPaymentNote(e.target.value)}
                      placeholder="Optional details"
                      className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                    />
                  </div>
                )}
                
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block">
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
            </form>
          </SafeSheetLayout>
        )}
      </AnimatePresence>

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
