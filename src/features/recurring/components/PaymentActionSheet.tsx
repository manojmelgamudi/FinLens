import React, { useState, useEffect, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { ModuleIdentifier } from "@/src/features/core/types/types";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { Button } from "@/src/features/core/components/Button";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { RecurringOccurrenceService } from "../services/RecurringOccurrenceService";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { PeopleEngine } from "@/src/features/people/utils/peopleEngine";
import { LoanEngine } from "@/src/features/loans/utils/loans";
import { round2 } from "@/src/features/core/utils/FinancialEngine";
import { useToast } from "@/src/features/core/context/ToastContext";
import {
  CheckCircle2,
  Clock,
  FileText,
  Edit3,
  X,
  Archive,
  ArchiveRestore,
  Camera,
  Split,
} from "lucide-react";
import { getLocalTodayDate, isFutureDate } from "@/src/features/core/utils/date-policy";
import { motion, AnimatePresence } from "motion/react";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import {
  archiveNotificationId,
  unarchiveNotificationId,
  isNotificationArchived,
} from "@/src/features/notifications/utils/archiveUtils";

interface PaymentActionSheetProps {
  occurrenceId?: string;
  transactionId?: string;
  agreementId?: string;
  loanId?: string;
  monthIndex?: number;
  defaultAmount?: number;
  defaultDate?: string;
  defaultTitle?: string;
  defaultSubtitle?: string;
  onClose: () => void;
  defaultViewState?: "options" | "confirm" | "remind";
  hideAccountSelection?: boolean;
  onViewDetails?: (id: string) => void;
  onEditTransaction?: (id: string) => void;
}

export function PaymentActionSheet({
  occurrenceId,
  transactionId,
  agreementId,
  loanId,
  monthIndex,
  defaultAmount,
  defaultDate,
  defaultTitle,
  defaultSubtitle,
  defaultViewState,
  onClose,
  onViewDetails,
  onEditTransaction,
}: PaymentActionSheetProps) {
  const { toast } = useToast();
  const occurrence = useLiveQuery(
    () => (occurrenceId ? db.recurringOccurrences.get(occurrenceId) : undefined),
    [occurrenceId],
  );
  const item = useLiveQuery(
    () => (occurrence ? db.recurringItems.get(occurrence.recurringId) : undefined),
    [occurrence],
  );
  const transaction = useLiveQuery(
    () => (transactionId ? db.transactions.get(transactionId) : undefined),
    [transactionId],
  );
  const agreement = useLiveQuery(
    () => (agreementId ? db.peopleAgreements.get(agreementId) : undefined),
    [agreementId],
  );
  const agreementPerson = useLiveQuery(
    () => (agreement ? db.people.get(agreement.personId) : undefined),
    [agreement],
  );
  const agreementRepayments =
    useLiveQuery(
      () =>
        agreementId
          ? db.peopleRepayments
              .where("agreementId")
              .equals(agreementId)
              .filter((r) => !r.isDeleted)
              .toArray()
          : [],
      [agreementId],
    ) || [];
  const loan = useLiveQuery(
    () => (loanId ? db.loans.get(loanId) : undefined),
    [loanId],
  );
  const loanRepayments =
    useLiveQuery(
      () =>
        loanId
          ? db.debtRepayments
              .where("loanId")
              .equals(loanId)
              .filter((r) => !r.isDeleted)
              .toArray()
          : [],
      [loanId],
    ) || [];

  const [viewState, setViewState] = useState<"options" | "confirm" | "remind">(
    defaultViewState || "options",
  );
  const [isPartialMode, setIsPartialMode] = useState(false);
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const idempotencyKeyRef = useRef<string>(uuidv4());

  const [confirmAmount, setConfirmAmount] = useState<string>(() => {
    if (defaultAmount !== undefined && defaultAmount !== null && !isNaN(defaultAmount) && defaultAmount > 0) {
      return defaultAmount.toString();
    }
    return "";
  });
  const [confirmDate, setConfirmDate] = useState<string>(() => {
    if (defaultDate) {
      const cal = DateUtils.getCalendarDate(defaultDate);
      const todayYmd = getLocalTodayDate();
      return cal > todayYmd ? todayYmd : cal;
    }
    return "";
  });
  const [confirmNote, setConfirmNote] = useState<string>("");
  const [receiptUrl, setReceiptUrl] = useState("");

  const activeModule: ModuleIdentifier = occurrenceId
    ? "recurring"
    : agreementId
      ? "people"
      : loanId
        ? "debts"
        : transaction?.groupId
          ? "groups"
          : "transactions";

  const activeRecordId =
    occurrenceId || agreementId || loanId || transactionId || "";

  const notificationId = occurrenceId
    ? `occ_${occurrenceId}`
    : agreementId
      ? `pag_${agreementId}`
      : loanId
        ? `debt_${loanId}`
        : transactionId
          ? `tx_${transactionId}`
          : "";

  const syncedNotification = useLiveQuery(
    () =>
      notificationId
        ? db.notificationRecords.get(`notif_${notificationId}`)
        : undefined,
    [notificationId],
  );

  const agreementAnalysis =
    agreement && PeopleEngine.analyzeAgreement(agreement, agreementRepayments);
  const loanAnalysis = loan && LoanEngine.analyze(loan, loanRepayments);

  const nextAgreementRow = agreementAnalysis?.schedule.find(
    (r) =>
      (monthIndex != null ? r.monthIndex === monthIndex : true) &&
      r.status !== "Paid" &&
      r.status !== "Skipped",
  );
  const nextLoanRow = loanAnalysis?.schedule.find(
    (r) =>
      (monthIndex != null ? r.monthIndex === monthIndex : true) &&
      r.status !== "Paid" &&
      r.status !== "Skipped",
  );

  const remainingOccurrenceAmount = occurrence
    ? occurrence.status === "partial"
      ? round2(Math.max(0, occurrence.remainingAmount ?? occurrence.amount - (occurrence.paidAmount || 0)))
      : round2(occurrence.remainingAmount ?? occurrence.amount)
    : 0;

  const remainingTransactionAmount = transaction
    ? transaction.status === "partial"
      ? round2(Math.max(0, transaction.remainingAmount ?? Math.abs(transaction.amount) - (transaction.paidAmount || 0)))
      : round2(transaction.remainingAmount ?? Math.abs(transaction.amount))
    : 0;

  const remainingAmount = occurrenceId
    ? remainingOccurrenceAmount
    : agreementId
      ? round2(
          nextAgreementRow?.remainingAmount ||
            agreementAnalysis?.outstandingPrincipal ||
            defaultAmount ||
            0,
        )
      : loanId
        ? round2(
            nextLoanRow?.remainingAmount ||
              loanAnalysis?.outstandingPrincipal ||
              defaultAmount ||
              0,
          )
        : remainingTransactionAmount || defaultAmount || 0;

  const paidSoFar = occurrenceId
    ? round2(occurrence?.paidAmount || 0)
    : agreementId
      ? round2(nextAgreementRow?.paidAmount || 0)
      : loanId
        ? round2(nextLoanRow?.paidAmount || 0)
        : round2(transaction?.paidAmount || 0);

  useEffect(() => {
    if (!confirmAmount && remainingAmount > 0 && !isPartialMode) {
      setConfirmAmount(remainingAmount.toString());
    }

    if (!confirmDate) {
      const todayYmd = getLocalTodayDate();
      if (defaultDate) {
        const dCal = DateUtils.getCalendarDate(defaultDate);
        setConfirmDate(dCal > todayYmd ? todayYmd : dCal);
      } else if (occurrence?.occurrenceDate) {
        const occYmd = DateUtils.getCalendarDate(occurrence.occurrenceDate);
        setConfirmDate(occYmd > todayYmd ? todayYmd : occYmd);
      } else if (transaction) {
        const tDate = transaction.dueDate || transaction.repaymentPlan?.dueDate || transaction.date;
        const tCal = tDate ? DateUtils.getCalendarDate(tDate) : todayYmd;
        setConfirmDate(tCal > todayYmd ? todayYmd : tCal);
      } else {
        setConfirmDate(todayYmd);
      }
    }

    if (!confirmNote && item?.notes) {
      setConfirmNote(item.notes);
    }
  }, [
    occurrence,
    item,
    transaction,
    remainingAmount,
    defaultDate,
    confirmAmount,
    confirmDate,
    confirmNote,
    isPartialMode,
  ]);

  if (!occurrence && !transaction && !agreement && !loan) return null;
  if (occurrenceId && (!occurrence || !item)) return null;
  if (agreementId && !agreement) return null;
  if (loanId && !loan) return null;

  const isIncome = occurrenceId
    ? item?.type === "recurring_income"
    : agreementId
      ? agreement?.direction === "lent"
      : loanId
        ? loan?.type === "given"
        : ["income", "loan_received", "refund"].includes(transaction?.type || "");

  const entityName =
    defaultTitle ||
    (occurrenceId
      ? item?.name
      : agreementId
        ? `${agreement?.direction === "lent" ? "Receive from" : "Pay"} ${agreementPerson?.name || "Person"}`
        : loanId
          ? loan?.name || loan?.creditorName || "Debt Payment"
          : transaction?.title || transaction?.category || "Payment");

  const entitySubtitle =
    defaultSubtitle ||
    (occurrenceId
      ? item?.category
      : agreementId
        ? agreement?.title || "People Agreement"
        : loanId
          ? loan?.creditorType?.replace("_", " ") || "Debt"
          : transaction?.category);

  const entityAmount = remainingAmount > 0 ? remainingAmount : defaultAmount || 0;

  const liveStatus =
    occurrenceId && occurrence
      ? RecurringOccurrenceService.computeStatus(occurrence, DateUtils.todayCalendarDate(), item)
      : undefined;

  const getStatusString = () => {
    const rawDueDate = occurrenceId
      ? occurrence?.occurrenceDate || defaultDate
      : agreementId
        ? nextAgreementRow?.date || agreement?.dueDate || defaultDate
        : loanId
          ? nextLoanRow?.date || loan?.dueDate || defaultDate
          : transaction?.dueDate || defaultDate || transaction?.date;

    if (!rawDueDate) return paidSoFar > 0 ? "PARTIAL" : "UPCOMING";

    const formattedDate = DateUtils.formatDateOnly(rawDueDate, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    let statusPrefix = "UPCOMING";
    if (liveStatus === "partial" || paidSoFar > 0) {
      statusPrefix = "PARTIAL";
    } else if (liveStatus === "overdue") {
      statusPrefix = "OVERDUE";
    } else if (liveStatus === "pending") {
      statusPrefix = DateUtils.isToday(rawDueDate) ? "DUE TODAY • PENDING" : "PENDING";
    } else if (DateUtils.isTomorrow(rawDueDate)) {
      statusPrefix = "DUE TOMORROW";
    } else {
      const calDate = DateUtils.getCalendarDate(rawDueDate);
      const todayCalDate = DateUtils.todayCalendarDate();
      if (calDate && calDate < todayCalDate) {
        statusPrefix = "OVERDUE";
      }
    }

    return formattedDate ? `${statusPrefix} • ${formattedDate}` : statusPrefix;
  };

  const openConfirmView = (partial: boolean) => {
    setIsPartialMode(partial);
    idempotencyKeyRef.current = uuidv4();
    if (partial) {
      setConfirmAmount("");
    } else if (entityAmount > 0) {
      setConfirmAmount(entityAmount.toString());
    }
    setViewState("confirm");
  };

  const handleConfirmPayment = async () => {
    const amt = Number(confirmAmount);
    if (!confirmAmount || !Number.isFinite(amt) || amt <= 0 || !confirmDate) {
      toast("Please enter valid amount and date", "error");
      return;
    }
    if (isFutureDate(confirmDate)) {
      toast("Future dates are not allowed", "error");
      return;
    }
    if (isLoading) return;

    setIsLoading(true);
    try {
      const dStr = DateUtils.serializeDateOnly(confirmDate) as string;
      const shouldRecordPartial =
        isPartialMode || (entityAmount > 0 && amt < entityAmount - 0.01);

      const commonInput = {
        module: activeModule,
        recordId: activeRecordId,
        amount: amt,
        date: dStr,
        note: confirmNote.trim() || undefined,
        receiptUrl: receiptUrl || undefined,
        monthIndex:
          monthIndex ??
          nextAgreementRow?.monthIndex ??
          nextLoanRow?.monthIndex,
        idempotencyKey: idempotencyKeyRef.current,
      };

      const res = shouldRecordPartial
        ? await TransactionLifecycleService.partialPayment(commonInput)
        : await TransactionLifecycleService.markPaid(commonInput);

      toast(
        res.newStatus === "partial"
          ? `${entityName} partial payment recorded`
          : `${entityName} marked as ${isIncome ? "received" : "paid"}`,
        "success",
      );
      onClose();
    } catch (e: any) {
      toast(e.message || "Failed to confirm payment", "error");
      setIsLoading(false);
    }
  };

  const handleSkip = async () => {
    if (!activeRecordId || isLoading) return;
    setIsLoading(true);
    try {
      await TransactionLifecycleService.skip({
        module: activeModule,
        recordId: activeRecordId,
        monthIndex:
          monthIndex ??
          nextAgreementRow?.monthIndex ??
          nextLoanRow?.monthIndex,
        idempotencyKey: idempotencyKeyRef.current,
      });
      toast(`${entityName} skipped`, "success");
      onClose();
    } catch (e: any) {
      toast(e.message || "Failed to skip payment", "error");
      setIsLoading(false);
    }
  };

  const isArchived =
    syncedNotification != null
      ? !!(syncedNotification.isArchived || syncedNotification.status === "archived")
      : notificationId
        ? isNotificationArchived(notificationId)
        : false;

  const handleArchiveToggle = async () => {
    if (isLoading || !notificationId) return;
    setIsLoading(true);
    try {
      if (isArchived) {
        unarchiveNotificationId(notificationId, {
          module: activeModule,
          recordId: activeRecordId,
        });
        toast("Notification unarchived", "success");
      } else {
        archiveNotificationId(notificationId, {
          module: activeModule,
          recordId: activeRecordId,
          title: entityName || "Notification",
          subtitle: entitySubtitle,
          amount: entityAmount,
          dueDate: defaultDate ? DateUtils.getCalendarDate(defaultDate) : undefined,
        });
        toast("Notification archived", "success");
      }
      onClose();
    } catch (e: any) {
      toast(e.message || "Failed to update notification", "error");
      setIsLoading(false);
    }
  };

  const handleRemindLater = async (days: number) => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const dStr = DateUtils.addCalendarDays(DateUtils.todayCalendarDate(), days);
      if (occurrenceId) {
        await RecurringOccurrenceService.remindLater(occurrence!.id!, dStr);
      } else if (transactionId) {
        await TransactionLifecycleService.edit({
          module: activeModule,
          recordId: transactionId,
          recordType: "transaction",
          updates: { dueDate: dStr },
        });
      }
      toast(`Reminder delayed by ${days} day${days === 1 ? "" : "s"}`, "success");
      onClose();
    } catch (e: any) {
      toast(e.message || "Failed to delay reminder", "error");
      setIsLoading(false);
    }
  };

  const canSkip =
    Boolean(occurrenceId) ||
    Boolean(transactionId) ||
    (Boolean(agreementId) && agreement?.repaymentType === "emi") ||
    (Boolean(loanId) && loan?.repaymentType === "emi");

  const renderOptions = () => (
    <div className="space-y-6">
      <div className="text-center space-y-2 mb-4">
        <h3 className="text-[22px] font-bold text-text-primary">{entityName}</h3>
        {entitySubtitle && (
          <p className="text-[14px] font-medium text-text-secondary">{entitySubtitle}</p>
        )}
        <p className={`text-[28px] font-black ${isIncome ? "text-financial-income" : "text-text-primary"}`}>
          {formatCurrency(entityAmount)}
        </p>
        {paidSoFar > 0 && (
          <p className="text-[12px] font-semibold text-primary">
            Paid so far: {formatCurrency(paidSoFar)} • Remaining: {formatCurrency(entityAmount)}
          </p>
        )}
        <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest">
          {getStatusString()}
        </p>
        {occurrence?.paymentDeadline && occurrence.paymentDeadline !== occurrence.occurrenceDate && (
          <p className="text-[12px] text-text-secondary">
            Deadline: {DateUtils.formatDateOnly(occurrence.paymentDeadline, { month: "short", day: "numeric", year: "numeric" })}
          </p>
        )}
      </div>

      <div className="space-y-3">
        <Button
          onClick={() => openConfirmView(false)}
          fullWidth
          leftIcon={<CheckCircle2 size={20} />}
        >
          Mark as {isIncome ? "Received" : "Paid"}
        </Button>

        <button
          onClick={() => openConfirmView(true)}
          disabled={isLoading}
          className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
        >
          <Split size={20} className="text-primary" />
          <span>Record Partial Payment</span>
        </button>

        {canSkip && (
          <button
            onClick={handleSkip}
            disabled={isLoading}
            className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
          >
            <X size={20} className="text-text-secondary" />
            <span>Skip this cycle</span>
          </button>
        )}

        {(occurrenceId || transactionId) && (
          <button
            onClick={() => setViewState("remind")}
            className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
          >
            <Clock size={20} className="text-text-secondary" />
            <span>Remind me later</span>
          </button>
        )}

        <button
          onClick={handleArchiveToggle}
          disabled={isLoading}
          className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
        >
          {isArchived ? (
            <ArchiveRestore size={20} className="text-text-secondary" />
          ) : (
            <Archive size={20} className="text-text-secondary" />
          )}
          <span>{isArchived ? "Unarchive notification" : "Archive notification"}</span>
        </button>

        {(occurrenceId || agreementId || loanId) && onViewDetails && (
          <button
            onClick={() => {
              onClose();
              onViewDetails(
                occurrenceId ? item!.id! : agreementId ? agreement!.personId : loanId!,
              );
            }}
            className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
          >
            <FileText size={20} className="text-text-secondary" />
            <span>
              {occurrenceId
                ? "View recurring details"
                : agreementId
                  ? "View person ledger"
                  : "View debt details"}
            </span>
          </button>
        )}

        {transactionId && onEditTransaction && (
          <button
            onClick={() => {
              onClose();
              onEditTransaction(transactionId);
            }}
            className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
          >
            <Edit3 size={20} className="text-text-secondary" />
            <span>Edit payment details</span>
          </button>
        )}
      </div>
    </div>
  );

  const renderConfirm = () => (
    <div className="space-y-4">
      <div className="flex items-center space-x-3 mb-2">
        <button onClick={() => setViewState("options")} className="p-2 -ml-2 rounded-full text-text-secondary">
          <X size={20} />
        </button>
        <h3 className="text-[18px] font-bold text-text-primary">
          {isPartialMode
            ? `Record Partial ${isIncome ? "Receipt" : "Payment"}`
            : `Confirm ${isIncome ? "Receipt" : "Payment"}`}
        </h3>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5 ml-1">
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider">
            {isPartialMode ? "Partial Amount" : "Actual Amount"}
          </label>
          {entityAmount > 0 && (
            <span className="text-[12px] font-semibold text-text-secondary">
              Due: {formatCurrency(entityAmount)}
            </span>
          )}
        </div>
        <input
          type="number"
          step="0.01"
          placeholder={isPartialMode ? `Up to ${entityAmount}` : undefined}
          value={confirmAmount}
          onChange={(e) => setConfirmAmount(e.target.value)}
          className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[17px] font-bold text-text-primary focus:outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-1.5 ml-1">
          Actual {isIncome ? "Received" : "Payment"} Date
        </label>
        <input
          type="date"
          max={getLocalTodayDate()}
          value={confirmDate}
          onChange={(e) => {
            const val = e.target.value;
            if (val && val > getLocalTodayDate()) return;
            setConfirmDate(val);
          }}
          className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[17px] font-semibold text-text-primary focus:outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-1.5 ml-1">
          Notes (Optional)
        </label>
        <input
          type="text"
          placeholder="Add payment note..."
          value={confirmNote}
          onChange={(e) => setConfirmNote(e.target.value)}
          className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[15px] text-text-primary focus:outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-1.5 ml-1">
          Attachment
        </label>
        <button
          type="button"
          onClick={() => setShowReceiptPicker(true)}
          className="flex flex-col items-center justify-center w-full h-28 border-2 border-dashed border-border bg-background rounded-xl cursor-pointer hover:bg-border/30 transition-colors overflow-hidden relative"
        >
          {receiptUrl ? (
            <img src={receiptUrl} alt="Receipt" className="max-h-full object-contain" />
          ) : (
            <>
              <Camera size={22} className="mb-1.5 text-text-secondary" />
              <span className="text-[13px] font-semibold text-text-secondary">Attach Receipt</span>
            </>
          )}
        </button>
      </div>

      <div className="pt-2">
        <Button
          onClick={handleConfirmPayment}
          isLoading={isLoading}
          disabled={!confirmAmount || Number(confirmAmount) <= 0 || !confirmDate}
          fullWidth
          leftIcon={<CheckCircle2 size={20} />}
        >
          {isPartialMode
            ? `Save Partial ${isIncome ? "Receipt" : "Payment"}`
            : `Confirm ${isIncome ? "Receipt" : "Payment"}`}
        </Button>
      </div>
    </div>
  );

  const renderRemind = () => (
    <div className="space-y-4">
      <div className="flex items-center space-x-3 mb-4">
        <button onClick={() => setViewState("options")} className="p-2 -ml-2 rounded-full text-text-secondary">
          <X size={20} />
        </button>
        <h3 className="text-[18px] font-bold text-text-primary">Remind me...</h3>
      </div>

      {[
        { label: "Tomorrow", days: 1 },
        { label: "In 3 Days", days: 3 },
        { label: "In 7 Days", days: 7 },
      ].map((opt) => (
        <button
          key={opt.label}
          onClick={() => handleRemindLater(opt.days)}
          disabled={isLoading}
          className="w-full p-4 bg-surface border border-border rounded-xl text-[16px] font-bold text-text-primary hover:bg-black/5 dark:hover:bg-surface/5 transition-colors"
        >
          {opt.label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <SafeSheetLayout onClose={onClose} isDragEnabled={!isLoading}>
        <AnimatePresence mode="wait">
          <motion.div
            key={viewState}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {viewState === "options" && renderOptions()}
            {viewState === "confirm" && renderConfirm()}
            {viewState === "remind" && renderRemind()}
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
    </>
  );
}

