import React, { useState } from "react";
import { X, Calendar, Edit2, Trash2 } from "lucide-react";
import { Transaction } from "@/src/features/core/types/types";
import { useHardwareBack } from "@/src/features/core/hooks/useHardwareBack";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { getFinancialMovementColor } from "@/src/features/core/utils/financialColors";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { PaymentActionSheet } from "@/src/features/recurring/components/PaymentActionSheet";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { AnimatePresence } from "motion/react";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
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
  onEdit
}: Props) {
  const [isPaymentSheetOpen, setIsPaymentSheetOpen] = useState(false);
  const navigate = useNavigate();
  useHardwareBack(true, onClose);
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const investments = useLiveQuery(() => db.investments.toArray()) || [];
  const groups = useLiveQuery(() => db.groups.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.toArray()) || [];
  const loans = useLiveQuery(() => db.loans.toArray()) || [];

  const displayContext = {
    people,
    groups,
    recurringItems,
    investments,
    loans,
    accounts
  };
  const { primaryLabel, secondaryLabel } = resolveTransactionDisplay(transaction, displayContext);
  
  const accountName = accounts.find(
    (a) => a.id === transaction.accountId,
  )?.name;
  const toAccountName = accounts.find(
    (a) => a.id === transaction.toAccountId,
  )?.name;
  
  const investmentName = investments.find(
    (i) => i.id === transaction.investmentId
  )?.name;
  
  const groupName = groups.find(
    (g) => g.id === transaction.groupId
  )?.name;
  
  const payerName = transaction.splitDetails?.payerId === "you" 
    ? "You" 
    : people.find((p) => p.id === transaction.splitDetails?.payerId)?.name;
  const isIncome = [
    "income",
    "loan_received",
    "refund",
    "adjustment",
    "investment_sell",
  ].includes(transaction.type);
  const isTransfer = transaction.type === "transfer";
  const isLoan = transaction.type === "loan_given" || transaction.type === "loan_received";

  const childTransactions = useLiveQuery(
    () => isLoan ? db.transactions.where('loanId').equals(transaction.id!).toArray() : Promise.resolve([]),
    [isLoan, transaction.id]
  ) || [];

  const { textClass: colorClass } = getFinancialMovementColor({
    type: isTransfer ? "transfer" : isIncome ? "income" : "expense",
    status: transaction.isPending ? "pending" : "completed",
    direction: isTransfer ? "internal" : isIncome ? "in" : "out",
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
  return (
    <>
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={true}
        singleSwipeClose={true}
        customHeader={
          <div className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 dark:border-white/10 bg-surface dark:bg-transparent z-10 sticky top-0 ">
            <div className="flex items-center space-x-2">
              <span className="px-2 py-1 bg-background dark:bg-white/5 border border-border dark:border-white/10 text-text-primary rounded text-[10px] font-bold uppercase tracking-wider">
                {transaction.type.replace(/_/g, " ")}
              </span>
            </div>
            <div className="flex items-center space-x-2">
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
            subcategory={transaction.note} 
            transactionType={transaction.type} 
            status={transaction.isPending ? "pending" : "completed"}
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
          <h3
            className={`text-4xl font-black tracking-tight leading-none ${colorClass}`}
          >
            {" "}
            {formatCurrency(transaction.splitDetails?.totalAmount || transaction.amount)}{" "}
          </h3>{" "}
          <span className="text-text-secondary text-[13px] flex items-center justify-center mt-3">
            {" "}
            <Calendar size={14} className="mr-1.5" />{" "}
            {transaction.date.includes("T") ? DateUtils.formatLocalTimestamp(transaction.date, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
            }) : DateUtils.formatDateOnly(transaction.date, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}{" "}
          </span>{" "}
        </div>{" "}
        <div className="bg-background rounded-3xl p-5 border border-border shadow-sm flex flex-col [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0 divide-y divide-border/50">
          {" "}
          <div className="flex justify-between items-center">
            {" "}
            <span className="text-[14px] text-text-secondary font-medium">
              Created At
            </span>{" "}
            <span className="text-[15px] font-semibold text-text-primary text-right">
              {new Date(transaction.createdAt).toLocaleString()}
            </span>{" "}
          </div>
          {" "}
          {transaction.accountId && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                Account
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {accountName || transaction.accountId}
              </span>{" "}
            </div>
          )}{" "}
          {transaction.toAccountId && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                To Account
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {toAccountName || transaction.toAccountId}
              </span>{" "}
            </div>
          )}{" "}
          {transaction.receiptUrl && (
            <div className="flex justify-center">
              <ReceiptViewer receiptUrl={transaction.receiptUrl} />
            </div>
          )}{" "}
          {transaction.note && transaction.note.trim().toLowerCase() !== primaryLabel.trim().toLowerCase() && (
            <div>
              {" "}
              <span className="text-[12px] text-text-secondary font-bold uppercase tracking-wider block mb-2">
                Note
              </span>{" "}
              <p className="text-[15px] text-text-primary bg-surface p-4 rounded-2xl border border-border">
                {transaction.note}
              </p>{" "}
            </div>
          )}{" "}
          
          {transaction.groupId && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                Group
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {groupName || "Unknown Group"}
              </span>{" "}
            </div>
          )}{" "}
          
          {(transaction as any).referenceId && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                Reference ID
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {(transaction as any).referenceId}
              </span>{" "}
            </div>
          )}{" "}
          
          {transaction.splitDetails && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                Paid By
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {payerName || "Unknown Person"}
              </span>{" "}
            </div>
          )}{" "}
          
          {transaction.personalShare !== undefined && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                Your Share
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {formatCurrency(transaction.personalShare)}
              </span>{" "}
            </div>
          )}{" "}
          
          {transaction.investmentId && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                Investment
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {investmentName || "Unknown Investment"}
              </span>{" "}
            </div>
          )}{" "}
          
          {transaction.units !== undefined && (
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[14px] text-text-secondary font-medium">
                Units / Qty
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {transaction.units}
              </span>{" "}
            </div>
          )}{" "}

          {!transaction.note &&
            !transaction.accountId &&
            !transaction.toAccountId &&
            !transaction.investmentId &&
            transaction.units === undefined && (
              <div className="text-center text-text-secondary text-[14px] py-2">
                No additional details
              </div>
            )}{" "}
        </div>{" "}

        {isLoan && (
          <div className="mt-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[16px] font-bold text-text-primary">Repayments</h3>
              <button
                onClick={() => setIsPaymentSheetOpen(true)}
                className="text-[13px] font-bold text-primary px-3 py-1.5 bg-primary/10 rounded-full active:scale-95 transition-transform"
              >
                Log Repayment
              </button>
            </div>

            {childTransactions.length > 0 ? (
              <div className="bg-surface rounded-3xl border border-border overflow-hidden">
                {childTransactions.map((child, idx) => (
                  <TransactionListItem
                    key={child.id}
                    id={child.id!}
                    type={child.type}
                    primaryLabel={child.note === "Repayment for Person Ledger" || child.note === "Repayment for Transaction" ? `Repayment for ${primaryLabel}` : child.note || child.category}
                    secondaryLabel={child.date.includes("T") ? DateUtils.formatLocalTimestamp(child.date) : DateUtils.formatDateOnly(child.date)}
                    amount={child.amount}
                    category={child.category}
                    hideDivider={idx === childTransactions.length - 1}
                    onClick={() => navigate(`/edit/${child.id}`)}
                    hasLeftAction
                    leftSwipeActionLabel="Edit"
                    onLeftAction={() => navigate(`/edit/${child.id}`)}
                    hasRightAction
                    onRightAction={async () => {
                      if (confirm("Delete this repayment?")) {
                        await TransactionEngine.delete(child.id!);
                      }
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center text-text-secondary text-[14px] py-6 bg-background rounded-3xl border border-border">
                No repayments logged yet
              </div>
            )}
          </div>
        )}

      </SafeSheetLayout>
      
      <AnimatePresence>
        {isPaymentSheetOpen && (
          <PaymentActionSheet
            transactionId={transaction.id}
            defaultAmount={Math.max(0, transaction.amount - childTransactions.reduce((acc, t) => acc + t.amount, 0))}
            defaultTitle={`Repayment for ${primaryLabel}`}
            defaultViewState="confirm"
            hideAccountSelection={true}
            onClose={() => setIsPaymentSheetOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
