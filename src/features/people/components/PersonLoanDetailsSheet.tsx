import React, { useMemo, useState } from "react";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { createPortal } from "react-dom";
import { AnimatePresence } from "motion/react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import {
  Edit2,
  Trash2,
  Calendar,
  CheckCircle2,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  FileText,
  Camera,
  ChevronLeft,
  Percent,
  SkipForward,
  Archive,
  XCircle,
} from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import {
  Person,
  PersonAgreement,
  PersonRepayment,
  RepaymentKind,
} from "@/src/features/core/types/types";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { getLocalTodayDate, isFutureDate } from "@/src/features/core/utils/date-policy";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { PeopleEngine } from "../utils/peopleEngine";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";

interface Props {
  agreement: PersonAgreement;
  person: Person;
  personRepayments: PersonRepayment[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function PersonLoanDetailsSheet({
  agreement,
  person,
  personRepayments,
  onClose,
  onEdit,
  onDelete,
}: Props) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<"timeline" | "upcoming">(
    "timeline",
  );
  const [timelineSubFilter, setTimelineSubFilter] = useState<
    "all" | "emi" | "lumpsum" | "interest" | "principal"
  >("all");

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentKind, setPaymentKind] = useState<RepaymentKind>("one_time");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [principalPart, setPrincipalPart] = useState("");
  const [interestPart, setInterestPart] = useState("");
  const [paymentMonthIndex, setPaymentMonthIndex] = useState<number | null>(
    null,
  );
  const [paymentNote, setPaymentNote] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [paymentDate, setPaymentDate] = useState(DateUtils.todayCalendarDate());
  const [editingPayment, setEditingPayment] = useState<PersonRepayment | null>(
    null,
  );
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const paymentIdempotencyRef = React.useRef<string>(uuidv4());

  const isLent = agreement.direction === "lent";

  const payments = useMemo(() => {
    return PeopleEngine.getAgreementRepayments(
      agreement.id,
      personRepayments,
    ).sort((a, b) => b.date.localeCompare(a.date));
  }, [personRepayments, agreement.id]);

  const analysis = useMemo(
    () => PeopleEngine.analyzeAgreement(agreement, payments),
    [agreement, payments],
  );

  const {
    schedule,
    initialPrincipal,
    principalPaid,
    interestPaid,
    outstandingPrincipal,
    monthlyInterestDue,
    progressPercent,
    lumpSumPayments,
  } = analysis;

  const completedInstallments = schedule.filter(
    (s) => s.status === "Paid",
  ).length;

  const handleDelete = async () => {
    if (!isConfirmingDelete) {
      setIsConfirmingDelete(true);
      setTimeout(() => setIsConfirmingDelete(false), 3000);
      return;
    }
    await PeopleEngine.deleteAgreement(agreement.id);
    onDelete();
  };

  const openPaymentModal = (
    monthIndex: number | null,
    amountToPay: number,
    existingPayment?: PersonRepayment,
  ) => {
    paymentIdempotencyRef.current = uuidv4();
    setIsSavingPayment(false);
    if (existingPayment) {
      setEditingPayment(existingPayment);
      setPaymentKind(existingPayment.paymentKind);
      setPaymentAmount(existingPayment.amount.toString());
      setPrincipalPart(existingPayment.principalAmount.toString());
      setInterestPart(existingPayment.interestAmount.toString());
      setPaymentMonthIndex(existingPayment.monthIndex ?? null);
      setPaymentNote(existingPayment.notes || "");
      setPaymentDate(DateUtils.getCalendarDate(existingPayment.date));
      setReceiptUrl(existingPayment.receiptUrl || "");
    } else {
      setEditingPayment(null);
      setPaymentMonthIndex(monthIndex);
      if (agreement.repaymentType === "interest") {
        setPaymentKind("interest_only");
        const interestAmt =
          monthlyInterestDue > 0 ? monthlyInterestDue : amountToPay;
        setPaymentAmount(interestAmt > 0 ? interestAmt.toFixed(2) : "");
        setPrincipalPart("0");
        setInterestPart(interestAmt > 0 ? interestAmt.toFixed(2) : "");
        setPaymentNote("Monthly Interest Payment");
      } else if (agreement.repaymentType === "emi") {
        const kind: RepaymentKind =
          monthIndex !== null ? "emi_installment" : "lump_sum";
        setPaymentKind(kind);
        setPaymentAmount(amountToPay > 0 ? amountToPay.toFixed(2) : "");
        setPaymentNote(
          monthIndex === null
            ? "Lump Sum Payment"
            : `Installment Payment (Month ${monthIndex})`,
        );
      } else {
        setPaymentKind("one_time");
        setPaymentAmount(amountToPay > 0 ? amountToPay.toFixed(2) : "");
        setPaymentNote("One-Time Repayment");
      }
      setPaymentDate(DateUtils.todayCalendarDate());
      setReceiptUrl("");
    }
    setIsPaymentModalOpen(true);
  };

  const handleLogRepayment = () => {
    if (agreement.repaymentType === "interest") {
      openPaymentModal(null, monthlyInterestDue);
      return;
    }
    const nextEMI = schedule.find((s) => s.status !== "Paid");
    if (nextEMI && agreement.repaymentType === "emi") {
      openPaymentModal(nextEMI.monthIndex, nextEMI.remainingAmount);
    } else {
      openPaymentModal(null, outstandingPrincipal);
    }
  };

  const handlePaymentModeChange = (mode: "emi" | "lumpsum") => {
    if (mode === "emi") {
      setPaymentKind("emi_installment");
      const nextEMI = schedule.find((s) => s.status !== "Paid");
      if (nextEMI) {
        setPaymentMonthIndex(nextEMI.monthIndex);
        setPaymentAmount(nextEMI.remainingAmount.toFixed(2));
        setPaymentNote(`Installment Payment (Month ${nextEMI.monthIndex})`);
      } else {
        setPaymentMonthIndex(1);
        setPaymentAmount("");
        setPaymentNote("Installment Payment");
      }
    } else {
      setPaymentKind("lump_sum");
      setPaymentMonthIndex(null);
      setPaymentAmount("");
      setPaymentNote("Lump Sum Payment");
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingPayment) return;
    const pAmt = Number(paymentAmount);
    if (!pAmt || isNaN(pAmt) || pAmt <= 0 || isFutureDate(paymentDate)) return;

    setIsSavingPayment(true);
    try {
      let resolvedPrincipal: number | undefined;
      let resolvedInterest: number | undefined;

      if (paymentKind === "interest_only") {
        resolvedPrincipal = 0;
        resolvedInterest = pAmt;
      } else if (paymentKind === "principal_and_interest") {
        resolvedPrincipal = Math.max(0, Number(principalPart) || 0);
        resolvedInterest = Math.max(0, Number(interestPart) || 0);
      } else {
        resolvedPrincipal = pAmt;
        resolvedInterest = 0;
      }

      const targetRow =
        paymentMonthIndex != null
          ? schedule.find((s) => s.monthIndex === paymentMonthIndex)
          : undefined;
      const isPartialIntent =
        targetRow != null && pAmt < targetRow.remainingAmount - 0.01;

      if (editingPayment) {
        await PeopleEngine.updateRepayment(editingPayment.id, agreement.id, {
          amount: pAmt,
          principalAmount: resolvedPrincipal,
          interestAmount: resolvedInterest,
          paymentKind,
          monthIndex: paymentMonthIndex ?? undefined,
          date: paymentDate,
          notes: paymentNote.trim() || undefined,
          receiptUrl: receiptUrl || undefined,
        });
      } else {
        await PeopleEngine.addRepayment(agreement, {
          amount: pAmt,
          date: paymentDate,
          paymentKind,
          principalAmount: resolvedPrincipal,
          interestAmount: resolvedInterest,
          monthIndex: paymentMonthIndex ?? undefined,
          notes: paymentNote.trim() || undefined,
          receiptUrl: receiptUrl || undefined,
          isPartial: isPartialIntent,
          idempotencyKey: paymentIdempotencyRef.current,
        });
      }
      setIsPaymentModalOpen(false);
    } finally {
      setIsSavingPayment(false);
    }
  };

  const handleSkipInstallment = async (monthIdx: number) => {
    await PeopleEngine.skipInstallment(agreement.id, monthIdx);
  };

  const handleArchiveAgreement = async () => {
    const safety = await TransactionLifecycleService.checkArchiveSafety(
      "people",
      agreement.id,
    );
    const msg = safety.hasActiveObligation
      ? `${safety.reason} Archive this agreement anyway?`
      : "Archive this agreement? Historical data will remain preserved.";
    if (window.confirm(msg)) {
      await PeopleEngine.archiveAgreement(agreement.id, true);
      onClose();
    }
  };

  const handleCancelAgreement = async () => {
    if (
      window.confirm(
        "Cancel this agreement? Upcoming reminders will be cleared while existing repayments stay recorded.",
      )
    ) {
      await PeopleEngine.cancelAgreement(agreement.id);
      onClose();
    }
  };

  const handleDeletePayment = async (paymentId: string) => {
    if (window.confirm("Are you sure you want to delete this repayment?")) {
      await PeopleEngine.deleteRepayment(paymentId, agreement.id);
      setIsPaymentModalOpen(false);
    }
  };

  const filteredTimelinePayments = useMemo(() => {
    return payments.filter((p) => {
      if (timelineSubFilter === "all") return true;
      if (timelineSubFilter === "emi") return p.monthIndex != null;
      if (timelineSubFilter === "lumpsum") return p.monthIndex == null;
      if (timelineSubFilter === "interest")
        return p.paymentKind === "interest_only" || p.interestAmount > 0;
      if (timelineSubFilter === "principal")
        return p.paymentKind !== "interest_only" && p.principalAmount > 0;
      return true;
    });
  }, [payments, timelineSubFilter]);

  const titleLabel =
    agreement.title || (isLent ? `Lent to ${person.name}` : `Borrowed from ${person.name}`);

  return createPortal(
    <>
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        footer={
          outstandingPrincipal > 0.01 ? (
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
                  category={agreement.category || "Person Ledger"}
                  subcategory={agreement.notes}
                  transactionType={isLent ? "loan_given" : "loan_received"}
                  size={32}
                />

                <div className="flex-1 min-w-0">
                  <h2 className="text-[15px] font-bold text-text-primary truncate leading-tight">
                    {titleLabel}
                  </h2>
                  <div className="flex items-center gap-1 mt-0.5 text-[11px] text-text-secondary truncate">
                    <span className="font-bold uppercase tracking-widest shrink-0">
                      {agreement.repaymentType === "emi"
                        ? "EMI"
                        : agreement.repaymentType === "interest"
                          ? "INTEREST"
                          : "ONE-TIME"}
                    </span>
                    <span className="text-border shrink-0">•</span>
                    <span className="truncate">
                      {DateUtils.formatDateOnly(agreement.startDate, {
                        month: "short",
                        day: "numeric",
                        year: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center shrink-0">
                {agreement.status === "active" && (
                  <button
                    onClick={handleCancelAgreement}
                    title="Cancel agreement"
                    className="p-1.5 text-text-secondary hover:text-rose-500 active:scale-95 transition-transform"
                  >
                    <XCircle size={18} />
                  </button>
                )}
                {!agreement.isArchived && (
                  <button
                    onClick={handleArchiveAgreement}
                    title="Archive agreement"
                    className="p-1.5 text-text-secondary hover:text-text-primary active:scale-95 transition-transform"
                  >
                    <Archive size={18} />
                  </button>
                )}
                <button
                  onClick={onEdit}
                  className="p-1.5 text-text-secondary active:scale-95 transition-transform"
                >
                  <Edit2 size={18} />
                </button>
                <button
                  onClick={handleDelete}
                  className={`p-1.5 transition-all active:scale-95 ${
                    isConfirmingDelete
                      ? "bg-danger text-white rounded-full px-2 mx-1 text-[11px] font-bold"
                      : "text-text-secondary hover:text-danger"
                  }`}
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
              Outstanding Principal
            </p>
            <p
              className={`text-[36px] font-bold truncate leading-none mb-6 tracking-tighter ${
                outstandingPrincipal <= 0.01 ? "text-success" : "text-text-primary"
              }`}
            >
              {outstandingPrincipal <= 0.01
                ? "Settled up"
                : formatCurrency(outstandingPrincipal)}
            </p>

            <div className="w-full mb-5">
              <div className="flex justify-between items-center text-[10px] font-bold text-text-secondary uppercase tracking-widest mb-2">
                <span>{Math.round(progressPercent)}% Principal Settled</span>
                <span>{formatCurrency(initialPrincipal)} Principal</span>
              </div>
              <div className="h-2 bg-border/50 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-gradient rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex justify-between items-center w-full text-center">
              <div className="flex-1">
                <p className="font-bold text-text-primary text-[15px]">
                  {formatCurrency(principalPaid)}
                </p>
                <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-0.5">
                  Principal {isLent ? "Received" : "Paid"}
                </p>
              </div>
              {agreement.repaymentType === "emi" ? (
                <div className="flex-1 border-x border-border/50">
                  <p className="font-bold text-text-primary text-[15px]">
                    {completedInstallments} / {schedule.length}
                  </p>
                  <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-0.5">
                    EMI Completed
                  </p>
                </div>
              ) : agreement.repaymentType === "interest" ? (
                <div className="flex-1 border-x border-border/50">
                  <p className="font-bold text-amber-500 text-[15px]">
                    {formatCurrency(interestPaid)}
                  </p>
                  <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-0.5">
                    Interest {isLent ? "Received" : "Paid"}
                  </p>
                </div>
              ) : null}
              <div className="flex-1">
                <p className="font-bold text-text-primary text-[15px]">
                  {agreement.repaymentType === "interest"
                    ? formatCurrency(monthlyInterestDue)
                    : formatCurrency(
                        lumpSumPayments.reduce((a, b) => a + b.amount, 0),
                      )}
                </p>
                <p className="text-[10px] font-bold text-text-secondary uppercase tracking-widest mt-0.5">
                  {agreement.repaymentType === "interest"
                    ? "Monthly Interest"
                    : "Lump Sum"}
                </p>
              </div>
            </div>
          </div>

          {agreement.repaymentType === "interest" && (
            <div className="mx-6 mb-5 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Percent size={18} className="text-amber-500 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-text-primary">
                    {agreement.monthlyInterestRate || 0}% Monthly Interest
                  </p>
                  <p className="text-[11px] text-text-secondary">
                    Interest-only payments do not reduce principal
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold text-amber-500">
                {formatCurrency(monthlyInterestDue)}/mo
              </span>
            </div>
          )}

          <div className="h-px bg-border/50 mx-6 mb-6" />

          {/* EMI / Scheduled Navigation */}
          {agreement.repaymentType === "emi" && (
            <div className="flex p-1 bg-black/5 dark:bg-white/5 rounded-2xl mb-4 mx-6">
              <button
                onClick={() => setTimelineFilter("timeline")}
                className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${
                  timelineFilter === "timeline"
                    ? "bg-surface shadow-sm text-text-primary border border-border/50"
                    : "bg-transparent text-text-secondary hover:text-text-primary"
                }`}
              >
                Timeline
              </button>
              <button
                onClick={() => setTimelineFilter("upcoming")}
                className={`flex-1 py-2 rounded-xl text-[13px] font-bold transition-all ${
                  timelineFilter === "upcoming"
                    ? "bg-surface shadow-sm text-text-primary border border-border/50"
                    : "bg-transparent text-text-secondary hover:text-text-primary"
                }`}
              >
                Schedule
              </button>
            </div>
          )}

          {/* Upcoming EMI Schedule View */}
          {agreement.repaymentType === "emi" && timelineFilter === "upcoming" && (
            outstandingPrincipal <= 0.01 ? (
              <div className="px-6 py-10 flex flex-col items-center justify-center text-center">
                <div className="w-12 h-12 bg-success/10 rounded-full flex items-center justify-center mb-3">
                  <CheckCircle2 size={24} className="text-success" />
                </div>
                <h3 className="text-[15px] font-bold text-text-primary mb-1">
                  All scheduled payments are complete
                </h3>
              </div>
            ) : (
              <div className="px-6 space-y-3 pb-6 mt-2">
                {schedule
                  .filter((s) => s.status !== "Paid" && s.status !== "Skipped")
                  .map((item, idx) => (
                    <div
                      key={`${item.monthIndex}-${idx}`}
                      className="flex items-center justify-between p-3 bg-surface border border-border/50 rounded-2xl active:scale-[0.98] transition-transform cursor-pointer"
                      onClick={() =>
                        openPaymentModal(item.monthIndex, item.remainingAmount)
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            item.status === "Overdue"
                              ? "bg-danger/10 text-danger"
                              : item.status === "Partial"
                                ? "bg-amber-500/15 text-amber-500"
                                : "bg-black/5 dark:bg-white/5 text-text-secondary"
                          }`}
                        >
                          {item.status === "Overdue" ? (
                            <AlertCircle size={20} />
                          ) : (
                            <Calendar size={20} />
                          )}
                        </div>
                        <div>
                          <p
                            className={`font-bold text-[16px] leading-tight ${
                              item.status === "Overdue"
                                ? "text-danger"
                                : "text-text-primary"
                            }`}
                          >
                            {formatCurrency(item.remainingAmount)}
                          </p>
                          <p className="text-[12px] font-medium text-text-secondary mt-0.5">
                            {item.status === "Overdue" ? (
                              <span className="text-danger">Overdue · </span>
                            ) : item.status === "Partial" ? (
                              <span className="text-amber-500">
                                Partial (Paid {formatCurrency(item.paidAmount)}) ·{" "}
                              </span>
                            ) : (
                              "Due "
                            )}
                            {DateUtils.formatDateOnly(item.date, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">
                          EMI {item.monthIndex}/{schedule.length}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSkipInstallment(item.monthIndex);
                            }}
                            title="Skip installment"
                            className="p-1.5 rounded-full bg-background border border-border text-text-secondary hover:text-text-primary"
                          >
                            <SkipForward size={11} />
                          </button>
                          <button className="bg-[#1D2939] dark:bg-[#F2F4F7] text-white dark:text-black text-[9px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full">
                            {isLent ? "RECEIVE" : "PAY"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )
          )}

          {/* Timeline View */}
          {(agreement.repaymentType !== "emi" || timelineFilter === "timeline") && (
            <>
              {payments.length > 0 && agreement.repaymentType === "emi" && (
                <div className="flex items-center gap-2 px-6 mb-4">
                  <button
                    onClick={() => setTimelineSubFilter("all")}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${
                      timelineSubFilter === "all"
                        ? "bg-text-primary text-background shadow-sm"
                        : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setTimelineSubFilter("emi")}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${
                      timelineSubFilter === "emi"
                        ? "bg-text-primary text-background shadow-sm"
                        : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    EMI
                  </button>
                  <button
                    onClick={() => setTimelineSubFilter("lumpsum")}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${
                      timelineSubFilter === "lumpsum"
                        ? "bg-text-primary text-background shadow-sm"
                        : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    Lump Sum
                  </button>
                </div>
              )}

              {payments.length > 0 && agreement.repaymentType === "interest" && (
                <div className="flex items-center gap-2 px-6 mb-4">
                  <button
                    onClick={() => setTimelineSubFilter("all")}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${
                      timelineSubFilter === "all"
                        ? "bg-text-primary text-background shadow-sm"
                        : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    All
                  </button>
                  <button
                    onClick={() => setTimelineSubFilter("interest")}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${
                      timelineSubFilter === "interest"
                        ? "bg-text-primary text-background shadow-sm"
                        : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    Interest
                  </button>
                  <button
                    onClick={() => setTimelineSubFilter("principal")}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold uppercase tracking-widest transition-all ${
                      timelineSubFilter === "principal"
                        ? "bg-text-primary text-background shadow-sm"
                        : "text-text-secondary hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    Principal
                  </button>
                </div>
              )}

              {filteredTimelinePayments.length > 0 ? (
                <div className="px-6 space-y-3 pb-6 mt-2">
                  {filteredTimelinePayments.map((p, idx) => (
                    <div
                      key={`${p.id || "payment"}-${idx}`}
                      className="flex items-center justify-between p-3 bg-surface border border-border/50 rounded-2xl active:scale-[0.98] transition-transform cursor-pointer group"
                      onClick={() =>
                        openPaymentModal(p.monthIndex ?? null, p.amount, p)
                      }
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            p.paymentKind === "interest_only"
                              ? "bg-amber-500/15 text-amber-500"
                              : p.monthIndex != null
                                ? "bg-success/10 text-success"
                                : "bg-primary/10 text-primary"
                          }`}
                        >
                          {p.monthIndex != null ? (
                            <CheckCircle2 size={20} />
                          ) : isLent ? (
                            <ArrowDownRight size={20} />
                          ) : (
                            <ArrowUpRight size={20} />
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-[16px] text-text-primary leading-tight">
                            {formatCurrency(p.amount)}
                          </p>
                          <p className="text-[12px] font-medium text-text-secondary mt-0.5">
                            {DateUtils.formatDateOnly(p.date, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}{" "}
                            · {isLent ? "Received" : "Paid"}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-text-tertiary uppercase tracking-widest">
                        {p.paymentKind === "interest_only"
                          ? "INTEREST ONLY"
                          : p.paymentKind === "principal_reduction"
                            ? "PRINCIPAL"
                            : p.monthIndex != null
                              ? `EMI ${p.monthIndex}/${schedule.length}`
                              : p.paymentKind === "one_time"
                                ? "ONE-TIME"
                                : "LUMP SUM"}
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
                    No repayments recorded yet
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </SafeSheetLayout>

      {/* Payment Modal */}
      <AnimatePresence>
        {isPaymentModalOpen && (
          <SafeSheetLayout
            title={editingPayment ? "Edit Repayment" : "Log Repayment"}
            onClose={() => setIsPaymentModalOpen(false)}
            isDragEnabled={true}
            zIndex={130}
            footer={
              <div className="flex space-x-3 w-full">
                {editingPayment && (
                  <button
                    type="button"
                    onClick={() => handleDeletePayment(editingPayment.id)}
                    className="flex-1 py-4 bg-danger/10 text-danger rounded-xl font-bold"
                  >
                    Delete
                  </button>
                )}
                <button
                  type="submit"
                  form="payment-modal-form"
                  disabled={!paymentAmount || !paymentDate || isSavingPayment}
                  className="flex-[2] py-4 bg-brand-gradient text-black font-bold border-0 rounded-xl shadow-lg shadow-primary/20 disabled:opacity-50 active:scale-[0.98] transition-transform"
                >
                  {isSavingPayment
                    ? "Saving..."
                    : editingPayment
                      ? "Save"
                      : "Confirm"}
                </button>
              </div>
            }
          >
            <form
              id="payment-modal-form"
              onSubmit={handleSavePayment}
              className="space-y-6 p-6"
            >
              {!editingPayment && agreement.repaymentType === "emi" && (
                <div>
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-3 block">
                    Payment Type
                  </label>
                  <div className="flex bg-black/5 dark:bg-white/5 rounded-[20px] p-[4px] mb-2">
                    <button
                      type="button"
                      onClick={() => handlePaymentModeChange("emi")}
                      className={`flex-1 py-2 text-[14px] font-bold rounded-[16px] transition-all ${
                        paymentMonthIndex !== null
                          ? "bg-surface shadow-sm text-text-primary"
                          : "text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      EMI Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePaymentModeChange("lumpsum")}
                      className={`flex-1 py-2 text-[14px] font-bold rounded-[16px] transition-all ${
                        paymentMonthIndex === null
                          ? "bg-surface shadow-sm text-text-primary"
                          : "text-text-secondary hover:text-text-primary"
                      }`}
                    >
                      Lump Sum
                    </button>
                  </div>
                </div>
              )}

              {agreement.repaymentType === "interest" && (
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-text-secondary uppercase tracking-widest block">
                    Payment Allocation
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentKind("interest_only");
                        if (monthlyInterestDue > 0 && !editingPayment) {
                          setPaymentAmount(monthlyInterestDue.toFixed(2));
                          setPaymentNote("Monthly Interest Payment");
                        }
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
                        if (!editingPayment) {
                          setPaymentNote("Principal Reduction");
                        }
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
                      ? "Interest-only payments will NOT reduce the principal."
                      : paymentKind === "principal_reduction"
                        ? "Directly reduces outstanding principal and lowers future monthly interest."
                        : "Enter exact principal and interest portions."}
                  </p>
                </div>
              )}

              {paymentMonthIndex !== null && !editingPayment ? (
                <div className="bg-surface border border-border rounded-xl p-5 flex justify-between items-center">
                  <div>
                    <p className="text-[14px] font-bold text-text-primary mb-1">
                      EMI {paymentMonthIndex} of {schedule.length}
                    </p>
                    <p className="text-[12px] font-medium text-text-secondary">
                      Due{" "}
                      {(() => {
                        const row = schedule.find(
                          (s) => s.monthIndex === paymentMonthIndex,
                        );
                        return row
                          ? DateUtils.formatDateOnly(row.date, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "";
                      })()}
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

              {paymentKind === "principal_and_interest" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      Principal Part
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={principalPart}
                      onChange={(e) => setPrincipalPart(e.target.value)}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-[15px]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-text-secondary uppercase tracking-widest mb-1 block">
                      Interest Part
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={interestPart}
                      onChange={(e) => setInterestPart(e.target.value)}
                      className="w-full px-3 py-2.5 bg-background border border-border rounded-xl text-[15px]"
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
                  className="w-full min-w-0 appearance-none px-4 py-3 bg-background border border-border rounded-xl text-[15px] font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                />
              </div>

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
                    <img
                      src={receiptUrl}
                      alt="Receipt"
                      className="max-h-full object-contain"
                    />
                  ) : (
                    <>
                      <Camera size={24} className="mb-2 text-text-secondary" />
                      <span className="text-[14px] font-semibold text-text-secondary">
                        Attach Receipt
                      </span>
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
    document.body,
  );
}
