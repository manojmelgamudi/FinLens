import { generatePersonLoanSchedule } from "../utils/loanSchedule";
import React, { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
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
  ArrowUpRight,
  ArrowDownRight,
  FileText,
  Camera, } from "lucide-react";
import { Transaction, Person } from "@/src/features/core/types/types";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";

interface Props {
  transaction: Transaction;
  /* The principal loan transaction */ person: Person;
  personTransactions: Transaction[];
  /* All transactions for the person */ onClose: () => void;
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
  /* Payment Modal State */ const [isPaymentModalOpen, setIsPaymentModalOpen] =
    useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMonthIndex, setPaymentMonthIndex] = useState<number | null>(
    null,
  );
  const [paymentNote, setPaymentNote] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [paymentDate, setPaymentDate] = useState(DateUtils.todayCalendarDate());
  const [editingPayment, setEditingPayment] = useState<Transaction | null>(
    null,
  );
  
  const displayContext = useTransactionDisplayContext();
  const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(transaction, { ...displayContext, hidePersonName: true, transactions: personTransactions });

  const handleDelete = async () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      setTimeout(() => setIsConfirmingDelete(false), 3000);
      return;
    }
    /* Delete loan and all payments */ const payments =
      personTransactions.filter((t) => t.loanId === transaction.id);
    for (const p of payments) {
      await TransactionEngine.delete(p.id!);
    }
    await TransactionEngine.delete(transaction.id!);
    onDelete();
  };
  const isLent = transaction.type === "loan_given";
  const rp = transaction.repaymentPlan;
  /* Payments tied to this loan */ const payments = useMemo(() => {
    return personTransactions
      .filter((t) => t.loanId === transaction.id && !t.isDeleted)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [personTransactions, transaction.id]);
  const totalPaid = payments.reduce((sum, t) => sum + t.amount, 0);
  /* Dynamic schedule calculation */ const {
    schedule,
    totalDue,
    lumpsumPayments,
    totalInterest,
  } = useMemo(() => {
    return generatePersonLoanSchedule(transaction, payments);
  }, [transaction, payments]);
  /* Overall calculations considering lump sums */ const remainingTotal =
    Math.max(0, totalDue - totalPaid);
  const progress =
    totalDue > 0 ? Math.min(100, (totalPaid / totalDue) * 100) : 0;
  const completedInstallments = schedule.filter(
    (s) => s.status === "Paid",
  ).length;
  const pendingInstallments = schedule.filter(
    (s) => s.status === "Pending" || s.status === "Partial",
  ).length;
  const overdueInstallments = schedule.filter(
    (s) => s.status === "Overdue",
  ).length;
  const nextInstallment = schedule.find(
    (s) =>
      s.status === "Pending" ||
      s.status === "Partial" ||
      s.status === "Overdue",
  );
  const nextDueDate = nextInstallment?.date;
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
    }
    setIsPaymentModalOpen(true);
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
      {" "}
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        customHeader={
          <div className="flex items-center justify-end p-6 pb-2">
            <div className="flex items-center space-x-2">
              <button
                onClick={onEdit}
                className="p-2.5 hover:bg-background rounded-full text-text-secondary transition-colors"
              >
                <Edit2 size={18} />
              </button>
              <button
                onClick={handleDelete}
                className={`p-2.5 rounded-full transition-all ${isConfirmingDelete ? "bg-danger text-white px-4 text-sm font-bold" : "hover:bg-danger/10 text-text-secondary hover:text-[#FFB000]"}`}
              >
                {isConfirmingDelete ? "Confirm" : <Trash2 size={18} />}
              </button>
              <button
                onClick={onClose}
                className="p-2.5 bg-background rounded-full text-text-secondary transition-colors ml-2 border border-border active:scale-95 transition-transform"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        }
      >
        <div className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar pb-6">
        <div className="flex items-center px-6 pt-4 pb-2">
          <div className="shrink-0 mr-4">
            <TransactionDisplayIcon 
              category={transaction.category} 
              subcategory={transaction.note} 
              transactionType={transaction.type} 
              size={24}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-block bg-background text-text-primary border border-border px-1.5 py-0.5 rounded text-[9px] font-bold tracking-widest uppercase shrink-0">
                {rp?.type === "standard-emi"
                  ? "EMI PLAN"
                  : rp?.type === "installments"
                    ? "INSTALLMENTS"
                    : "ONE-TIME"}
              </span>
              <span className="text-text-secondary text-[12px] flex items-center shrink-0">
                <Calendar size={12} className="mr-1" />
                {DateUtils.formatDateOnly(transaction.date, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
            <h2 className="text-[20px] font-medium text-text-primary truncate leading-tight mb-0.5">
              {primaryLabel}
            </h2>
            {secondaryLabel && (
              <p className="text-[14px] font-medium text-text-secondary truncate">
                {secondaryLabel}
              </p>
            )}
          </div>
        </div>
        {/* Balances */}{" "}
        <div className="flex items-center space-x-3 px-6 py-4 mt-2">
          {" "}
          <div className="flex-1 min-w-0">
            {" "}
            <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mb-1">
              Principal
            </p>{" "}
            <p className="text-lg font-bold text-text-primary truncate">
              {formatCurrency(transaction.amount)}
            </p>{" "}
          </div>{" "}
          <div className="flex-1 min-w-0 text-right">
            {" "}
            <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mb-1">
              Outstanding
            </p>{" "}
            <p
              className={`text-lg font-bold truncate ${remainingTotal === 0 ? "text-success" : "text-[#FFB000]"}`}
            >
              {formatCurrency(remainingTotal)}
            </p>{" "}
          </div>{" "}
        </div>{" "}
        {/* Progress & Stats */}{" "}
        <div className="px-6 py-2">
          {" "}
          <div className="h-2.5 bg-background border border-border rounded-full overflow-hidden mb-3">
            {" "}
            <div
              className="h-full bg-brand-gradient rounded-full transition-all duration-500"
              style={{ width: `${progress}%` }}
            />{" "}
          </div>{" "}
          <div className="flex justify-between items-center text-[11px] font-bold text-text-secondary uppercase tracking-widest">
            {" "}
            <span>{payments.length} Payments</span>{" "}
            <span>{Math.round(progress)}% Settled</span>{" "}
          </div>{" "}
          {rp?.type !== "one-time" && (
            <div className="grid grid-cols-4 gap-2 mt-4 pt-4 border-t border-border/50 text-center">
              {" "}
              <div>
                {" "}
                <p className="text-success text-xl font-bold">
                  {completedInstallments}
                </p>{" "}
                <p className="text-[9px] uppercase tracking-widest text-text-secondary font-bold">
                  Paid
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <p className="text-primary text-xl font-bold">
                  {pendingInstallments}
                </p>{" "}
                <p className="text-[9px] uppercase tracking-widest text-text-secondary font-bold">
                  Pending
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <p className="text-danger text-xl font-bold">
                  {overdueInstallments}
                </p>{" "}
                <p className="text-[9px] uppercase tracking-widest text-text-secondary font-bold">
                  Overdue
                </p>{" "}
              </div>{" "}
              <div>
                {" "}
                <p className="text-text-primary text-xl font-bold">
                  {formatCurrency(totalInterest)}
                </p>{" "}
                <p className="text-[9px] uppercase tracking-widest text-text-secondary font-bold">
                  Interest
                </p>{" "}
              </div>{" "}
            </div>
          )}{" "}
        </div>{" "}
        {/* Schedule List */}{" "}
        <div className="flex-none p-6 pt-6 space-y-6 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] mt-4 bg-background border-t border-border rounded-t-[32px] min-h-[50%]">
          {" "}
          <div className="flex-none flex items-center justify-between p-4 border border-border/50 bg-surface z-10 sticky top-0 rounded-3xl mb-4 shadow-sm">
            {" "}
            <div className="flex items-center space-x-3">
              {" "}
              <div className="w-10 h-10 rounded-full bg-brand-gradient/10 flex items-center justify-center text-text-primary">
                {" "}
                <Calendar size={20} />{" "}
              </div>{" "}
              <h3 className="text-[15px] font-bold text-text-primary tracking-wider uppercase">
                Timeline
              </h3>{" "}
            </div>{" "}
            {remainingTotal > 0 && (
              <button
                onClick={() => openPaymentModal(null, remainingTotal)}
                className="px-4 py-2 border border-primary/30 text-primary hover:bg-primary/10 text-[12px] font-bold rounded-full uppercase tracking-wider transition-colors"
              >
                {" "}
                Pay Lumpsum{" "}
              </button>
            )}{" "}
          </div>{" "}
          <div className="bg-surface rounded-3xl border border-border/50 overflow-hidden">
            {" "}
            {schedule.map((item, idx) => (
              <div
                key={idx}
                onClick={() => {
                  if (item.status !== "Paid") {
                    openPaymentModal(item.monthIndex, item.remainingAmount);
                  }
                }}
                className={`flex items-center px-4 py-3 bg-surface active:bg-black/5 dark:active:bg-surface/5 transition-colors cursor-pointer ${idx !== schedule.length - 1 ? 'border-b border-border/50' : ''}`}
              >
                {" "}
                <div className="shrink-0 mr-3 w-11 h-11 rounded-2xl bg-black/5 dark:bg-surface/10 flex flex-col items-center justify-center text-text-primary">
                  {" "}
                  <span className="text-[10px] font-bold uppercase tracking-widest leading-none">
                    {item.date.toLocaleDateString("en-US", {
                      month: "short",
                    })}
                  </span>{" "}
                  <span className="text-[16px] font-bold leading-none mt-1">
                    {item.date.getDate()}
                  </span>{" "}
                </div>{" "}
                <div className="flex-1 min-w-0 mr-3 flex flex-col justify-center">
                  {" "}
                  <p className="text-[17px] font-bold text-text-primary leading-tight truncate tracking-tight">
                    {formatCurrency(item.targetAmount)}
                  </p>{" "}
                  <div className="flex items-center mt-1">
                    <span className="text-text-secondary text-[13px] font-medium mr-1.5">
                      Month {item.monthIndex}
                    </span>
                    {" "}
                    {item.status === "Paid" ? (
                      <span className="text-success text-[13px] font-medium flex items-center">
                        {" "}
                        • <CheckCircle2 size={13} className="mx-1" /> Paid{" "}
                      </span>
                    ) : item.status === "Partial" ? (
                      <span className="text-primary text-[13px] font-medium flex items-center">
                        {" "}
                        • <CheckCircle2 size={13} className="mx-1" /> Partial (
                        {formatCurrency(item.paidAmount)}){" "}
                      </span>
                    ) : item.status === "Overdue" ? (
                      <span className="text-danger text-[13px] font-medium flex items-center">
                        {" "}
                        • <AlertCircle size={13} className="mx-1" />{" "}
                        Overdue{" "}
                      </span>
                    ) : (
                      <span className="text-text-tertiary text-[13px] font-medium flex items-center">
                        • Pending
                      </span>
                    )}{" "}
                  </div>{" "}
                </div>{" "}
                <div className="shrink-0 flex items-center">
                  {item.status !== "Paid" ? (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openPaymentModal(item.monthIndex, item.remainingAmount);
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-blue-500 via-cyan-500 to-emerald-500 text-white font-bold text-[12px] uppercase tracking-widest rounded-full shadow-sm hover:opacity-90 transition-opacity"
                    >
                      {isLent ? "Receive" : "Pay"}
                    </button>
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-success/10 flex items-center justify-center">
                      <CheckCircle2 size={18} className="text-success" />
                    </div>
                  )}
                </div>
              </div>
            ))}{" "}
          </div>{" "}  {/* Lump Sum Payments Section */}{" "}
            {lumpsumPayments.length > 0 && (
              <div className="pt-6 mt-6 border-t border-border/50">
                {" "}
                <div className="flex items-center justify-between mb-4 px-1">
                  <h4 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest">
                    Lump Sum Payments
                  </h4>
                  <span className="text-[14px] font-bold text-text-primary">
                    {formatCurrency(lumpsumPayments.reduce((acc, curr) => acc + curr.amount, 0))}
                  </span>
                </div>{" "}
                <div className="bg-surface rounded-3xl border border-border/50 overflow-hidden">
                  {" "}
                  {lumpsumPayments.map((p, idx) => {
                    const { colorClass, sign } = getTransactionStyling(p.type);

                    return (
                      <div
                        key={p.id}
                        onClick={() => openPaymentModal(null, p.amount, p)}
                        className={`flex items-center px-4 py-3 bg-surface active:bg-black/5 dark:active:bg-surface/5 transition-colors cursor-pointer ${idx !== lumpsumPayments.length - 1 ? 'border-b border-border/50' : ''}`}
                      >
                        {" "}
                        <div className="shrink-0 mr-3 w-11 h-11 rounded-2xl bg-black/5 dark:bg-surface/10 flex flex-col items-center justify-center text-text-primary">
                          {" "}
                          <span className="text-[10px] font-bold uppercase tracking-widest leading-none">
                            {DateUtils.formatDateOnly(p.date, { month: "short" })}
                          </span>{" "}
                          <span className="text-[16px] font-bold leading-none mt-1">
                            {DateUtils.formatDateOnly(p.date, { day: "numeric" })}
                          </span>{" "}
                        </div>{" "}
                        <div className="flex-1 min-w-0 mr-3 flex flex-col justify-center">
                          {" "}
                          <p className="text-[17px] font-bold text-text-primary leading-tight truncate tracking-tight">
                            {formatCurrency(p.amount)}
                          </p>{" "}
                          <div className="flex items-center mt-1">
                            <span className="text-text-secondary text-[13px] font-medium mr-1.5">
                              Lump Sum
                            </span>
                            <span className="text-success text-[13px] font-medium flex items-center">
                              • <CheckCircle2 size={13} className="mx-1" /> Paid
                            </span>
                          </div>{" "}
                        </div>{" "}
                        <div className="shrink-0 flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-success/10 flex items-center justify-center">
                            <CheckCircle2 size={18} className="text-success" />
                          </div>
                          <Edit2 size={16} className="text-text-tertiary/50" />
                        </div>
                      </div>
                    );
                  })}{" "}
                </div>{" "}
              </div>
            )}{" "}
          </div>{" "}
        </div>{" "}
      </SafeSheetLayout>
      {/* Payment Modal inside details sheet */}{" "}
      <AnimatePresence>
        {" "}
        {isPaymentModalOpen && (
          <>
            {" "}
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
                    className="flex-1 py-3 bg-danger/10 text-danger rounded-xl font-bold"
                  >
                    Delete
                  </button>
                )}
                <button
                  type="submit"
                  form="payment-modal-form"
                  disabled={!paymentAmount || !paymentDate || !paymentNote}
                  className="flex-[2] py-3 bg-brand-gradient text-black font-bold border-0 rounded-xl shadow-lg shadow-primary/20 disabled:opacity-50"
                >
                  {editingPayment ? "Save" : "Confirm"}
                </button>
              </div>
            }
          >
            <form id="payment-modal-form" onSubmit={handleSavePayment} className="space-y-4 p-6">
                {" "}
                <div>
                  {" "}
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
                    Amount
                  </label>{" "}
                  <div className="relative">
                    {" "}
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary font-bold text-lg">
                      ₹
                    </span>{" "}
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-xl text-xl font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                    />{" "}
                  </div>{" "}
                </div>{" "}
                <div>
                  {" "}
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
                    Date
                  </label>{" "}
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                  />{" "}
                </div>{" "}
                <div>
                  {" "}
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
                    Note
                  </label>{" "}
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                  />{" "}
                </div>{" "}
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block">
                    Attachment
                  </label>
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-background transition-colors overflow-hidden relative">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onloadend = () => setReceiptUrl(reader.result as string);
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                    {receiptUrl ? (
                      <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
                    ) : (
                      <>
                        <Camera size={24} className="mb-2 text-text-secondary" />
                        <span className="text-[14px] font-semibold text-text-secondary">Attach Receipt</span>
                      </>
                    )}
                  </label>
                </div>
            </form>
          </SafeSheetLayout>
          </>
        )}{" "}
      </AnimatePresence>{" "}
    </>,
    document.body
  );
}
