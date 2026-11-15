import React, { useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { Button } from "@/src/features/core/components/Button";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { RecurringOccurrenceService } from "../services/RecurringOccurrenceService";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { useToast } from "@/src/features/core/context/ToastContext";
import { CheckCircle2, FastForward, Clock, FileText, Loader2, Edit3, X, Archive, ArchiveRestore, Camera, } from "lucide-react";
import { getLocalTodayDate } from "@/src/features/core/utils/date-policy";
import { motion, AnimatePresence } from "motion/react";
import { EventBus } from "@/src/features/core/services/EventBus";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { archiveNotificationId,
  unarchiveNotificationId,
  isNotificationArchived,
} from "@/src/features/notifications/utils/archiveUtils";

interface PaymentActionSheetProps {
  occurrenceId?: string;
  transactionId?: string;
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

export function PaymentActionSheet({ occurrenceId, transactionId, defaultAmount, defaultDate, defaultTitle, defaultSubtitle, defaultViewState, hideAccountSelection, onClose, onViewDetails, onEditTransaction }: PaymentActionSheetProps) {
  const { toast } = useToast();
  const occurrence = useLiveQuery(() => occurrenceId ? db.recurringOccurrences.get(occurrenceId) : undefined, [occurrenceId]);
  const item = useLiveQuery(() => occurrence ? db.recurringItems.get(occurrence.recurringId) : undefined, [occurrence]);
  
  const transaction = useLiveQuery(() => transactionId ? db.transactions.get(transactionId) : undefined, [transactionId]);
  
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  
  const [viewState, setViewState] = useState<"options" | "confirm" | "remind">(defaultViewState || "options");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Edit states for confirmation
  const [confirmAmount, setConfirmAmount] = useState<string>(() => {
    if (defaultAmount !== undefined && defaultAmount !== null && !isNaN(defaultAmount) && defaultAmount > 0) {
      return defaultAmount.toString();
    }
    return "";
  });
  const [confirmDate, setConfirmDate] = useState<string>(() => {
    if (defaultDate) {
      return DateUtils.getCalendarDate(defaultDate);
    }
    return "";
  });

  const [receiptUrl, setReceiptUrl] = useState("");
  const [confirmAccountId, setConfirmAccountId] = useState<string>("");

  useEffect(() => {
    if (!confirmAmount) {
      if (defaultAmount !== undefined && defaultAmount !== null && !isNaN(defaultAmount) && defaultAmount > 0) {
        setConfirmAmount(defaultAmount.toString());
      } else if (occurrence) {
        setConfirmAmount(occurrence.amount.toString());
      } else if (transaction) {
        setConfirmAmount(transaction.amount.toString());
      }
    }

    if (!confirmDate) {
      if (defaultDate) {
        setConfirmDate(DateUtils.getCalendarDate(defaultDate));
      } else if (occurrence?.occurrenceDate) {
        setConfirmDate(DateUtils.getCalendarDate(occurrence.occurrenceDate));
      } else if (transaction) {
        const tDate = transaction.dueDate || transaction.repaymentPlan?.dueDate || transaction.date;
        setConfirmDate(tDate ? DateUtils.getCalendarDate(tDate) : DateUtils.todayCalendarDate());
      } else {
        setConfirmDate(DateUtils.todayCalendarDate());
      }
    }

    if (!confirmAccountId) {
      if (transaction && transaction.accountId) {
        setConfirmAccountId(transaction.accountId);
      } else if (accounts.length > 0) {
        setConfirmAccountId(accounts[0].id);
      }
    }
  }, [occurrence, transaction, defaultAmount, defaultDate, accounts, confirmAmount, confirmDate, confirmAccountId]);

  if (!occurrence && !transaction) return null;
  if (occurrenceId && (!occurrence || !item)) return null;

  const isIncome = occurrenceId 
    ? item?.type === "recurring_income"
    : ["income", "loan_received", "refund"].includes(transaction?.type || "");
    
  const entityName = defaultTitle || (occurrenceId ? item?.name : (transaction?.note || transaction?.category || "Payment"));
  const entitySubtitle = defaultSubtitle || (occurrenceId ? item?.category : transaction?.category);
  const entityAmount = defaultAmount !== undefined ? defaultAmount : (occurrenceId ? occurrence!.amount : transaction!.amount);
  
  const getStatusString = () => {
    const rawDueDate = occurrenceId
      ? (occurrence?.occurrenceDate || defaultDate)
      : (transaction?.dueDate || defaultDate || transaction?.date);

    if (!rawDueDate) return "UPCOMING";

    const formattedDate = DateUtils.formatDateOnly(rawDueDate, {
      month: "short",
      day: "numeric",
      year: "numeric"
    });

    let statusPrefix = "DUE";

    if (occurrenceId && occurrence?.status === "overdue") {
      statusPrefix = "OVERDUE";
    } else if (DateUtils.isToday(rawDueDate)) {
      statusPrefix = "DUE TODAY";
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

  const handleMarkPaid = async () => {
    if (!confirmAmount || !confirmDate || (!hideAccountSelection && !confirmAccountId)) {
      toast("Please fill all details", "error");
      return;
    }
    if (isLoading) return;

    setIsLoading(true);
    try {
      const dStr = DateUtils.serializeDateOnly(confirmDate);
      
      if (occurrenceId) {
        await RecurringOccurrenceService.markPaid(occurrence!.id!, {
          amount: Number(confirmAmount),
          date: dStr as string,
          accountId: confirmAccountId,
          category: item!.category,
          note: item!.name,
          receiptUrl: receiptUrl || undefined,
        });
      } else if (transactionId) {
        if (transaction!.type === "loan_given" || transaction!.type === "loan_received") {
          await TransactionEngine.add({
            amount: Number(confirmAmount),
            date: dStr as string,
            accountId: hideAccountSelection ? undefined : confirmAccountId,
            type: transaction!.type === "loan_given" ? "refund" : "loan_payment",
            loanId: transaction!.id,
            personId: transaction!.personId,
            category: "Person Ledger",
            note: defaultTitle || `Repayment for ${entityName}`,
            receiptUrl: receiptUrl || undefined,
          });
        } else {
          await TransactionEngine.update(transactionId, {
            amount: Number(confirmAmount),
            date: dStr as string,
            accountId: hideAccountSelection ? undefined : confirmAccountId,
            dueDate: undefined,
            isPending: false,
            receiptUrl: receiptUrl || undefined,
          });
        }
      }
      toast(`${entityName} marked as ${isIncome ? "received" : "paid"}`, "success");
      onClose();
    } catch (e: any) {
      toast(e.message || "Failed to mark paid", "error");
      setIsLoading(false);
    }
  };

  const notificationId = occurrenceId
    ? `occ_${occurrenceId}`
    : transactionId
    ? `tx_${transactionId}`
    : "";

  const isArchived = notificationId ? isNotificationArchived(notificationId) : false;

  const handleArchiveToggle = async () => {
    if (isLoading || !notificationId) return;
    setIsLoading(true);
    try {
      if (isArchived) {
        unarchiveNotificationId(notificationId);
        toast("Notification unarchived", "success");
      } else {
        archiveNotificationId(notificationId);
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
        await TransactionEngine.update(transactionId, { dueDate: dStr });
      }
      toast(`Reminder delayed by ${days} days`, "success");
      onClose();
    } catch (e: any) {
      toast(e.message || "Failed to delay reminder", "error");
      setIsLoading(false);
    }
  };

  const renderOptions = () => (
    <div className="space-y-6">
      <div className="text-center space-y-2 mb-4">
        <h3 className="text-[22px] font-bold text-text-primary">{entityName}</h3>
        {entitySubtitle && <p className="text-[14px] font-medium text-text-secondary">{entitySubtitle}</p>}
        <p className={`text-[28px] font-black ${isIncome ? "text-financial-income" : "text-text-primary"}`}>
          {formatCurrency(entityAmount)}
        </p>
        <p className="text-[14px] font-semibold text-text-secondary uppercase tracking-widest">
          {getStatusString()}
        </p>
      </div>

      <div className="space-y-3">
        <Button
          onClick={() => {
            if (!confirmAmount) {
              const amt = defaultAmount !== undefined && defaultAmount > 0
                ? defaultAmount.toString()
                : occurrence
                  ? occurrence.amount.toString()
                  : transaction
                    ? transaction.amount.toString()
                    : "";
              if (amt) setConfirmAmount(amt);
            }
            if (!confirmDate) {
              const dt = defaultDate
                ? DateUtils.getCalendarDate(defaultDate)
                : occurrence
                  ? DateUtils.getCalendarDate(occurrence.occurrenceDate)
                  : transaction
                    ? DateUtils.getCalendarDate(transaction.dueDate || transaction.repaymentPlan?.dueDate || transaction.date)
                    : DateUtils.todayCalendarDate();
              setConfirmDate(dt || DateUtils.todayCalendarDate());
            }
            setViewState("confirm");
          }}
          fullWidth
          leftIcon={<CheckCircle2 size={20} />}
        >
          Mark as {isIncome ? "Received" : "Paid"}
        </Button>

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

        <button
          onClick={() => setViewState("remind")}
          className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
        >
          <Clock size={20} className="text-text-secondary" />
          <span>Remind me later</span>
        </button>

        {occurrenceId && onViewDetails && (
          <button
            onClick={() => {
              onClose();
              onViewDetails(item!.id!);
            }}
            className="w-full flex items-center space-x-3 p-4 bg-surface hover:bg-black/5 dark:hover:bg-surface/5 border border-border rounded-2xl text-text-primary font-semibold transition-colors"
          >
            <FileText size={20} className="text-text-secondary" />
            <span>View recurring details</span>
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
    <div className="space-y-5">
      <div className="flex items-center space-x-3 mb-2">
        <button onClick={() => setViewState("options")} className="p-2 -ml-2 rounded-full text-text-secondary">
          <X size={20} />
        </button>
        <h3 className="text-[18px] font-bold text-text-primary">Confirm Details</h3>
      </div>

      <div>
        <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
          Actual Amount
        </label>
        <input
          type="number"
          step="0.01"
          value={confirmAmount}
          onChange={(e) => setConfirmAmount(e.target.value)}
          className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[17px] font-bold text-text-primary focus:outline-none focus:border-primary"
        />
      </div>

      <div>
        <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
          Payment Date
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
        <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
          Attachment
        </label>
        <button
          type="button"
          onClick={() => setShowReceiptPicker(true)}
          className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border bg-background rounded-xl cursor-pointer hover:bg-border transition-colors overflow-hidden relative"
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

      {!hideAccountSelection && (
        <div>
          <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">
            {isIncome ? "Received In" : "Paid From"}
          </label>
          <select
            value={confirmAccountId}
            onChange={(e) => setConfirmAccountId(e.target.value)}
            className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[17px] font-semibold text-text-primary focus:outline-none focus:border-primary"
          >
            {accounts.map(acc => (
              <option key={acc.id} value={acc.id}>{acc.name} ({formatCurrency(acc.balance)})</option>
            ))}
          </select>
        </div>
      )}

      <div className="pt-4">
        <Button
          onClick={handleMarkPaid}
          isLoading={isLoading}
          disabled={!confirmAmount || !confirmDate || (!hideAccountSelection && !confirmAccountId)}
          fullWidth
          leftIcon={<CheckCircle2 size={20} />}
        >
          Confirm Payment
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
        { label: "Later Today", days: 0.5 },
        { label: "Tomorrow", days: 1 },
        { label: "In 3 Days", days: 3 },
      ].map(opt => (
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
