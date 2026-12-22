import { useToast } from "@/src/features/core/context/ToastContext";
import React, { useState, useMemo, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Camera,
  ChevronLeft,
  Calendar,
  Plus,
  Landmark,
  ArrowDownRight,
  Clock,
  FileText,
  CheckCircle2,
  X,
  ChevronRight,
  Activity,
  Edit2,
  Trash2,
  Archive,
  ArchiveRestore,
  ShieldAlert,
  AlertCircle,
  XCircle,
  SkipForward,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { motion, AnimatePresence } from "motion/react";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { db } from "@/src/features/core/db/db";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { LoanEngine } from "@/src/features/loans/utils/loans";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { EventBus } from "@/src/features/core/services/EventBus";
import { getLocalTodayDate, isFutureDate } from "@/src/features/core/utils/date-policy";
import {
  Loan,
  LoanTemplate,
  DebtRepayment,
  CreditorType,
  UnifiedRepaymentType,
  EmiMethod,
  RepaymentKind,
} from "@/src/features/core/types/types";
import {
  buildEmiInstallments,
  checkHistoricalEditSafety,
} from "@/src/features/core/utils/RepaymentEngine";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { CategorySelect } from "@/src/features/categories/components/CategorySelect";

const CREDITOR_TYPE_LABELS: Record<CreditorType, string> = {
  bank: "Bank",
  credit_card: "Credit Card",
  institution: "Financial Institution",
  individual: "Individual",
  other: "Other",
};

const REPAYMENT_MODE_LABELS: Record<UnifiedRepaymentType, string> = {
  "one-time": "One-Time",
  emi: "EMI",
  interest: "Interest",
};

function resolveLoanMode(loan: Loan): UnifiedRepaymentType {
  if (loan.repaymentType) return loan.repaymentType;
  if (loan.template === "monthly_interest") return "interest";
  if (loan.template === "emi" || loan.template === "installment") return "emi";
  return "one-time";
}

export function LoansList() {
  const navigate = useNavigate();
  const loans =
    useLiveQuery(() =>
      db.loans
        .orderBy("createdAt")
        .reverse()
        .filter((l) => !l.isDeleted && !l.isArchived)
        .toArray(),
    ) || [];
  const debtRepayments =
    useLiveQuery(() =>
      db.debtRepayments.filter((r) => !r.isDeleted).toArray(),
    ) || [];

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingLoan, setEditingLoan] = useState<Loan | null>(null);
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

  const totalOutstandingDebt = useMemo(
    () =>
      loans
        .filter((l) => l.status !== "cancelled" && !l.isArchived)
        .reduce(
          (acc, loan) =>
            acc + LoanEngine.calculateOutstanding(loan, debtRepayments),
          0,
        ),
    [loans, debtRepayments],
  );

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
              onClick={() => {
                setEditingLoan(null);
                setIsAddOpen(true);
              }}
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
            <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mb-5 text-text-secondary shadow-sm border border-border">
              <Landmark size={36} strokeWidth={1.5} />
            </div>
            <h3 className="text-[19px] font-bold text-text-primary mb-2">
              No Active Debts
            </h3>
            <p className="text-[15px] text-text-secondary max-w-[260px] leading-relaxed mb-8">
              Track loans, credit cards, EMIs, and interest-only debts
              independently from daily transactions.
            </p>
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                setEditingLoan(null);
                setIsAddOpen(true);
              }}
              className="px-6 py-3.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[15px] shadow-sm transition-all flex items-center"
            >
              <Plus size={20} className="mr-2" /> New Debt
            </motion.button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-surface border border-border rounded-[28px] p-5 shadow-sm relative overflow-hidden flex flex-col items-center justify-center">
              <h3 className="text-text-secondary text-sm font-medium mb-1">
                Total Outstanding Debt
              </h3>
              <p className="text-3xl font-bold text-text-primary">
                {formatCurrency(totalOutstandingDebt)}
              </p>
            </div>

            {loans.map((loan, idx) => {
              const analysis = LoanEngine.analyze(loan, debtRepayments);
              const mode = resolveLoanMode(loan);
              return (
                <div
                  key={`${loan.id || "loan"}-${idx}`}
                  onClick={() => setSelectedLoan(loan)}
                  className="bg-surface border border-border rounded-[28px] p-5 cursor-pointer active:scale-[0.98] transition-transform shadow-sm relative overflow-hidden"
                >
                  <div className="absolute top-0 left-0 w-full h-1 bg-surface">
                    <div
                      className="h-full bg-brand-gradient rounded-r-full"
                      style={{ width: `${analysis.progressPercent}%` }}
                    />
                  </div>
                  <div className="flex justify-between items-start mb-4 gap-3">
                    <div className="min-w-0">
                      <h3 className="text-[19px] font-bold text-text-primary leading-tight truncate">
                        {loan.name}
                      </h3>
                      <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                        <span className="text-[11px] font-bold text-text-secondary uppercase bg-background px-2 py-0.5 rounded-md border border-border/50">
                          {REPAYMENT_MODE_LABELS[mode]}
                        </span>
                        {loan.creditorType && (
                          <span className="text-[11px] font-medium text-text-secondary bg-background px-2 py-0.5 rounded-md border border-border/50">
                            {CREDITOR_TYPE_LABELS[loan.creditorType]}
                          </span>
                        )}
                        {(loan.status === "closed" || analysis.isSettled) && (
                          <span className="text-[12px] font-bold text-success flex items-center">
                            <CheckCircle2 size={14} className="mr-1" /> Closed
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-0.5">
                        Outstanding
                      </p>
                      <p
                        className={`text-[20px] font-bold tracking-tight ${
                          analysis.outstandingPrincipal <= 0.01
                            ? "text-success"
                            : "text-text-primary"
                        }`}
                      >
                        {formatCurrency(analysis.outstandingPrincipal)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[13px] text-text-secondary bg-background/50 p-3 rounded-2xl border border-border/30">
                    <div className="flex items-center">
                      <Clock size={15} className="mr-2 opacity-70" />
                      <span>
                        {DateUtils.formatDateOnly(loan.startDate, {
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                      {(loan.dueDate || loan.endDate) && (
                        <>
                          <ChevronRight size={14} className="mx-1 opacity-50" />
                          <span>
                            {DateUtils.formatDateOnly(
                              (loan.dueDate || loan.endDate)!,
                              { month: "short", year: "numeric" },
                            )}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="font-semibold text-primary">
                      {mode === "interest"
                        ? `${loan.monthlyInterestRate ?? loan.interestRate ?? 0}%/mo · ${formatCurrency(analysis.monthlyInterestDue)}`
                        : mode === "emi" && loan.emiAmount
                          ? `${formatCurrency(loan.emiAmount)}/mo`
                          : loan.interestRate
                            ? `${loan.interestRate}%`
                            : "No interest"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <AnimatePresence>
        {isAddOpen && (
          <AddLoanSheet
            editingLoan={editingLoan ?? undefined}
            onClose={() => {
              setIsAddOpen(false);
              setEditingLoan(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedLoan && (
          <LoanDetailSheet
            loan={selectedLoan}
            repayments={debtRepayments}
            onClose={() => setSelectedLoan(null)}
            onUpdate={(updated) => setSelectedLoan(updated)}
            onEdit={() => {
              const target = selectedLoan;
              setSelectedLoan(null);
              setEditingLoan(target);
              setIsAddOpen(true);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export function AddLoanSheet({
  onClose,
  personId,
  editingLoan,
}: {
  onClose: () => void;
  personId?: string;
  editingLoan?: Loan;
}) {
  const { toast } = useToast();

  const existingReps =
    useLiveQuery(
      () =>
        editingLoan?.id
          ? db.debtRepayments
              .where("loanId")
              .equals(editingLoan.id)
              .filter((r) => !r.isDeleted)
              .toArray()
          : [],
      [editingLoan?.id],
    ) || [];

  const editSafety = useMemo(
    () => checkHistoricalEditSafety(existingReps),
    [existingReps],
  );

  const [name, setName] = useState(editingLoan?.name || "");
  const [creditorName, setCreditorName] = useState(
    editingLoan?.creditorName || "",
  );
  const [creditorType, setCreditorType] = useState<CreditorType>(
    editingLoan?.creditorType || "bank",
  );
  const [amount, setAmount] = useState(
    editingLoan ? editingLoan.principalAmount.toString() : "",
  );
  const [date, setDate] = useState(() =>
    editingLoan
      ? DateUtils.getCalendarDate(editingLoan.startDate)
      : DateUtils.todayCalendarDate(),
  );
  const [repaymentType, setRepaymentType] = useState<UnifiedRepaymentType>(() =>
    editingLoan ? resolveLoanMode(editingLoan) : "one-time",
  );
  const [dueDate, setDueDate] = useState(() =>
    editingLoan?.dueDate || editingLoan?.endDate
      ? DateUtils.getCalendarDate((editingLoan.dueDate || editingLoan.endDate)!)
      : "",
  );
  const [emiMethod, setEmiMethod] = useState<EmiMethod>(
    editingLoan?.emiMethod || "installment_count",
  );
  const [tenureMonths, setTenureMonths] = useState(
    editingLoan?.durationMonths?.toString() || "12",
  );
  const [emiAmount, setEmiAmount] = useState(
    editingLoan?.emiAmount?.toString() || "",
  );
  const [emiStartDate, setEmiStartDate] = useState(() =>
    editingLoan?.emiStartDate
      ? DateUtils.getCalendarDate(editingLoan.emiStartDate)
      : "",
  );
  const [monthlyInterestRate, setMonthlyInterestRate] = useState(() =>
    editingLoan
      ? (
          editingLoan.monthlyInterestRate ??
          editingLoan.interestRate ??
          2
        ).toString()
      : "2",
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(
    editingLoan?.category || "",
  );
  const [note, setNote] = useState(editingLoan?.notes || "");
  const [receiptUrl, setReceiptUrl] = useState(editingLoan?.receiptUrl || "");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);

  const emiPreview = useMemo(() => {
    const p = Number(amount) || 0;
    if (repaymentType !== "emi" || p <= 0) return [];
    return buildEmiInstallments(p, {
      emiMethod,
      tenureMonths: Number(tenureMonths) || 1,
      emiAmount: Number(emiAmount) || 0,
      startDate: date,
      emiStartDate: emiStartDate || date,
    });
  }, [amount, repaymentType, emiMethod, tenureMonths, emiAmount, date, emiStartDate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amount);
    if (!name.trim() || !parsedAmount || parsedAmount <= 0 || !date) {
      toast("Please fill required fields with valid values", "error");
      return;
    }
    if (isFutureDate(date)) {
      toast("Future start dates are not allowed", "error");
      return;
    }

    const template: LoanTemplate =
      repaymentType === "interest"
        ? "monthly_interest"
        : repaymentType === "emi"
          ? "emi"
          : "flexible";

    const resolvedTenure =
      repaymentType === "emi"
        ? emiMethod === "fixed_emi"
          ? emiPreview.length
          : Math.max(1, Number(tenureMonths) || 1)
        : undefined;
    const resolvedEmiAmount =
      repaymentType === "emi"
        ? emiMethod === "fixed_emi"
          ? Number(emiAmount) || 0
          : emiPreview[0]?.targetAmount
        : undefined;

    const computedEndDate =
      repaymentType === "one-time" && dueDate
        ? dueDate
        : repaymentType === "emi" && emiPreview.length > 0
          ? emiPreview[emiPreview.length - 1].date
          : undefined;

    try {
      const payload = {
        personId,
        type: "received" as const,
        name: name.trim(),
        creditorName: creditorName.trim() || undefined,
        creditorType,
        template,
        repaymentType,
        emiMethod: repaymentType === "emi" ? emiMethod : undefined,
        principalAmount: parsedAmount,
        interestRate:
          repaymentType === "interest" ? Number(monthlyInterestRate) || 0 : 0,
        monthlyInterestRate:
          repaymentType === "interest"
            ? Number(monthlyInterestRate) || 0
            : undefined,
        startDate: date,
        dueDate: repaymentType === "one-time" && dueDate ? dueDate : undefined,
        endDate: computedEndDate,
        emiAmount: resolvedEmiAmount,
        durationMonths: resolvedTenure,
        emiStartDate:
          repaymentType === "emi" ? emiStartDate || date : undefined,
        category: selectedCategory || undefined,
        notes: note.trim() || undefined,
        receiptUrl: receiptUrl || undefined,
      };

      if (editingLoan?.id) {
        await TransactionLifecycleService.edit({
          module: "debts",
          recordId: editingLoan.id,
          recordType: "debt",
          updates: payload,
        });
        toast("Debt updated", "success");
      } else {
        await LoanEngine.createLoan(payload);
        toast("Debt saved (independent from daily Transactions)", "success");
      }
      onClose();
    } catch (err: any) {
      console.error(err);
      toast(err.message || "An error occurred", "error");
    }
  };

  return (
    <>
      <SafeSheetLayout
        title={editingLoan ? "Edit Debt" : "New Debt"}
        onClose={onClose}
        isDragEnabled={true}
        footer={
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="submit"
            form="add-loan-form"
            className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={!name.trim() || !amount || Number(amount) <= 0 || !date}
          >
            {editingLoan ? "Save Changes" : "Create Debt"}
          </motion.button>
        }
      >
        <form id="add-loan-form" onSubmit={handleSave} className="space-y-5 pb-4">
          {editingLoan && editSafety.hasHistory && (
            <div className="bg-amber-500/10 border border-amber-500/25 rounded-2xl p-3.5 flex items-start gap-2.5 text-amber-600 dark:text-amber-300 text-xs">
              <ShieldAlert size={16} className="shrink-0 mt-0.5" />
              <span>{editSafety.warningMessage}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block ml-1">
              Debt Name / Purpose *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-w-0 appearance-none p-4 bg-background border border-border rounded-2xl text-[16px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary placeholder:text-text-secondary/50 max-w-full"
              placeholder="e.g. Home Loan, HDFC Credit Card"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                Creditor Name
              </label>
              <input
                type="text"
                value={creditorName}
                onChange={(e) => setCreditorName(e.target.value)}
                placeholder="e.g. SBI, HDFC"
                className="w-full px-3.5 py-3 bg-background border border-border rounded-xl text-[14px]"
              />
            </div>
            <div>
              <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                Creditor Type
              </label>
              <select
                value={creditorType}
                onChange={(e) =>
                  setCreditorType(e.target.value as CreditorType)
                }
                className="w-full px-3.5 py-3 bg-background border border-border rounded-xl text-[14px]"
              >
                {Object.entries(CREDITOR_TYPE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
              Principal Amount *
            </label>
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
          </div>

          <div>
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-2 block ml-1">
              Repayment Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["one-time", "emi", "interest"] as UnifiedRepaymentType[]).map(
                (mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setRepaymentType(mode)}
                    className={`py-2.5 rounded-xl text-[12px] sm:text-[13px] font-bold border transition-all px-1 ${
                      repaymentType === mode
                        ? "bg-primary border-primary text-primary-foreground"
                        : "bg-background border-border text-text-secondary"
                    }`}
                  >
                    {REPAYMENT_MODE_LABELS[mode]}
                  </button>
                ),
              )}
            </div>
          </div>

          <div>
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
              Start Date *
            </label>
            <input
              type="date"
              max={getLocalTodayDate()}
              required
              value={date}
              onChange={(e) => {
                const val = e.target.value;
                if (val && val > getLocalTodayDate()) return;
                setDate(val);
              }}
              onClick={(e) => {
                try {
                  if ("showPicker" in HTMLInputElement.prototype) {
                    (e.target as HTMLInputElement).showPicker();
                  }
                } catch {}
              }}
              className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
            />
          </div>

          {repaymentType === "one-time" && (
            <div>
              <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
                Due Date (Optional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                onClick={(e) => {
                  try {
                    if ("showPicker" in HTMLInputElement.prototype) {
                      (e.target as HTMLInputElement).showPicker();
                    }
                  } catch {}
                }}
                className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
              />
            </div>
          )}

          {repaymentType === "emi" && (
            <div className="space-y-4 bg-background/40 p-4 rounded-2xl border border-border">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEmiMethod("installment_count")}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                    emiMethod === "installment_count"
                      ? "bg-primary/15 border-primary text-primary"
                      : "bg-background border-border text-text-secondary"
                  }`}
                >
                  Fixed Installments
                </button>
                <button
                  type="button"
                  onClick={() => setEmiMethod("fixed_emi")}
                  className={`py-2 px-3 rounded-xl text-xs font-bold border ${
                    emiMethod === "fixed_emi"
                      ? "bg-primary/15 border-primary text-primary"
                      : "bg-background border-border text-text-secondary"
                  }`}
                >
                  Fixed Monthly EMI
                </button>
              </div>

              {emiMethod === "installment_count" ? (
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                    Number of Installments (Months)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={tenureMonths}
                    onChange={(e) => setTenureMonths(e.target.value)}
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                    placeholder="e.g. 12"
                  />
                </div>
              ) : (
                <div>
                  <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                    Monthly EMI Amount
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={emiAmount}
                    onChange={(e) => setEmiAmount(e.target.value)}
                    className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                    placeholder={`${getCurrencyConfig().symbol} 0.00`}
                  />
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
                  onClick={(e) => {
                    try {
                      if ("showPicker" in HTMLInputElement.prototype) {
                        (e.target as HTMLInputElement).showPicker();
                      }
                    } catch {}
                  }}
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                />
              </div>

              {emiPreview.length > 0 && (
                <div className="p-3 rounded-xl bg-surface border border-border text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Installments:</span>
                    <span className="font-bold text-text-primary">
                      {emiPreview.length} months
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-text-secondary">Monthly EMI:</span>
                    <span className="font-bold text-text-primary">
                      {formatCurrency(emiPreview[0].targetAmount)}
                    </span>
                  </div>
                  {emiPreview.length > 1 &&
                    emiPreview[emiPreview.length - 1].targetAmount !==
                      emiPreview[0].targetAmount && (
                      <div className="flex justify-between">
                        <span className="text-text-secondary">
                          Final Installment (Adjusted):
                        </span>
                        <span className="font-bold text-primary">
                          {formatCurrency(
                            emiPreview[emiPreview.length - 1].targetAmount,
                          )}
                        </span>
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          {repaymentType === "interest" && (
            <div className="space-y-3 bg-background/40 p-4 rounded-2xl border border-border">
              <div>
                <label className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                  Monthly Interest Rate (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={monthlyInterestRate}
                  onChange={(e) => setMonthlyInterestRate(e.target.value)}
                  className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                  placeholder="e.g. 2"
                />
              </div>
              {Number(amount) > 0 && Number(monthlyInterestRate) > 0 && (
                <div className="flex justify-between items-center text-xs p-3 rounded-xl bg-surface border border-border">
                  <span className="text-text-secondary">
                    Initial Monthly Interest Due:
                  </span>
                  <span className="font-bold text-text-primary">
                    {formatCurrency(
                      (Number(amount) * Number(monthlyInterestRate)) / 100,
                    )}{" "}
                    / mo
                  </span>
                </div>
              )}
              <p className="text-[11px] text-text-secondary">
                Interest-only payments record interest paid without reducing
                principal.
              </p>
            </div>
          )}

          <div>
            <FieldLabel
              className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1"
            >
              Category
            </FieldLabel>
            <CategorySelect
              value={selectedCategory}
              onChange={(e: any) => setSelectedCategory(e.target.value)}
              type="expense"
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
            />
          </div>

          <div>
            <label className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1">
              Notes
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Additional context..."
              className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
            />
          </div>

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
                <img
                  src={receiptUrl}
                  alt="Receipt"
                  className="max-h-full object-contain"
                />
              ) : (
                <>
                  <Camera size={24} className="mb-2 text-text-secondary" />
                  <span className="text-[14px] font-semibold text-text-secondary">
                    Attach Document
                  </span>
                </>
              )}
            </button>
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
  repayments: passedRepayments,
  onClose,
  onUpdate,
  onEdit,
}: {
  loan: Loan;
  repayments?: DebtRepayment[];
  transactions?: any[];
  onClose: () => void;
  onUpdate?: (loan: Loan) => void;
  onEdit?: () => void;
}) {
  const { toast } = useToast();

  const liveLoan = useLiveQuery(() => db.loans.get(initialLoan.id!), [
    initialLoan.id,
  ]);
  const loan =
    liveLoan && (liveLoan.updatedAt || 0) >= (initialLoan.updatedAt || 0)
      ? liveLoan
      : initialLoan;

  const liveReps = useLiveQuery(
    () =>
      db.debtRepayments
        .where("loanId")
        .equals(initialLoan.id!)
        .filter((r) => !r.isDeleted)
        .toArray(),
    [initialLoan.id],
  );
  const allRepayments = liveReps || passedRepayments || [];

  const loanReps = useMemo(
    () =>
      LoanEngine.getLoanRepayments(loan.id!, allRepayments).sort((a, b) =>
        b.date.localeCompare(a.date),
      ),
    [allRepayments, loan.id],
  );

  const analysis = useMemo(
    () => LoanEngine.analyze(loan, loanReps),
    [loan, loanReps],
  );
  const suggestion = useMemo(
    () => LoanEngine.calculateNextPayment(loan, loanReps),
    [loan, loanReps],
  );

  const mode = resolveLoanMode(loan);

  const [activeTab, setActiveTab] = useState<"overview" | "schedule">(
    "overview",
  );
  const [isAddingPayment, setIsAddingPayment] = useState(false);
  const [paymentKind, setPaymentKind] = useState<RepaymentKind>(
    suggestion.kind,
  );
  const [paymentAmount, setPaymentAmount] = useState("");
  const [principalPart, setPrincipalPart] = useState("");
  const [interestPart, setInterestPart] = useState("");
  const [paymentMonthIndex, setPaymentMonthIndex] = useState<number | null>(
    null,
  );
  const [paymentNote, setPaymentNote] = useState("");
  const [paymentDate, setPaymentDate] = useState(() =>
    DateUtils.todayCalendarDate(),
  );

  const [isPaymentSubmitting, setIsPaymentSubmitting] = useState(false);
  const paymentIdempotencyRef = React.useRef<string>(uuidv4());

  const openPaymentModal = (
    defaultKind: RepaymentKind,
    defaultAmt: number,
    monthIndex: number | null = null,
  ) => {
    paymentIdempotencyRef.current = uuidv4();
    setIsPaymentSubmitting(false);
    setPaymentKind(defaultKind);
    setPaymentMonthIndex(monthIndex);
    setPaymentAmount(defaultAmt > 0 ? defaultAmt.toFixed(2) : "");
    setPrincipalPart(
      defaultKind === "interest_only"
        ? "0"
        : defaultAmt > 0
          ? defaultAmt.toFixed(2)
          : "",
    );
    setInterestPart(
      defaultKind === "interest_only" && defaultAmt > 0
        ? defaultAmt.toFixed(2)
        : "0",
    );
    setPaymentNote(
      monthIndex != null
        ? `EMI ${monthIndex}`
        : defaultKind === "interest_only"
          ? "Monthly Interest Payment"
          : "Debt Repayment",
    );
    setPaymentDate(DateUtils.todayCalendarDate());
    setIsAddingPayment(true);
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPaymentSubmitting) return;
    const amt = Number(paymentAmount);
    if (!amt || isNaN(amt) || amt <= 0 || !paymentDate) return;
    if (isFutureDate(paymentDate)) {
      toast("Future payment dates are not allowed", "error");
      return;
    }

    setIsPaymentSubmitting(true);
    try {
      let resolvedPrincipal: number | undefined;
      let resolvedInterest: number | undefined;

      if (paymentKind === "interest_only") {
        resolvedPrincipal = 0;
        resolvedInterest = amt;
      } else if (paymentKind === "principal_and_interest") {
        resolvedPrincipal = Math.max(0, Number(principalPart) || 0);
        resolvedInterest = Math.max(0, Number(interestPart) || 0);
        if (Math.abs(resolvedPrincipal + resolvedInterest - amt) > 0.01) {
          toast("Principal + Interest must equal total amount", "error");
          setIsPaymentSubmitting(false);
          return;
        }
      } else {
        resolvedPrincipal = amt;
        resolvedInterest = 0;
      }

      const targetScheduleRow =
        paymentMonthIndex != null
          ? analysis.schedule.find((s) => s.monthIndex === paymentMonthIndex)
          : undefined;
      const isPartialIntent =
        targetScheduleRow != null && amt < targetScheduleRow.remainingAmount - 0.01;

      await LoanEngine.addPayment(loan, {
        amount: amt,
        date: paymentDate,
        paymentKind,
        principalAmount: resolvedPrincipal,
        interestAmount: resolvedInterest,
        monthIndex: paymentMonthIndex ?? undefined,
        notes: paymentNote.trim() || undefined,
        isPartial: isPartialIntent,
        idempotencyKey: paymentIdempotencyRef.current,
      });

      toast("Payment recorded in Debt history", "success");
      setIsAddingPayment(false);
      setPaymentAmount("");
    } catch (err: any) {
      console.error(err);
      toast(err.message || "An error occurred", "error");
    } finally {
      setIsPaymentSubmitting(false);
    }
  };

  const handleSkipEmi = async (monthIdx: number) => {
    try {
      await LoanEngine.skipInstallment(loan.id!, monthIdx);
      toast(`EMI ${monthIdx} skipped`, "success");
    } catch (err: any) {
      toast(err.message || "Failed to skip installment", "error");
    }
  };

  const handleDeleteRepayment = async (repId: string) => {
    if (!window.confirm("Delete this debt payment?")) return;
    const now = Date.now();
    await db.debtRepayments.update(repId, { isDeleted: true, updatedAt: now });
    const remaining = await db.debtRepayments
      .where("loanId")
      .equals(loan.id!)
      .filter((r) => !r.isDeleted && r.id !== repId)
      .toArray();
    const outstanding = LoanEngine.calculateOutstanding(loan, remaining);
    if (outstanding > 0.01 && loan.status === "closed") {
      await db.loans.update(loan.id!, { status: "active", updatedAt: now });
    }
    EventBus.emit("lifecycle:changed", {
      module: "debts",
      recordId: loan.id!,
      action: "edit",
    });
    toast("Repayment deleted", "success");
  };

  const handleCloseLoan = async () => {
    if (window.confirm("Are you sure you want to close this debt?")) {
      await LoanEngine.closeLoan(loan.id!);
      const updated = await db.loans.get(loan.id!);
      if (updated && onUpdate) {
        onUpdate(updated);
      }
      toast("Debt has been closed", "success");
    }
  };

  const handleCancelLoan = async () => {
    if (
      window.confirm(
        "Cancel this debt? Active reminders will stop while historical records remain intact.",
      )
    ) {
      await LoanEngine.cancelLoan(loan.id!);
      const updated = await db.loans.get(loan.id!);
      if (updated && onUpdate) {
        onUpdate(updated);
      }
      toast("Debt cancelled", "success");
    }
  };

  const handleArchiveLoan = async () => {
    const safety = await TransactionLifecycleService.checkArchiveSafety(
      "debts",
      loan.id!,
    );
    const confirmMsg = safety.hasActiveObligation
      ? `${safety.reason} Archive this debt anyway?`
      : "Archive this debt?";
    if (window.confirm(confirmMsg)) {
      try {
        await LoanEngine.archiveLoan(loan.id!, true);
        toast("Debt archived successfully", "success");
        onClose();
      } catch (err: any) {
        toast(err.message || "Failed to archive debt", "error");
      }
    }
  };

  const handleDeleteLoan = async () => {
    if (
      window.confirm(
        "Are you sure you want to DELETE this debt and all associated repayments? This cannot be undone.",
      )
    ) {
      try {
        const now = Date.now();
        const reps = await db.debtRepayments
          .where("loanId")
          .equals(loan.id!)
          .toArray();
        for (const r of reps) {
          await db.debtRepayments.update(r.id, {
            isDeleted: true,
            updatedAt: now,
          });
        }
        await db.loans.update(loan.id!, {
          status: "closed",
          isDeleted: true,
          updatedAt: now,
        });
        onClose();
      } catch (err: any) {
        toast(err.message || "Error deleting debt", "error");
      }
    }
  };

  return (
    <>
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        customHeader={
          <div className="flex-none flex items-start justify-between pt-5 px-4 pb-4 border-b border-border/50 bg-surface z-10 sticky top-0">
            <div className="min-w-0 pr-2">
              <div className="flex items-center flex-wrap gap-1.5 mb-2">
                <span className="px-1.5 py-0.5 bg-background border border-border text-text-primary rounded text-[9px] font-bold uppercase tracking-wider">
                  {REPAYMENT_MODE_LABELS[mode]}
                </span>
                {loan.creditorType && (
                  <span className="px-1.5 py-0.5 bg-background border border-border text-text-secondary rounded text-[9px] font-bold uppercase tracking-wider">
                    {CREDITOR_TYPE_LABELS[loan.creditorType]}
                  </span>
                )}
                {(loan.status === "closed" || analysis.isSettled) && (
                  <span className="px-1.5 py-0.5 bg-success-bg text-success rounded text-[9px] font-bold uppercase tracking-wider">
                    Closed
                  </span>
                )}
              </div>
              <h2 className="text-[22px] font-bold text-text-primary leading-tight mb-1 truncate">
                {loan.name}
              </h2>
              {loan.creditorName && (
                <p className="text-[12px] font-medium text-text-secondary">
                  Creditor: {loan.creditorName}
                </p>
              )}
              <span className="text-text-secondary text-[12px] flex items-center mt-1">
                <Calendar size={12} className="mr-1.5" />
                {DateUtils.formatDateOnly(loan.startDate, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
            <div className="flex items-center shrink-0">
              {onEdit && (
                <button
                  onClick={onEdit}
                  className="p-2 text-text-secondary hover:text-text-primary rounded-full"
                  title="Edit Debt"
                >
                  <Edit2 size={18} />
                </button>
              )}
              <button
                onClick={onClose}
                className="p-2 -mr-2 text-text-secondary hover:text-text-primary hover:bg-background rounded-full transition-colors self-start"
              >
                <X size={24} />
              </button>
            </div>
          </div>
        }
      >
        <div className="space-y-5 pb-6">
          <div className="bg-background rounded-3xl p-5 border border-border/50 shadow-sm">
            <div className="mb-4">
              <p className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-1">
                Outstanding Principal
              </p>
              <p
                className={`text-2xl font-black tracking-tight leading-none truncate ${
                  analysis.outstandingPrincipal <= 0.01
                    ? "text-success"
                    : "text-text-primary"
                }`}
              >
                {formatCurrency(analysis.outstandingPrincipal)}
              </p>
            </div>
            <div className="space-y-2.5 pt-4 border-t border-border/50">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest">
                  Principal Paid
                </span>
                <span className="text-[15px] font-semibold text-text-primary truncate ml-4">
                  {formatCurrency(analysis.principalPaid)} /{" "}
                  {formatCurrency(analysis.initialPrincipal)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest">
                  Interest Paid
                </span>
                <span className="text-[15px] font-semibold text-amber-500 truncate ml-4">
                  {formatCurrency(analysis.interestPaid)}
                </span>
              </div>
              {mode === "interest" && (
                <div className="flex justify-between items-center">
                  <span className="text-[11px] font-bold text-text-secondary uppercase tracking-widest">
                    Monthly Interest Due
                  </span>
                  <span className="text-[15px] font-semibold text-text-primary truncate ml-4">
                    {formatCurrency(analysis.monthlyInterestDue)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {loan.isArchived ? (
            <div className="grid grid-cols-1 gap-3 mt-4">
              <button
                onClick={async () => {
                  if (
                    window.confirm(
                      "Restore this debt back to your active Debts list?",
                    )
                  ) {
                    try {
                      await LoanEngine.restoreLoan(loan.id!);
                      toast("Debt restored successfully", "success");
                      onClose();
                    } catch (err: any) {
                      toast(err.message, "error");
                    }
                  }
                }}
                className="flex flex-col items-center justify-center p-4 bg-surface border border-border text-text-primary rounded-[20px] font-bold transition-transform active:scale-95"
              >
                <ArchiveRestore size={24} className="mb-1 text-primary" />
                Restore Debt
              </button>
            </div>
          ) : loan.status === "active" && !analysis.isSettled ? (
            <div className="grid grid-cols-1 gap-3 mt-4">
              <button
                onClick={() => {
                  const nextRow = analysis.schedule.find(
                    (s) => s.status !== "Paid" && s.status !== "Skipped",
                  );
                  openPaymentModal(
                    suggestion.kind,
                    suggestion.amount,
                    mode === "emi" ? nextRow?.monthIndex ?? null : null,
                  );
                }}
                className="flex items-center justify-center gap-2 p-4 bg-success-bg text-success rounded-[20px] font-bold transition-transform active:scale-95"
              >
                <ArrowDownRight size={20} />
                <span>Record Payment</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 mt-4">
              <button
                onClick={handleArchiveLoan}
                className="flex flex-col items-center justify-center p-4 bg-surface border border-border text-text-primary rounded-[20px] font-bold transition-transform active:scale-95"
              >
                <Archive size={24} className="mb-1 text-text-secondary" />
                Archive Debt
              </button>
            </div>
          )}

          {mode === "emi" && analysis.schedule.length > 0 && (
            <div className="flex p-1 bg-black/5 dark:bg-white/5 rounded-2xl">
              <button
                onClick={() => setActiveTab("overview")}
                className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${
                  activeTab === "overview"
                    ? "bg-surface shadow-sm text-text-primary border border-border/50"
                    : "text-text-secondary"
                }`}
              >
                Overview & History
              </button>
              <button
                onClick={() => setActiveTab("schedule")}
                className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${
                  activeTab === "schedule"
                    ? "bg-surface shadow-sm text-text-primary border border-border/50"
                    : "text-text-secondary"
                }`}
              >
                EMI Schedule
              </button>
            </div>
          )}

          {activeTab === "schedule" && mode === "emi" ? (
            <div className="space-y-3">
              {analysis.schedule.map((item, idx) => {
                const isDone = item.status === "Paid" || item.status === "Skipped";
                return (
                  <div
                    key={`${item.monthIndex}-${idx}`}
                    onClick={() => {
                      if (!isDone) {
                        openPaymentModal(
                          "emi_installment",
                          item.remainingAmount,
                          item.monthIndex,
                        );
                      }
                    }}
                    className={`flex items-center justify-between p-4 bg-surface rounded-2xl border border-border/50 ${
                      !isDone
                        ? "cursor-pointer active:scale-[0.98] transition-transform"
                        : "opacity-70"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          item.status === "Paid"
                            ? "bg-success/10 text-success"
                            : item.status === "Partial"
                              ? "bg-amber-500/15 text-amber-500"
                              : item.status === "Overdue"
                                ? "bg-danger/10 text-danger"
                                : "bg-background text-text-secondary"
                        }`}
                      >
                        {item.status === "Paid" ? (
                          <CheckCircle2 size={18} />
                        ) : item.status === "Overdue" ? (
                          <AlertCircle size={18} />
                        ) : (
                          <Calendar size={18} />
                        )}
                      </div>
                      <div>
                        <p className="text-[15px] font-bold text-text-primary">
                          EMI {item.monthIndex} / {analysis.schedule.length}
                        </p>
                        <p className="text-[12px] text-text-secondary">
                          Due {DateUtils.formatDateOnly(item.date)}
                          {item.status === "Partial" && item.paidAmount > 0
                            ? ` · Paid ${formatCurrency(item.paidAmount)}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="text-right flex flex-col items-end gap-1">
                      <p className="text-[15px] font-bold text-text-primary">
                        {formatCurrency(
                          item.status === "Partial" ? item.remainingAmount : item.targetAmount,
                        )}
                      </p>
                      <div className="flex items-center gap-2">
                        <p
                          className={`text-[11px] font-bold uppercase ${
                            item.status === "Paid"
                              ? "text-success"
                              : item.status === "Partial"
                                ? "text-amber-500"
                                : item.status === "Overdue"
                                  ? "text-danger"
                                  : "text-text-secondary"
                          }`}
                        >
                          {item.status}
                        </p>
                        {!isDone && loan.status === "active" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSkipEmi(item.monthIndex);
                            }}
                            title="Skip installment"
                            className="p-1 rounded-lg bg-background border border-border text-text-secondary hover:text-text-primary"
                          >
                            <SkipForward size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              <section>
                <h3 className="text-[18px] font-bold text-text-primary mb-4">
                  Debt Details
                </h3>
                <div className="bg-surface rounded-2xl p-4 border border-border/50 space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-[14px] text-text-secondary flex items-center">
                      <Activity size={16} className="mr-2" /> Initial Principal
                    </span>
                    <span className="text-[15px] font-semibold text-text-primary">
                      {formatCurrency(loan.principalAmount)}
                    </span>
                  </div>
                  {mode === "interest" && (
                    <div className="flex justify-between items-center">
                      <span className="text-[14px] text-text-secondary flex items-center">
                        <Activity size={16} className="mr-2" /> Monthly Rate
                      </span>
                      <span className="text-[15px] font-semibold text-text-primary">
                        {loan.monthlyInterestRate ?? loan.interestRate ?? 0}% p.m.
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span className="text-[14px] text-text-secondary flex items-center">
                      <Clock size={16} className="mr-2" /> Started On
                    </span>
                    <span className="text-[15px] font-semibold text-text-primary">
                      {DateUtils.formatDateOnly(loan.startDate)}
                    </span>
                  </div>
                  {(loan.dueDate || loan.endDate) && (
                    <div className="flex justify-between items-center">
                      <span className="text-[14px] text-text-secondary flex items-center">
                        <CheckCircle2 size={16} className="mr-2" /> Due / End Date
                      </span>
                      <span className="text-[15px] font-semibold text-text-primary">
                        {DateUtils.formatDateOnly((loan.dueDate || loan.endDate)!)}
                      </span>
                    </div>
                  )}
                  {loan.durationMonths && (
                    <div className="flex justify-between items-center">
                      <span className="text-[14px] text-text-secondary flex items-center">
                        <Clock size={16} className="mr-2" /> Tenure
                      </span>
                      <span className="text-[15px] font-semibold text-text-primary">
                        {loan.durationMonths} Months
                      </span>
                    </div>
                  )}
                  {loan.emiAmount && (
                    <div className="flex justify-between items-center">
                      <span className="text-[14px] text-text-secondary flex items-center">
                        <Landmark size={16} className="mr-2" /> EMI Amount
                      </span>
                      <span className="text-[15px] font-semibold text-text-primary">
                        {formatCurrency(loan.emiAmount)}
                      </span>
                    </div>
                  )}
                  {loan.receiptUrl && (
                    <div className="pt-2">
                      <ReceiptViewer receiptUrl={loan.receiptUrl} />
                    </div>
                  )}
                  {loan.notes && (
                    <div className="pt-2">
                      <span className="text-[14px] text-text-secondary flex items-center mb-2">
                        <FileText size={16} className="mr-2" /> Notes
                      </span>
                      <p className="text-[14px] text-text-primary bg-background p-3 rounded-xl border border-border/50">
                        {loan.notes}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              <section>
                <h3 className="text-[18px] font-bold text-text-primary mb-4">
                  Repayment History
                </h3>
                {loanReps.length === 0 ? (
                  <div className="text-center py-6 text-text-secondary">
                    No repayments recorded yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {loanReps.map((rep, idx) => (
                      <div
                        key={`${rep.id || "rep"}-${idx}`}
                        className="flex items-center justify-between p-4 bg-surface rounded-2xl border border-border/50 relative group"
                      >
                        <div className="flex items-center min-w-0 pr-3">
                          <TransactionDisplayIcon
                            category={loan.category || "Debt"}
                            subcategory={rep.notes}
                            transactionType="loan_payment"
                            className="w-10 h-10 rounded-full mr-3 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-[15px] font-bold text-text-primary truncate">
                              {rep.paymentKind === "interest_only"
                                ? "Interest Payment"
                                : rep.monthIndex != null
                                  ? `EMI ${rep.monthIndex}`
                                  : "Debt Payment"}
                            </p>
                            <p className="text-[12px] text-text-secondary">
                              {DateUtils.formatDateOnly(rep.date)}
                            </p>
                            <p className="text-[11px] text-text-secondary mt-0.5">
                              Prin: {formatCurrency(rep.principalAmount)} | Int:{" "}
                              {formatCurrency(rep.interestAmount)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[16px] font-bold text-success">
                            -{formatCurrency(rep.amount)}
                          </span>
                          <button
                            onClick={() => handleDeleteRepayment(rep.id)}
                            className="p-1.5 bg-background text-text-secondary rounded-lg border border-border hover:text-danger"
                            title="Delete Repayment"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          <div className="pt-8 pb-12 flex flex-wrap gap-3">
            {loan.status === "active" && (
              <>
                <button
                  onClick={handleCloseLoan}
                  className="flex-1 min-w-[120px] py-4 bg-surface border border-border text-text-primary rounded-2xl text-[15px] font-bold active:scale-95 transition-transform"
                >
                  Close Debt
                </button>
                <button
                  onClick={handleCancelLoan}
                  className="flex-1 min-w-[120px] py-4 bg-surface border border-border text-rose-500 rounded-2xl text-[15px] font-bold active:scale-95 transition-transform flex items-center justify-center gap-1.5"
                >
                  <XCircle size={16} /> Cancel
                </button>
              </>
            )}
            {!loan.isArchived && (
              <button
                onClick={handleArchiveLoan}
                className="flex-1 min-w-[120px] py-4 bg-surface border border-border text-text-secondary rounded-2xl text-[15px] font-bold active:scale-95 transition-transform flex items-center justify-center gap-1.5"
              >
                <Archive size={16} /> Archive
              </button>
            )}
            <button
              onClick={handleDeleteLoan}
              className="flex-1 min-w-[120px] py-4 bg-danger-bg text-danger rounded-2xl text-[15px] font-bold active:scale-95 transition-transform"
            >
              Delete Debt
            </button>
          </div>
        </div>
      </SafeSheetLayout>

      <AnimatePresence>
        {isAddingPayment && (
          <SafeSheetLayout
            title="Record Debt Payment"
            onClose={() => setIsAddingPayment(false)}
            isDragEnabled={!isPaymentSubmitting}
            footer={
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                form="add-payment-form"
                disabled={!paymentAmount || !paymentDate || isPaymentSubmitting}
                className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isPaymentSubmitting ? "Recording..." : "Record Payment"}
              </motion.button>
            }
          >
            <form
              id="add-payment-form"
              onSubmit={handleAddPayment}
              className="space-y-4 p-6"
            >
              <div
                className="bg-primary/10 p-4 rounded-2xl mb-4 border border-primary/20 flex justify-between items-center cursor-pointer"
                onClick={() => {
                  setPaymentKind(suggestion.kind);
                  setPaymentAmount(suggestion.amount.toFixed(2));
                }}
              >
                <div>
                  <p className="text-[13px] font-semibold text-primary/80">
                    Suggested: {suggestion.label}
                  </p>
                  <p className="text-[18px] font-bold text-primary">
                    {formatCurrency(suggestion.amount)}
                  </p>
                </div>
                <span className="text-[13px] font-bold text-primary bg-primary/20 px-3 py-1 rounded-full">
                  Use
                </span>
              </div>

              {mode === "interest" && (
                <div className="space-y-2">
                  <label className="text-[13px] font-semibold text-text-secondary">
                    Payment Type
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentKind("interest_only");
                        setPaymentNote("Monthly Interest Payment");
                      }}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border ${
                        paymentKind === "interest_only"
                          ? "bg-amber-500/15 border-amber-500 text-amber-600 dark:text-amber-300"
                          : "bg-background border-border text-text-secondary"
                      }`}
                    >
                      Interest Only
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentKind("principal_reduction");
                        setPaymentNote("Principal Reduction");
                      }}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border ${
                        paymentKind === "principal_reduction"
                          ? "bg-primary/15 border-primary text-primary"
                          : "bg-background border-border text-text-secondary"
                      }`}
                    >
                      Principal
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentKind("principal_and_interest")}
                      className={`py-2.5 px-2 rounded-xl text-xs font-bold border ${
                        paymentKind === "principal_and_interest"
                          ? "bg-success-bg border-success/40 text-success"
                          : "bg-background border-border text-text-secondary"
                      }`}
                    >
                      Split
                    </button>
                  </div>
                  <p className="text-[11px] text-text-secondary">
                    {paymentKind === "interest_only"
                      ? "Interest-only payments will NOT reduce outstanding principal."
                      : paymentKind === "principal_reduction"
                        ? "Reduces principal directly and lowers future monthly interest."
                        : "Split total payment between principal and interest."}
                  </p>
                </div>
              )}

              {mode === "emi" && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentKind("emi_installment");
                      const nextRow = analysis.schedule.find(
                        (s) => s.status !== "Paid",
                      );
                      setPaymentMonthIndex(nextRow?.monthIndex ?? 1);
                      setPaymentNote(`EMI ${nextRow?.monthIndex ?? 1}`);
                    }}
                    className={`py-2.5 rounded-xl text-xs font-bold border ${
                      paymentKind === "emi_installment"
                        ? "bg-primary/15 border-primary text-primary"
                        : "bg-background border-border text-text-secondary"
                    }`}
                  >
                    EMI Installment
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentKind("lump_sum");
                      setPaymentMonthIndex(null);
                      setPaymentNote("Lump Sum Payment");
                    }}
                    className={`py-2.5 rounded-xl text-xs font-bold border ${
                      paymentKind === "lump_sum"
                        ? "bg-primary/15 border-primary text-primary"
                        : "bg-background border-border text-text-secondary"
                    }`}
                  >
                    Lump Sum
                  </button>
                </div>
              )}

              <div className="relative">
                <span className="absolute left-5 top-1/2 -translate-y-1/2 text-text-secondary font-bold text-xl">
                  {getCurrencyConfig().symbol}
                </span>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full pl-10 pr-5 py-4 bg-background border border-border rounded-2xl text-[20px] font-black focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                  placeholder="0.00"
                />
              </div>

              {paymentKind === "principal_and_interest" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary">
                      Principal
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={principalPart}
                      onChange={(e) => setPrincipalPart(e.target.value)}
                      className="w-full p-3 bg-background border border-border rounded-xl text-[15px] font-bold text-text-primary"
                      placeholder="0"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-semibold text-text-secondary">
                      Interest
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={interestPart}
                      onChange={(e) => setInterestPart(e.target.value)}
                      className="w-full p-3 bg-background border border-border rounded-xl text-[15px] font-bold text-text-primary"
                      placeholder="0"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-[13px] font-semibold text-text-secondary ml-1">
                  Note
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Payment description"
                  className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[13px] font-semibold text-text-secondary ml-1">
                  Date
                </label>
                <input
                  type="date"
                  required
                  max={getLocalTodayDate()}
                  value={paymentDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val && val > getLocalTodayDate()) return;
                    setPaymentDate(val);
                  }}
                  onClick={(e) => {
                    try {
                      if ("showPicker" in HTMLInputElement.prototype) {
                        (e.target as HTMLInputElement).showPicker();
                      }
                    } catch {}
                  }}
                  className="w-full min-w-0 appearance-none p-4 bg-background border border-border rounded-2xl text-[16px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary max-w-full"
                />
              </div>
            </form>
          </SafeSheetLayout>
        )}
      </AnimatePresence>
    </>
  );
}
