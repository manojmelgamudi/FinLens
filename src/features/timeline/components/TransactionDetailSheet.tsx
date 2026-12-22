import React from "react";
import { Calendar, Edit2, Trash2, Archive, ArchiveRestore } from "lucide-react";
import { Transaction } from "@/src/features/core/types/types";
import { useHardwareBack } from "@/src/features/core/hooks/useHardwareBack";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { getFinancialMovementColor } from "@/src/features/core/utils/financialColors";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { useToast } from "@/src/features/core/context/ToastContext";

interface Props {
  transaction: Transaction;
  onClose: () => void;
  onDelete: (id: string) => void;
  onEdit?: (transaction: Transaction) => void;
}

export function TransactionDetailSheet({
  transaction,
  onClose,
  onDelete,
  onEdit,
}: Props) {
  const navigate = useNavigate();
  const { toast } = useToast();
  useHardwareBack(true, onClose);
  const groups = useLiveQuery(() => db.groups.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.toArray()) || [];

  const displayContext = {
    people,
    groups,
    recurringItems,
  };
  const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(
    transaction,
    displayContext,
  );

  const groupName = groups.find((g) => g.id === transaction.groupId)?.name;
  const payerName =
    transaction.splitDetails?.payerId === "you"
      ? "You"
      : people.find((p) => p.id === transaction.splitDetails?.payerId)?.name;

  const isIncome = transaction.type === "income" || transaction.type === "refund";

  const { textClass: colorClass } = getFinancialMovementColor({
    type: isIncome ? "income" : "expense",
    status: "completed",
    direction: isIncome ? "in" : "out",
  });

  const handleEdit = () => {
    onClose();
    if (onEdit) {
      onEdit(transaction);
    } else {
      navigate(`/edit/${transaction.id}`);
    }
  };

  const handleDelete = () => {
    onDelete(transaction.id!);
    onClose();
  };

  const handleArchiveToggle = async () => {
    if (!transaction.id || transaction.id.startsWith("occ_")) return;
    const mod = transaction.groupId ? "groups" : "transactions";
    if (transaction.isArchived) {
      await TransactionLifecycleService.restore({
        module: mod,
        recordId: transaction.id,
        recordType: "transaction",
      });
      toast("Transaction restored", "success");
    } else {
      await TransactionLifecycleService.archive({
        module: mod,
        recordId: transaction.id,
        recordType: "transaction",
        allowActiveArchive: true,
      });
      toast("Transaction archived", "success");
    }
    onClose();
  };

  const customFieldEntries = Object.entries(transaction.customFields || {}).filter(
    ([, val]) => val !== undefined && val !== "" && !(Array.isArray(val) && val.length === 0),
  );

  return (
    <SafeSheetLayout
      onClose={onClose}
      isDragEnabled={true}
      singleSwipeClose={true}
      customHeader={
        <div className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 dark:border-white/10 bg-surface dark:bg-transparent z-10 sticky top-0">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 bg-background dark:bg-white/5 border border-border dark:border-white/10 text-text-primary rounded text-[10px] font-bold uppercase tracking-wider">
              {transaction.type.replace(/_/g, " ")}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            {!transaction.id?.startsWith("occ_") && (
              <button
                aria-label={transaction.isArchived ? "Restore" : "Archive"}
                onClick={handleArchiveToggle}
                onPointerDown={(e) => e.stopPropagation()}
                className="p-2.5 bg-background dark:bg-white/10 rounded-full text-text-secondary hover:text-text-primary active:scale-95 transition-all"
                title={transaction.isArchived ? "Restore" : "Archive"}
              >
                {transaction.isArchived ? <ArchiveRestore size={18} /> : <Archive size={18} />}
              </button>
            )}
            <button
              aria-label="Edit"
              onClick={handleEdit}
              onPointerDown={(e) => e.stopPropagation()}
              className="p-2.5 bg-background dark:bg-white/10 rounded-full text-text-secondary hover:text-text-primary active:scale-95 transition-all"
            >
              <Edit2 size={18} />
            </button>
            <button
              aria-label="Delete"
              onClick={handleDelete}
              onPointerDown={(e) => e.stopPropagation()}
              className="p-2.5 bg-background dark:bg-white/10 rounded-full text-red-500 hover:text-red-600 active:scale-95 transition-all"
            >
              <Trash2 size={18} />
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col items-center text-center mb-8">
        <TransactionDisplayIcon
          category={transaction.category}
          subcategory={transaction.title || (transaction as any).merchantName}
          transactionType={transaction.type}
          status="completed"
          className="mb-4 w-16 h-16"
          size={32}
          containerSize={64}
        />
        <h2 className="text-[20px] font-medium text-text-primary mb-1">
          {transaction.title || primaryLabel}
        </h2>
        {secondaryLabel && (
          <p className="text-[14px] font-medium text-text-secondary mb-2">
            {secondaryLabel}
          </p>
        )}
        <h3 className={`text-4xl font-black tracking-tight leading-none ${colorClass}`}>
          {formatCurrency(transaction.splitDetails?.totalAmount || transaction.amount)}
        </h3>
        <span className="text-text-secondary text-[13px] flex items-center justify-center mt-3">
          <Calendar size={14} className="mr-1.5" />
          {transaction.date.includes("T")
            ? DateUtils.formatLocalTimestamp(transaction.date, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })
            : DateUtils.formatDateOnly(transaction.date, {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
        </span>
      </div>

      <div className="bg-background rounded-3xl p-5 border border-border shadow-sm flex flex-col [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0 divide-y divide-border/50">
        <div className="flex justify-between items-center">
          <span className="text-[14px] text-text-secondary font-medium">Category</span>
          <span className="text-[15px] font-semibold text-text-primary">
            {transaction.category}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-[14px] text-text-secondary font-medium">Recorded At</span>
          <span className="text-[15px] font-semibold text-text-primary text-right">
            {new Date(transaction.createdAt).toLocaleString()}
          </span>
        </div>

        {transaction.tags && transaction.tags.length > 0 && (
          <div className="flex justify-between items-center gap-3">
            <span className="text-[14px] text-text-secondary font-medium">Tags</span>
            <span className="text-[14px] font-semibold text-text-primary text-right">
              {transaction.tags.join(", ")}
            </span>
          </div>
        )}

        {transaction.receiptUrl && (
          <div className="flex justify-center">
            <ReceiptViewer receiptUrl={transaction.receiptUrl} />
          </div>
        )}

        {transaction.note &&
          transaction.note.trim().toLowerCase() !==
            (transaction.title || primaryLabel).trim().toLowerCase() && (
            <div>
              <span className="text-[12px] text-text-secondary font-bold uppercase tracking-wider block mb-2">
                Notes
              </span>
              <p className="text-[15px] text-text-primary bg-surface p-4 rounded-2xl border border-border">
                {transaction.note}
              </p>
            </div>
          )}

        {transaction.groupId && (
          <div className="flex justify-between items-center">
            <span className="text-[14px] text-text-secondary font-medium">Group</span>
            <span className="text-[15px] font-semibold text-text-primary">
              {groupName || "Unknown Group"}
            </span>
          </div>
        )}

        {transaction.splitDetails && (
          <div className="flex justify-between items-center">
            <span className="text-[14px] text-text-secondary font-medium">Paid By</span>
            <span className="text-[15px] font-semibold text-text-primary">
              {payerName || "Unknown Person"}
            </span>
          </div>
        )}

        {transaction.personalShare !== undefined && (
          <div className="flex justify-between items-center">
            <span className="text-[14px] text-text-secondary font-medium">Your Share</span>
            <span className="text-[15px] font-semibold text-text-primary">
              {formatCurrency(transaction.personalShare)}
            </span>
          </div>
        )}

        {customFieldEntries.map(([key, val]) => (
          <div key={key} className="flex justify-between items-center gap-3">
            <span className="text-[13px] text-text-secondary font-medium capitalize">
              {key.replace(/^custom_/, "").replace(/_[a-z0-9]+$/, "").replace(/_/g, " ")}
            </span>
            <span className="text-[14px] font-semibold text-text-primary text-right">
              {Array.isArray(val) ? val.join(", ") : String(val)}
            </span>
          </div>
        ))}
      </div>
    </SafeSheetLayout>
  );
}
