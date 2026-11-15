import { useToast } from "@/src/features/core/context/ToastContext";
import React, { useState, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Camera } from "lucide-react";
import {
  ChevronLeft,
  Calendar,
  Plus,
  Landmark,
  ArrowUpRight,
  ArrowDownRight,
  Clock,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronRight,
  Activity,
  Edit2,
  Trash2,
  Archive,
  ArchiveRestore,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";

import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { db } from "@/src/features/core/db/db";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { LoanEngine } from "@/src/features/loans/utils/loans";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import {
  Loan,
  LoanTemplate,
  LoanStatus,
  Transaction,
} from "@/src/features/core/types/types";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { getLocalTodayDate } from "@/src/features/core/utils/date-policy";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";

export function LoansList() {
  const navigate = useNavigate();
  const loans =
    useLiveQuery(() => db.loans.orderBy("createdAt").reverse().filter(l => !l.isArchived).toArray()) || [];
  const transactions =
    useLiveQuery(() =>
      db.transactions
        .where("type")
        .anyOf([
          "loan_given",
          "loan_received",
          "loan_payment",
          "refund",
          "interest",
        ])
        .toArray(),
    ) || [];
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);
  const location = useLocation();
  const hasOpenedRef = React.useRef(false);

  useEffect(() => {
    async function loadDeepLinkedLoan() {
      if (location.state?.openEntityId && !hasOpenedRef.current) {
        const loan = await db.loans.get(location.state.openEntityId);
        if (loan) {
          hasOpenedRef.current = true;
          setSelectedLoan(loan);
        }
      }
    }
    loadDeepLinkedLoan();
  }, [location.state]);
  const calculateOutstanding = (loan: Loan) =>
    LoanEngine.calculateOutstanding(loan, transactions);
  const calculateProgress = (loan: Loan) => {
    const loanTxs = transactions.filter((t) => t.loanId === loan.id);
    const totalPrincipalPaid = loanTxs
      .filter((t) => t.type === "loan_payment" || t.type === "refund")
      .reduce((acc, t) => {
        if (t.principalAmount !== undefined) return acc + t.principalAmount;
        return acc + (t.amount - (t.interestAmount || 0));
      }, 0);
    const total = loan.principalAmount;
    if (total === 0) return 0;
    const progress = (totalPrincipalPaid / total) * 100;
    return Math.max(0, Math.min(100, Math.round(progress)));
  };
  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-safe-top-32 pb-6 flex items-center justify-between">
            <div className="flex items-center">
              <button
                onClick={() => navigate(-1)}
                className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors"
              >
                <ChevronLeft size={24} />
              </button>
              <h1 className="text-[28px] font-bold text-white tracking-wide">
                Debts
              </h1>
            </div>
            <button
              onClick={() => setIsAddOpen(true)}
              className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-8 bg-background">
        {loans.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            {" "}
            <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mb-5 text-text-secondary shadow-sm border border-border">
              {" "}
              <Landmark size={36} strokeWidth={1.5} />{" "}
            </div>{" "}
            <h3 className="text-[19px] font-bold text-text-primary mb-2">
              No Active Debts
            </h3>{" "}
            <p className="text-[15px] text-text-secondary max-w-[240px] leading-relaxed mb-8">
              Keep track of your borrowings, EMI, and flexible credits.
            </p>{" "}
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsAddOpen(true)}
              className="px-6 py-3.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[15px] font-bold shadow-sm transition-all flex items-center"
            >
              <Plus size={20} className="mr-2" /> New Debt{" "}
            </motion.button>{" "}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-surface border border-border rounded-[28px] p-5 shadow-sm relative overflow-hidden flex flex-col items-center justify-center">
               <h3 className="text-text-secondary text-sm font-medium mb-1">Total Outstanding Debt</h3>
               <p className="text-3xl font-bold text-text-primary">
                 {formatCurrency(loans.reduce((acc, loan) => acc + calculateOutstanding(loan), 0))}
               </p>
            </div>
            {" "}
            {loans.map((loan) => (
              <div
                key={loan.id}
                onClick={() => setSelectedLoan(loan)}
                className="bg-surface border border-border rounded-[28px] p-5 cursor-pointer active:scale-[0.98] transition-transform shadow-sm relative overflow-hidden"
              >
                {" "}
                <div className="absolute top-0 left-0 w-full h-1 bg-surface">
                  {" "}
                  <div
                    className="h-full bg-brand-gradient rounded-r-full"
                    style={{ width: `${calculateProgress(loan)}%` }}
                  />{" "}
                </div>{" "}
                <div className="flex justify-between items-start mb-4">
                  {" "}
                  <div>
                    {" "}
                    <h3 className="text-[19px] font-bold text-text-primary leading-tight">
                      {loan.name}
                    </h3>{" "}
                    <div className="flex items-center space-x-2 mt-1">
                      {" "}
                      <span className="text-[13px] font-medium text-text-secondary capitalize bg-background px-2 py-0.5 rounded-md border border-border/50">
                        {" "}
                        {loan.template.replace("_", " ")}{" "}
                      </span>{" "}
                      {loan.status === "closed" && (
                        <span className="text-[13px] font-bold text-success flex items-center">
                          {" "}
                          <CheckCircle2 size={14} className="mr-1" />{" "}
                          Closed{" "}
                        </span>
                      )}{" "}
                    </div>{" "}
                  </div>{" "}
                  <div className="text-right">
                    {" "}
                    <p className="text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-0.5">
                      Outstanding
                    </p>{" "}
                    <p
                      className={`text-[20px] font-bold tracking-tight ${calculateOutstanding(loan) <= 0 ? "text-success" : "text-text-primary"}`}
                    >
                      {" "}
                      {formatCurrency(calculateOutstanding(loan))}{" "}
                    </p>{" "}
                  </div>{" "}
                </div>{" "}
                <div className="flex items-center justify-between text-[14px] text-text-secondary bg-background/50 p-3 rounded-2xl border border-border/30">
                  {" "}
                  <div className="flex items-center">
                    {" "}
                    <Clock size={16} className="mr-2 opacity-70" />{" "}
                    <span>
                      {DateUtils.formatDateOnly(loan.startDate, {
                        month: "short",
                        year: "numeric",
                      })}
                    </span>{" "}
                    {loan.endDate && (
                      <>
                        {" "}
                        <ChevronRight
                          size={14}
                          className="mx-1 opacity-50"
                        />{" "}
                        <span>
                          {DateUtils.formatDateOnly(loan.endDate, {
                            month: "short", 
                            year: "numeric"
                          })}
                        </span>{" "}
                      </>
                    )}{" "}
                  </div>{" "}
                  <div className="font-semibold text-primary">
                    {" "}
                    {loan.interestRate}%{" "}
                    {loan.template === "monthly_interest"
                      ? "p.m."
                      : "p.a."}{" "}
                  </div>{" "}
                </div>{" "}
              </div>
            ))}{" "}
          </div>
        )}{" "}

      </main>

      <AnimatePresence>
        {" "}
        {isAddOpen && <AddLoanSheet onClose={() => setIsAddOpen(false)} />}{" "}
      </AnimatePresence>{" "}
      <AnimatePresence>
        {" "}
        {selectedLoan && (
          <LoanDetailSheet
            loan={selectedLoan}
            transactions={transactions}
            onClose={() => setSelectedLoan(null)}
            onUpdate={(updated) => setSelectedLoan(updated)}
          />
        )}{" "}
      </AnimatePresence>{" "}
    </div>
  );
}
export function AddLoanSheet({
  onClose,
  personId,
}: {
  onClose: () => void;
  personId?: string;
}) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10));
  const [linkedAssetId, setLinkedAssetId] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [note, setNote] = useState("");
  const [repaymentType, setRepaymentType] = useState<"one-time" | "installments" | "standard-emi">("one-time");
  const [dueDate, setDueDate] = useState("");
  const [splitMethod, setSplitMethod] = useState<"months" | "amount">("months");
  const [tenureMonths, setTenureMonths] = useState("");
  const [emiAmount, setEmiAmount] = useState("");
  const [emiStartDate, setEmiStartDate] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [calculationType, setCalculationType] = useState<"reducing" | "flat">("reducing");
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  
  const [selectedCategory, setSelectedCategory] = useState<string>("");

  useEffect(() => {
    if (repaymentType === "installments") {
      const p = Number(amount) || 0;
      if (splitMethod === "months" && Number(tenureMonths) > 0) {
        setEmiAmount((p / Number(tenureMonths)).toFixed(2));
      } else if (splitMethod === "amount" && Number(emiAmount) > 0) {
        setTenureMonths(Math.ceil(p / Number(emiAmount)).toString());
      }
    }
  }, [amount, tenureMonths, emiAmount, splitMethod, repaymentType]);

  useEffect(() => {
    if (repaymentType === "standard-emi") {
      const p = Number(amount) || 0;
      const rStr = Number(interestRate) || 0;
      const t = Number(tenureMonths) || 0;
      if (p > 0 && rStr > 0 && t > 0) {
        if (calculationType === "reducing") {
          const r = rStr / 12 / 100;
          const emi = (p * r * Math.pow(1 + r, t)) / (Math.pow(1 + r, t) - 1);
          setEmiAmount(emi.toFixed(2));
        } else {
          const totalInterest = p * (rStr / 100) * (t / 12);
          const emi = (p + totalInterest) / t;
          setEmiAmount(emi.toFixed(2));
        }
      } else {
        setEmiAmount("");
      }
    }
  }, [amount, interestRate, tenureMonths, calculationType, repaymentType]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !date || !selectedCategory) return;
    
    let template: LoanTemplate = "flexible";
    if (repaymentType === "installments") template = "installment";
    if (repaymentType === "standard-emi") template = "emi";

    let endDateObj: Date | undefined;
    if (repaymentType === "one-time" && dueDate) {
      endDateObj = new Date(dueDate);
    } else if (Number(tenureMonths) > 0) {
      endDateObj = new Date(date);
      endDateObj.setMonth(endDateObj.getMonth() + Number(tenureMonths));
    }

    try {
      await LoanEngine.createLoan({
        personId,
        type: "received", // Always received for Debts
        name,
        template,
        principalAmount: Number(amount),
        interestRate: Number(interestRate) || 0,
        startDate: DateUtils.serializeLocalTimestamp(date),
        endDate: repaymentType !== "one-time" && endDateObj
          ? DateUtils.serializeLocalTimestamp(endDateObj.toISOString().slice(0, 16))
          : repaymentType === "one-time" && dueDate
            ? dueDate // YYYY-MM-DD
            : "",
        emiAmount: Number(emiAmount) > 0 ? Number(emiAmount) : undefined,
        durationMonths: Number(tenureMonths) > 0 ? Number(tenureMonths) : undefined,
        emiStartDate: (repaymentType === "installments" || repaymentType === "standard-emi") && emiStartDate
          ? DateUtils.serializeLocalTimestamp(emiStartDate)
          : undefined,
        notes: note,
        receiptUrl,
      }, undefined, categories.find(c => c.name === selectedCategory)?.id, selectedCategory);
      onClose();
    } catch (err: any) {
      console.error(err);
      toast(err.message || "An error occurred", "error");
    }
  };

  return (
    <>
      <SafeSheetLayout
        title="New Debt"
        onClose={onClose}
        isDragEnabled={true}
        footer={
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            form="add-loan-form"
            className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={!name || !amount || !date || !note || !selectedCategory}
          >
            Create Debt
          </motion.button>
        }
      >
        <form id="add-loan-form" onSubmit={handleSave} className="space-y-5 pb-4">
          <div className="space-y-1">
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block ml-1">
              Debt Name / Purpose
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-w-0 appearance-none p-4 bg-background border border-border rounded-2xl text-[16px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary placeholder:text-text-secondary/50 max-w-full"
              placeholder="e.g. Home Renovation"
            />
          </div>

          <div className="relative">
            <span className="absolute left-5 top-1/2 -translate-y-1/2 text-text-secondary font-bold text-xl">
              {getCurrencyConfig().symbol}
            </span>
            <input
              type="number"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full pl-11 pr-5 py-4 bg-background border border-border rounded-2xl text-2xl font-bold focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
              placeholder="0.00"
            />
          </div>

          <div className="mb-4">
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block ml-1">
              Settlement Plan
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setRepaymentType("one-time")}
                className={`py-2.5 rounded-xl text-[11px] sm:text-[13px] font-bold border transition-all px-1 ${repaymentType === "one-time" ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border text-text-secondary"}`}
              >
                One-Time
              </button>
              <button
                type="button"
                onClick={() => setRepaymentType("installments")}
                className={`py-2.5 rounded-xl text-[11px] sm:text-[13px] font-bold border transition-all px-1 ${repaymentType === "installments" ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border text-text-secondary"}`}
              >
                Installment
              </button>
              <button
                type="button"
                onClick={() => setRepaymentType("standard-emi")}
                className={`py-2.5 rounded-xl text-[11px] sm:text-[13px] font-bold border transition-all px-1 ${repaymentType === "standard-emi" ? "bg-primary border-primary text-primary-foreground" : "bg-background border-border text-text-secondary"}`}
              >
                Standard EMI
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 mb-4">
            <div>
              <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                Transaction Date
              </label>
              <input
                type="date"
                required
                max={DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)}
                value={date}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && val > DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)) return;
                  setDate(val);
                }}
                onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
              />
            </div>
            <div>
              <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                Transaction Label / Notes *
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What was this for?"
                className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
              />
            </div>

            <div className="mb-4">
              <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
                Category
              </FieldLabel>
              <select
                required
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
              >
                {categories.filter(c => !c.isArchived).sort((a,b)=>a.name.localeCompare(b.name)).map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-4">
            {repaymentType === "one-time" && (
              <div>
                <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                  className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                />
              </div>
            )}

            {repaymentType === "installments" && (
              <div className="space-y-4 bg-background/30 p-4 rounded-xl border border-border">
                <div className="flex space-x-4 mb-2">
                  <label className="flex items-center space-x-2 text-[14px]">
                    <input
                      type="radio"
                      checked={splitMethod === "months"}
                      onChange={() => setSplitMethod("months")}
                      className="accent-primary"
                    />
                    <span>Split by months</span>
                  </label>
                  <label className="flex items-center space-x-2 text-[14px]">
                    <input
                      type="radio"
                      checked={splitMethod === "amount"}
                      onChange={() => setSplitMethod("amount")}
                      className="accent-primary"
                    />
                    <span>Split by monthly amount</span>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      Months
                    </label>
                    <input
                      type="number"
                      required
                      value={tenureMonths}
                      onChange={(e) => setTenureMonths(e.target.value)}
                      readOnly={splitMethod === "amount"}
                      className={`w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] ${splitMethod === "amount" ? "opacity-50" : ""} max-w-full`}
                      placeholder="e.g. 12"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      Monthly EMI
                    </label>
                    <input
                      type="number"
                      required
                      value={emiAmount}
                      onChange={(e) => setEmiAmount(e.target.value)}
                      readOnly={splitMethod === "months"}
                      className={`w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] ${splitMethod === "months" ? "opacity-50" : ""} max-w-full`}
                      placeholder={`${getCurrencyConfig().symbol} 0.00`}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                    EMI Start Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={emiStartDate}
                    onChange={(e) => setEmiStartDate(e.target.value)}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />
                </div>
              </div>
            )}

            {repaymentType === "standard-emi" && (
              <div className="space-y-4 bg-background/30 p-4 rounded-xl border border-border">
                <div className="flex space-x-4 mb-2">
                  <label className="flex items-center space-x-2 text-[14px]">
                    <input
                      type="radio"
                      checked={calculationType === "reducing"}
                      onChange={() => setCalculationType("reducing")}
                      className="accent-primary"
                    />
                    <span>Reducing Balance</span>
                  </label>
                  <label className="flex items-center space-x-2 text-[14px]">
                    <input
                      type="radio"
                      checked={calculationType === "flat"}
                      onChange={() => setCalculationType("flat")}
                      className="accent-primary"
                    />
                    <span>Flat Interest</span>
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      Interest Rate (%)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={interestRate}
                      onChange={(e) => setInterestRate(e.target.value)}
                      className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                      placeholder="e.g. 12.5"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      Tenure (Months)
                    </label>
                    <input
                      type="number"
                      required
                      value={tenureMonths}
                      onChange={(e) => setTenureMonths(e.target.value)}
                      className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                      placeholder="e.g. 12"
                    />
                  </div>
                </div>
                {emiAmount && (
                  <div className="pt-2 border-t border-border/50 flex justify-between items-center">
                    <span className="text-[14px] text-text-secondary">
                      Calculated EMI:
                    </span>
                    <span className="text-[16px] font-bold text-text-primary">
                      {getCurrencyConfig().symbol}{emiAmount}
                    </span>
                  </div>
                )}
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                    EMI Start Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={emiStartDate}
                    onChange={(e) => setEmiStartDate(e.target.value)}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />
                </div>
              </div>
            )}
            <div className="space-y-1 pt-2">
              <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block ml-1 mb-2">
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
    </>
  );
}
export function LoanDetailSheet({
  loan: initialLoan,
  transactions,
  onClose,
  onUpdate,
}: {
  loan: Loan;
  transactions: Transaction[];
  onClose: () => void;
  onUpdate?: (loan: Loan) => void;
}) {
  const navigate = useNavigate();
  const { toast } = useToast();
  
  // Use live query so when loan is updated (e.g. marked as closed), UI updates instantly
  const liveLoan = useLiveQuery(() => db.loans.get(initialLoan.id!), [initialLoan.id]);
  const loan = liveLoan && (liveLoan.updatedAt || 0) > (initialLoan.updatedAt || 0) ? liveLoan : initialLoan;

  const displayContext = useTransactionDisplayContext();
  const [activeTab, setActiveTab] = useState<"overview" | "schedule" | "documents">("overview");

  const loanTxs = useMemo(
    () =>
      LoanEngine.getLoanTransactions(loan.id!, transactions).sort(
        (a, b) => b.createdAt - a.createdAt,
      ),
    [transactions, loan.id],
  );
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10));
  const [paymentType, setPaymentType] = useState<"loan_payment" | "interest">(
    "loan_payment",
  );
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10));
  const [note, setNote] = useState("");
  const [accountId, setAccountId] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const [allocationStrategy, setAllocationStrategy] = useState<
    "interest_then_principal" | "interest_only" | "principal_only" | "custom"
  >("interest_then_principal");
  const [customPrincipal, setCustomPrincipal] = useState("");
  const [customInterest, setCustomInterest] = useState("");
  /* Total Interest Added to Loan */ const totalInterestAdded = loanTxs
    .filter((t) => t.type === "interest")
    .reduce((acc, t) => acc + t.amount, 0);
  /* Total Interest Paid */ const totalInterestPaid = loanTxs
    .filter((t) => t.type === "loan_payment" || t.type === "refund")
    .reduce((acc, t) => acc + (t.interestAmount || 0), 0);
  /* Total Principal Paid */ const totalPrincipalPaid =
    LoanEngine.calculatePrincipalPaid(loan, transactions);
  const outstandingPrincipal = Math.max(
    0,
    loan.principalAmount - totalPrincipalPaid,
  );
  const outstandingInterest = Math.max(
    0,
    totalInterestAdded - totalInterestPaid,
  );
  const outstanding = LoanEngine.calculateOutstanding(loan, transactions);
  const suggestion = useMemo(
    () => LoanEngine.calculateNextPayment(loan, transactions),
    [loan, transactions],
  );
  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(paymentAmount);
    if (!amt || isNaN(amt) || !paymentDate) return;
    /* removed account validation */ try {
      if (paymentType === "interest") {
        await LoanEngine.addInterestCharge(loan, {
          amount: amt,
          date: DateUtils.serializeLocalTimestamp(paymentDate),
          note: "Interest Charge",
        });
      } else {
        let allocatedInterest = 0;
        let allocatedPrincipal = 0;
        if (allocationStrategy === "interest_then_principal") {
          allocatedInterest = Math.min(amt, outstandingInterest);
          allocatedPrincipal = Math.max(0, amt - allocatedInterest);
        } else if (allocationStrategy === "interest_only") {
          allocatedInterest = amt;
          allocatedPrincipal = 0;
        } else if (allocationStrategy === "principal_only") {
          allocatedPrincipal = amt;
          allocatedInterest = 0;
        } else if (allocationStrategy === "custom") {
          allocatedPrincipal = Number(customPrincipal) || 0;
          allocatedInterest = Number(customInterest) || 0;
          if (allocatedPrincipal + allocatedInterest !== amt) {
            toast("Custom allocation must sum up to total payment amount.", "error");
            return;
          }
        }
        await LoanEngine.addPayment(loan, {
          amount: amt,
          accountId: accountId || undefined,
          date: DateUtils.serializeLocalTimestamp(paymentDate),
          principalAmount: allocatedPrincipal,
          interestAmount: allocatedInterest,
          note: paymentNote,
          categoryId: categories.find((c) => c.name === selectedCategory)?.id,
          categoryName: selectedCategory,
        });
      }
      setIsAddingPayment(false);
      setPaymentAmount("");
    } catch (err: any) {
      console.error(err);
      toast(err.message || "An error occurred", "error");
    }
  };
  const handleCloseLoan = async () => {
    if (window.confirm("Are you sure you want to close this debt?")) {
      await db.loans.update(loan.id!, {
        status: "closed",
        updatedAt: Date.now(),
      });
      const updated = await db.loans.get(loan.id!);
      if (updated && onUpdate) {
        onUpdate(updated);
      }
      if (typeof toast === 'function') {
        toast("Debt has been closed", "success");
      }
    }
  };
  const handleDeleteLoan = async () => {
    if (
      window.confirm(
        "Are you sure you want to DELETE this loan and all associated transactions? This cannot be undone.",
      )
    ) {
      try {
        /* Find all transactions */ const txs = await db.transactions
          .where({ loanId: loan.id })
          .toArray();
        for (const tx of txs) {
          await TransactionEngine.delete(tx.id); /* Soft delete transactions */
        }
        await db.loans.update(loan.id!, { status: "closed" });
        /* Keep it around or actually delete? */ /* Let's actually delete the loan */ await db.loans.delete(
          loan.id!,
        );
        onClose();
      } catch (err: any) {
        toast.error(err.message);
      }
    }
  };
  return (
    <>
      {" "}
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        customHeader={
          <div className="flex-none flex items-start justify-between pt-5 px-4 pb-4 border-b border-border/50 bg-surface z-10 sticky top-0">
            <div>
              <div className="flex items-center space-x-2 mb-2">
                <span className="px-1.5 py-0.5 bg-background border border-border text-text-primary rounded text-[9px] font-bold uppercase tracking-wider">
                  {loan.template.replace("_", " ")}
                </span>
                {loan.status === "closed" && (
                  <span className="px-1.5 py-0.5 bg-text-secondary/20 text-text-secondary rounded text-[9px] font-bold uppercase tracking-wider">
                    Closed
                  </span>
                )}
              </div>
              <h2 className="text-[22px] font-bold text-text-primary leading-tight mb-1">
                {loan.name}
              </h2>
              <span className="text-text-secondary text-[12px] flex items-center mt-1">
                <Calendar size={12} className="mr-1.5" />
                {new Date(loan.createdAt).toLocaleDateString(undefined, {
                  month: "short",
                  year: "numeric",
                })}
              </span>
              <span className="text-[11px] font-medium text-text-secondary mt-1 block uppercase tracking-wider">
                {loan.type === "given" ? "Lent Money" : "Borrowed Money"}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 -mr-2 text-text-secondary hover:text-text-primary hover:bg-background rounded-full transition-colors self-start shrink-0"
            >
              <X size={24} />
            </button>
          </div>
        }
      >
        <div className="space-y-5">
            <div className="bg-background rounded-3xl p-5 border border-border/50 shadow-sm">
              {" "}
              <div className="mb-4">
                {" "}
                <p className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-1">
                  Outstanding Balance
                </p>{" "}
                <p
                  className={`text-2xl font-black tracking-tight leading-none truncate ${outstanding <= 0 ? "text-success" : "text-text-primary"}`}
                >
                  {" "}
                  {formatCurrency(outstanding)}{" "}
                </p>{" "}
              </div>{" "}
              <div className="space-y-3 pt-4 border-t border-border/50">
                {" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest">
                    Principal
                  </span>{" "}
                  <span className="text-[15px] font-semibold text-text-primary truncate ml-4">
                    {formatCurrency(outstandingPrincipal)}
                  </span>{" "}
                </div>{" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest">
                    Interest
                  </span>{" "}
                  <span className="text-[15px] font-semibold text-text-primary truncate ml-4">
                    {formatCurrency(outstandingInterest)}
                  </span>{" "}
                </div>{" "}
              </div>{" "}
            </div>{" "}
            {loan.isArchived ? (
              <div className="grid grid-cols-1 gap-3 mt-4">
                <button
                  onClick={async () => {
                    if (window.confirm("Are you sure you want to restore this debt? It will be moved back to active Debts.")) {
                      try {
                        await db.loans.update(loan.id!, { isArchived: false });
                        toast.success("Debt restored successfully");
                        onClose();
                      } catch (err: any) {
                        toast.error(err.message);
                      }
                    }
                  }}
                  className="flex flex-col items-center justify-center p-4 bg-surface border border-border text-text-primary rounded-[20px] font-bold transition-transform active:scale-95"
                >
                  <ArchiveRestore size={24} className="mb-1 text-primary" />
                  Restore Debt
                </button>
              </div>
            ) : loan.status === "active" ? (
              <div className="grid grid-cols-2 gap-3 mt-4">
                {" "}
                <button
                  onClick={() => {
                    setPaymentType("loan_payment");
                    setPaymentAmount("");
                    setIsAddingPayment(true);
                  }}
                  className="flex flex-col items-center justify-center p-4 bg-success-bg text-success rounded-[20px] font-bold transition-transform active:scale-95"
                >
                  {" "}
                  <ArrowDownRight size={24} className="mb-1" />{" "}
                  {loan.type === "given"
                    ? "Receive Payment"
                    : "Make Payment"}{" "}
                </button>{" "}
                <button
                  onClick={() => {
                    setPaymentType("interest");
                    setPaymentAmount("");
                    setIsAddingPayment(true);
                  }}
                  className="flex flex-col items-center justify-center p-4 bg-surface border border-border text-text-primary rounded-[20px] font-bold transition-transform active:scale-95"
                >
                  {" "}
                  <ArrowUpRight size={24} className="mb-1 text-danger" /> Add
                  Interest{" "}
                </button>{" "}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 mt-4">
                <button
                  onClick={async () => {
                    if (window.confirm("Are you sure you want to archive this debt? It will be moved to Archived Accounts.")) {
                      try {
                        await db.loans.update(loan.id!, { isArchived: true });
                        toast.success("Debt archived successfully");
                        onClose();
                      } catch (err: any) {
                        toast.error(err.message);
                      }
                    }
                  }}
                  className="flex flex-col items-center justify-center p-4 bg-surface border border-border text-text-primary rounded-[20px] font-bold transition-transform active:scale-95"
                >
                  <Archive size={24} className="mb-1 text-text-secondary" />
                  Archive Debt
                </button>
              </div>
            )}{" "}
          </div>{" "}
          <div className="space-y-5 pb-6">
            {" "}
            <section>
              {" "}
              <h3 className="text-[18px] font-bold text-text-primary mb-4">
                Loan Details
              </h3>{" "}
              <div className="bg-surface rounded-2xl p-4 border border-border/50 space-y-4">
                {" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-[14px] text-text-secondary flex items-center">
                    <Activity size={16} className="mr-2" /> Initial Principal
                  </span>{" "}
                  <span className="text-[15px] font-semibold text-text-primary">
                    {formatCurrency(loan.principalAmount)}
                  </span>{" "}
                </div>{" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-[14px] text-text-secondary flex items-center">
                    <Activity size={16} className="mr-2" /> Interest Rate
                  </span>{" "}
                  <span className="text-[15px] font-semibold text-text-primary">
                    {loan.interestRate}%{" "}
                    {loan.template === "monthly_interest" ? "p.m." : "p.a."}
                  </span>{" "}
                </div>{" "}
                <div className="flex justify-between items-center">
                  {" "}
                  <span className="text-[14px] text-text-secondary flex items-center">
                    <Clock size={16} className="mr-2" /> Started On
                  </span>{" "}
                  <span className="text-[15px] font-semibold text-text-primary">
                    {DateUtils.formatDateOnly(loan.startDate)}
                  </span>{" "}
                </div>{" "}
                {loan.endDate && (
                  <div className="flex justify-between items-center">
                    {" "}
                    <span className="text-[14px] text-text-secondary flex items-center">
                      <CheckCircle2 size={16} className="mr-2" /> Ends On
                    </span>{" "}
                    <span className="text-[15px] font-semibold text-text-primary">
                      {DateUtils.formatDateOnly(loan.endDate)}
                    </span>{" "}
                  </div>
                )}{" "}
                {loan.durationMonths && (
                  <div className="flex justify-between items-center">
                    {" "}
                    <span className="text-[14px] text-text-secondary flex items-center">
                      <Clock size={16} className="mr-2" /> Duration
                    </span>{" "}
                    <span className="text-[15px] font-semibold text-text-primary">
                      {loan.durationMonths} Months
                    </span>{" "}
                  </div>
                )}{" "}
                {loan.emiAmount && (
                  <div className="flex justify-between items-center">
                    {" "}
                    <span className="text-[14px] text-text-secondary flex items-center">
                      <Landmark size={16} className="mr-2" /> EMI Amount
                    </span>{" "}
                    <span className="text-[15px] font-semibold text-text-primary">
                      {formatCurrency(loan.emiAmount)}
                    </span>{" "}
                  </div>
                )}{" "}
                {loan.receiptUrl && (
                  <div className="pt-2">
                    <ReceiptViewer receiptUrl={loan.receiptUrl} />
                  </div>
                )}{" "}
                {loan.notes && (
                  <div className="pt-2">
                    {" "}
                    <span className="text-[14px] text-text-secondary flex items-center mb-2">
                      <FileText size={16} className="mr-2" /> Notes
                    </span>{" "}
                    <p className="text-[14px] text-text-primary bg-background p-3 rounded-xl border border-border/50">
                      {loan.notes}
                    </p>{" "}
                  </div>
                )}{" "}
              </div>{" "}
            </section>{" "}
            <section>
              {" "}
              <h3 className="text-[18px] font-bold text-text-primary mb-4">
                Transaction History
              </h3>{" "}
              <div className="space-y-3">
                {" "}
                {loanTxs.length === 0 ? (
                  <div className="text-center py-6 text-text-secondary">
                    No transactions yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {" "}
                    {loanTxs.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between p-4 bg-surface rounded-2xl border border-border/50 relative group"
                      >
                        {" "}
                        <div className="absolute right-4 top-4 flex space-x-2 opacity-0 group-hover:opacity-100 transition-opacity bg-surface pl-2">
                          {" "}
                          <button
                            onClick={() => {
                              onClose();
                              setTimeout(() => navigate(`/edit/${tx.id}`), 100);
                            }}
                            className="p-1.5 bg-background text-text-secondary rounded-lg border border-border hover:text-primary"
                          >
                            <Edit2 size={14} />
                          </button>{" "}
                          <button
                            onClick={async () => {
                              if (window.confirm("Delete this transaction?")) {
                                await TransactionEngine.delete(tx.id!);
                              }
                            }}
                            className="p-1.5 bg-background text-text-secondary rounded-lg border border-border hover:text-danger"
                          >
                            <Trash2 size={14} />
                          </button>{" "}
                        </div>{" "}
                        <div className="flex items-center">
                          <TransactionDisplayIcon 
                            category={tx.category} 
                            subcategory={tx.note} 
                            transactionType={tx.type}
                            className="w-10 h-10 rounded-full mr-3"
                          />
                          <div>
                            {" "}
                            <p className="text-[15px] font-bold text-text-primary">
                              {resolveTransactionDisplay(tx, displayContext).primaryLabel}
                            </p>
                            <p className="text-[12px] text-text-secondary">
                              {resolveTransactionDisplay(tx, displayContext).secondaryLabel || DateUtils.formatDateOnly(tx.date)}
                            </p>
                            {(tx.type === "loan_payment" ||
                              tx.type === "refund") && (
                              <p className="text-[11px] text-text-secondary mt-0.5">
                                {" "}
                                Prin: {formatCurrency(
                                  tx.principalAmount || 0,
                                )}{" "}
                                | Int:{" "}
                                {formatCurrency(tx.interestAmount || 0)}{" "}
                              </p>
                            )}{" "}
                          </div>{" "}
                        </div>{" "}
                        <span
                          className={`text-[16px] font-bold ${tx.type === "interest" || tx.type === "loan_given" ? "text-danger" : "text-success"}`}
                        >
                          {" "}
                          {tx.type === "interest" || tx.type === "loan_given"
                            ? "+"
                            : "-"}
                          {formatCurrency(tx.amount)}{" "}
                        </span>{" "}
                      </div>
                    ))}{" "}
                  </div>
                )}{" "}
              </div>{" "}
            </section>{" "}
            <div className="pt-8 pb-12 flex space-x-3">
              {" "}
              {loan.status === "active" && (
                <button
                  onClick={handleCloseLoan}
                  className="flex-1 py-4 bg-surface border border-border text-text-primary rounded-2xl text-[16px] font-bold active:scale-95 transition-transform"
                >
                  {" "}
                  Close Loan{" "}
                </button>
              )}{" "}
              <button
                onClick={handleDeleteLoan}
                className="flex-1 py-4 bg-danger-bg text-danger rounded-2xl text-[16px] font-bold active:scale-95 transition-transform"
              >
                {" "}
                Delete Loan{" "}
              </button>{" "}
            </div>{" "}
        </div>
      </SafeSheetLayout>
      {/* Add Payment/Interest Modal */}{" "}
      <AnimatePresence>
        {" "}
        {isAddingPayment && (
          <>
            {" "}
            <SafeSheetLayout
              title={paymentType === "loan_payment" ? "Add Payment" : "Add Interest Charge"}
              onClose={() => setIsAddingPayment(false)}
              isDragEnabled={true}
              footer={
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  form="add-payment-form"
                  disabled={!paymentAmount || !paymentDate || !paymentNote || (paymentType === 'loan_payment' && !selectedCategory)}
                  className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {paymentType === "loan_payment" ? "Record Payment" : "Add Charge"}
                </motion.button>
              }
            >
              <form id="add-payment-form" onSubmit={handleAddPayment} className="space-y-4 p-6">
                {" "}
                {paymentType === "loan_payment" && (
                  <div
                    className="bg-primary/10 p-4 rounded-2xl mb-4 border border-primary/20 flex justify-between items-center cursor-pointer"
                    onClick={() =>
                      setPaymentAmount(suggestion.amount.toString())
                    }
                  >
                    {" "}
                    <div>
                      {" "}
                      <p className="text-[13px] font-semibold text-primary/80">
                        Suggested: {suggestion.label}
                      </p>{" "}
                      <p className="text-[18px] font-bold text-primary">
                        {formatCurrency(suggestion.amount)}
                      </p>{" "}
                    </div>{" "}
                    <span className="text-[13px] font-bold text-primary bg-primary/20 px-3 py-1 rounded-full">
                      Use
                    </span>{" "}
                  </div>
                )}{" "}
                <div className="relative">
                  {" "}
                  <span className="absolute left-5 top-1/2 -translate-y-1/2 text-text-secondary font-bold text-xl">
                    {getCurrencyConfig().symbol}
                  </span>{" "}
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    className="w-full pl-10 pr-5 py-4 bg-background border border-border rounded-2xl text-[20px] font-black focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                    placeholder="0"
                  />{" "}
                </div>{" "}
                {paymentType === "loan_payment" && (
                  <div className="relative">
                    {" "}
                    <select
                      value={accountId}
                      onChange={(e) => setAccountId(e.target.value)}
                      required
                      className="w-full px-5 py-4 bg-background border border-border rounded-2xl text-[16px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary appearance-none"
                    >
                      {" "}
                      <option value="" disabled>
                        Select Account
                      </option>{" "}
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatCurrency(a.balance || 0)})
                        </option>
                      ))}{" "}
                    </select>{" "}
                  </div>
                )}{" "}
                {paymentType === "loan_payment" && (
                  <div className="space-y-2">
                    {" "}
                    <label className="text-[13px] font-semibold text-text-secondary">
                      Allocation Strategy
                    </label>{" "}
                    <select
                      value={allocationStrategy}
                      onChange={(e: any) =>
                        setAllocationStrategy(e.target.value)
                      }
                      className="w-full min-w-0 appearance-none p-4 bg-background border border-border rounded-2xl text-[15px] font-medium text-text-primary focus:outline-none max-w-full"
                    >
                      {" "}
                      <option value="interest_then_principal">
                        Interest first, then Principal
                      </option>{" "}
                      <option value="principal_only">Principal Only</option>{" "}
                      <option value="interest_only">Interest Only</option>{" "}
                      <option value="custom">Custom Allocation</option>{" "}
                    </select>{" "}
                  </div>
                )}{" "}
                {paymentType === "loan_payment" &&
                  allocationStrategy === "custom" && (
                    <div className="grid grid-cols-2 gap-3">
                      {" "}
                      <div>
                        {" "}
                        <label className="text-[12px] font-semibold text-text-secondary">
                          Principal
                        </label>{" "}
                        <input
                          type="number"
                          required
                          value={customPrincipal}
                          onChange={(e) => setCustomPrincipal(e.target.value)}
                          className="w-full p-3 bg-background border border-border rounded-xl text-[15px] font-bold text-text-primary"
                          placeholder="0"
                        />{" "}
                      </div>{" "}
                      <div>
                        {" "}
                        <label className="text-[12px] font-semibold text-text-secondary">
                          Interest
                        </label>{" "}
                        <input
                          type="number"
                          required
                          value={customInterest}
                          onChange={(e) => setCustomInterest(e.target.value)}
                          className="w-full p-3 bg-background border border-border rounded-xl text-[15px] font-bold text-text-primary"
                          placeholder="0"
                        />{" "}
                      </div>{" "}
                    </div>
                  )}{" "}

                <div className="space-y-1">
                  <label className="text-[13px] font-semibold text-text-secondary ml-1">
                    Transaction Label / Notes *
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Payment description"
                    className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  />
                </div>

                <div className="space-y-1">
                  {" "}
                  <label className="text-[13px] font-semibold text-text-secondary ml-1">
                    Date
                  </label>{" "}
                  <input
                    type="date"
                    required
                    max={DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)}
                    value={paymentDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && val > DateUtils.getLocalDatetimeInput(new Date().toISOString()).slice(0, 10)) return;
                      setPaymentDate(val);
                    }}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="w-full min-w-0 appearance-none p-4 bg-background border border-border rounded-2xl text-[16px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary max-w-full"
                  />{" "}
                </div>{" "}
                {paymentType === "loan_payment" && (
                  <div className="mb-4">
                    <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
                      Category
                    </FieldLabel>
                    <select
                      required
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                    >
                      <option value="">Select a category</option>
                      {categories.filter(c => !c.isArchived).sort((a,b)=>a.name.localeCompare(b.name)).map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </form>
            </SafeSheetLayout>
          </>
        )}{" "}
      </AnimatePresence>{" "}
    </>
  );
}
