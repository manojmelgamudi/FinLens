import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { X, ArrowRightLeft, Folder, Camera, ChevronLeft } from "lucide-react";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { getLocalTodayDate } from "@/src/features/core/utils/date-policy";
import { Button } from "@/src/features/core/components/Button";
import { Person, Group, TransactionType, Transaction } from "@/src/features/core/types/types";
import { db } from "@/src/features/core/db/db";
import { useLiveQuery } from "dexie-react-hooks";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { CategorySelect } from "../../categories/components/CategorySelect";

interface GroupSettlementSheetProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group;
  people: Person[];
  balances: Record<string, number>;
  initialPayerId?: string;
  initialPayeeId?: string;
  initialAmount?: number;
  transactionToEdit?: Transaction | null;
}

export function GroupSettlementSheet({
  isOpen,
  onClose,
  group,
  people,
  balances,
  initialPayerId,
  initialPayeeId,
  initialAmount,
  transactionToEdit,
}: GroupSettlementSheetProps) {
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const sortedCategories = React.useMemo(
    () => [...categories]
      .filter(c => !c.isArchived && (c.type === 'both' || c.type === 'expense'))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [categories]
  );

  const allMembers = React.useMemo(() => {
    const list = [{ id: "you", name: "You" }];
    group.memberIds.forEach((id) => {
      if (id !== "you") {
        const p = people.find((person) => person.id === id);
        list.push({ id, name: p?.name || "Unknown" });
      }
    });
    return list;
  }, [group.memberIds, people]);

  const [payerId, setPayerId] = useState<string>("you");
  const [payeeId, setPayeeId] = useState<string>("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(DateUtils.todayCalendarDate());
  const [description, setDescription] = useState("Repayment");
  const [selectedCategory, setSelectedCategory] = useState(
    transactionToEdit?.category || ""
  );
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const [receiptUrl, setReceiptUrl] = useState("");
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (transactionToEdit) {
        const pId =
          transactionToEdit.splitDetails?.payerId ||
          (transactionToEdit.type === "group_settlement_paid" ? "you" : transactionToEdit.personId || "you");
        const rId =
          transactionToEdit.splitDetails?.payeeId ||
          (transactionToEdit.type === "group_settlement_paid" ? transactionToEdit.personId || "you" : "you");
        setPayerId(pId);
        setPayeeId(rId);
        const amt = transactionToEdit.splitDetails?.totalAmount || transactionToEdit.amount;
        setAmount(amt ? amt.toString() : "");
        setSelectedCategory(transactionToEdit.category || "");
        setDate(transactionToEdit.date ? DateUtils.getCalendarDate(transactionToEdit.date) : DateUtils.todayCalendarDate());
        setDescription(transactionToEdit.note || "Repayment");
        setReceiptUrl(transactionToEdit.receiptUrl || "");
        setSelectedAccountId(transactionToEdit.accountId || null);
      } else if (initialPayerId && initialPayeeId) {
        setPayerId(initialPayerId);
        setPayeeId(initialPayeeId);
        setDescription("Repayment");
        if (initialAmount && initialAmount > 0) {
          setAmount(initialAmount.toString());
        }
      } else {
        const memberEntries = Object.entries(balances || {});
        const debtor = memberEntries.filter(([id, b]) => b < 0).sort((a, b) => a[1] - b[1])[0];
        const creditor = memberEntries.filter(([id, b]) => b > 0).sort((a, b) => b[1] - a[1])[0];

        let defaultPayer = debtor ? debtor[0] : allMembers[0]?.id || "you";
        let defaultPayee = creditor ? creditor[0] : (allMembers.find((m) => m.id !== defaultPayer)?.id || "you");

        if (defaultPayer === defaultPayee) {
          const other = allMembers.find((m) => m.id !== defaultPayer);
          if (other) defaultPayee = other.id;
        }

        setPayerId(defaultPayer);
        setPayeeId(defaultPayee);

        if (debtor && creditor && !amount) {
          const autoAmt = Math.min(Math.abs(debtor[1]), creditor[1]);
          if (autoAmt > 0) {
            setAmount(autoAmt.toFixed(2));
          }
        }
        setDescription("Repayment");
      }
    }
  }, [isOpen, transactionToEdit, initialPayerId, initialPayeeId, initialAmount, group, people]);

  const handleSave = async () => {
    const numAmount = parseFloat(amount);
    if (!payerId || !payeeId || payerId === payeeId || isNaN(numAmount) || numAmount <= 0) return;

    let txType: TransactionType = "group_settlement_paid";
    if (payerId === "you") {
      txType = "group_settlement_paid";
    } else if (payeeId === "you") {
      txType = "group_settlement_received";
    } else {
      txType = "group_settlement_paid";
    }

    const accountToUse =
      payerId === "you" || payeeId === "you"
        ? selectedAccountId === "none"
          ? undefined
          : selectedAccountId || undefined
        : undefined;

    const matchedCategoryObj = categories.find((c) => c.name === selectedCategory);
    const payerName = allMembers.find((m) => m.id === payerId)?.name || "Member";
    const payeeName = allMembers.find((m) => m.id === payeeId)?.name || "Member";
    const personId = payerId !== "you" ? payerId : payeeId;

    const txData = {
      type: txType,
      amount: numAmount,
      category: selectedCategory || "Person Ledger",
      categoryId: matchedCategoryObj?.id,
      note: description.trim() || "Repayment",
      receiptUrl: receiptUrl || undefined,
      accountId: accountToUse,
      groupId: group.id,
      personId: personId,
      splitDetails: {
        totalAmount: numAmount,
        payerId: payerId,
        payeeId: payeeId,
        splitMethod: "exact" as const,
        participants: [{ personId: payeeId, allocatedShare: numAmount }],
      },
    };

    if (transactionToEdit?.id) {
      await TransactionEngine.update(transactionToEdit.id, txData);
    } else {
      await TransactionEngine.add({
        ...txData,
        date: date,
      });
    }

    onClose();
    setAmount("");
    setSelectedCategory("");
    setReceiptUrl("");
    setDescription("Repayment");
  };

  if (!isOpen) return null;

  const isInvalid = !payerId || !payeeId || payerId === payeeId || !amount || parseFloat(amount) <= 0 || !selectedCategory || !date;

  return createPortal(
    <div className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/40"
      />

      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className="w-full sm:w-[500px] h-full sm:h-[80vh] sm:rounded-[32px] bg-background shadow-2xl relative z-10 flex flex-col overflow-hidden"
      >
        <div className="flex-none pt-safe-top-32 pb-6 px-5 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] flex items-center justify-between text-white rounded-b-[32px] relative shadow-sm">
          <div className="flex items-center relative z-10">
            <button
              onClick={onClose}
              className="p-2 -ml-2 mr-2 text-white hover:bg-white/20 rounded-full transition-colors relative z-10"
            >
              <ChevronLeft size={24} />
            </button>
            <h2 className="text-xl font-bold text-white">
              {transactionToEdit ? "Edit Settlement" : "Record Settlement"}
            </h2>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          <div className="bg-surface rounded-2xl p-4 border border-border space-y-3">
            <div className="flex items-center justify-between space-x-2">
              <div className="flex-1">
                <label className="block text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-1.5">
                  From
                </label>
                <select
                  value={payerId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPayerId(val);
                    if (val === payeeId) {
                      const other = allMembers.find((m) => m.id !== val);
                      if (other) setPayeeId(other.id);
                    }
                  }}
                  className="w-full py-2.5 px-3 bg-background border border-border/60 rounded-xl text-[14px] font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                >
                  {allMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  const prevPayer = payerId;
                  setPayerId(payeeId);
                  setPayeeId(prevPayer);
                }}
                className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 hover:bg-primary/20 active:scale-95 transition-all mt-5"
                title="Swap From and To"
              >
                <ArrowRightLeft size={18} />
              </button>

              <div className="flex-1">
                <label className="block text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-1.5">
                  To
                </label>
                <select
                  value={payeeId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPayeeId(val);
                    if (val === payerId) {
                      const other = allMembers.find((m) => m.id !== val);
                      if (other) setPayerId(other.id);
                    }
                  }}
                  className="w-full py-2.5 px-3 bg-background border border-border/60 rounded-xl text-[14px] font-semibold text-text-primary focus:outline-none focus:ring-2 focus:ring-primary/20 cursor-pointer"
                >
                  {allMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-center pt-1 text-[13px] text-text-secondary font-medium">
              <span className="text-primary font-bold">
                {allMembers.find((m) => m.id === payerId)?.name || "Payer"}
              </span>{" "}
              paid{" "}
              <span className="text-primary font-bold">
                {allMembers.find((m) => m.id === payeeId)?.name || "Payee"}
              </span>
            </div>
          </div>

          <div className="text-center mb-6">
            <div className="mt-2 flex items-center justify-center text-text-primary">
              <span className="text-3xl font-semibold mr-1 opacity-90">
                {getCurrencyConfig().symbol}
              </span>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{ width: `${Math.max(4, (amount?.toString() || "").length + 1.5)}ch` }}
                placeholder="0.00"
                className="bg-transparent text-[clamp(2.5rem,10vw,4rem)] font-bold border-none focus:outline-none text-center mb-2 appearance-none shadow-none"
              />
            </div>
            <p className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest">
              Amount
            </p>
          </div>

          {(payerId === "you" || payeeId === "you") && accounts.length > 0 && (
            <div>
              <label className="block text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                Account (Cash {payerId === "you" ? "Out / Paid From" : "In / Received To"})
              </label>
              <div className="flex space-x-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  onClick={() => setSelectedAccountId("none")}
                  className={`px-4 py-2 rounded-xl text-[14px] transition-colors shrink-0 ${
                    selectedAccountId === "none" || !selectedAccountId
                      ? "bg-brand-gradient text-black font-bold shadow-sm border border-transparent"
                      : "bg-background border border-border text-text-primary font-medium hover:bg-surface/80"
                  }`}
                >
                  None
                </button>
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`px-4 py-2 rounded-xl text-[14px] transition-colors shrink-0 ${
                      selectedAccountId === acc.id
                        ? "bg-brand-gradient text-black font-bold shadow-sm border border-transparent"
                        : "bg-background border border-border text-text-primary font-medium hover:bg-surface/80"
                    }`}
                  >
                    {acc.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
                Category
            </FieldLabel>
            <div className="relative">
              <Folder
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none z-10"
              />
              <CategorySelect
                value={selectedCategory}
                onChange={(e: any) => setSelectedCategory(e.target.value)}
                type="expense"
                className="w-full pl-10 pr-8 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none text-text-primary appearance-none cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider mb-1.5 block ml-1" required>
                Date
              </FieldLabel>
              <input
                type="date"
                max={getLocalTodayDate()}
                value={date}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && val > getLocalTodayDate()) return;
                  setDate(val);
                }}
                className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[15px] text-text-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
              />
            </div>
            <div>
              <FieldLabel className="text-[9px] font-semibold text-text-secondary uppercase tracking-tight mb-1.5 block ml-1 whitespace-nowrap" required>
                Transaction Label / Notes
              </FieldLabel>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description"
                className="w-full bg-background border border-border rounded-xl px-4 py-3 text-[15px] text-text-primary focus:outline-none focus:ring-1 focus:ring-primary transition-all"
              />
            </div>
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

        <div className="p-5 border-t border-border/40 bg-surface/30 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <Button onClick={handleSave} disabled={isInvalid} className="w-full h-14 text-[17px]">
            {transactionToEdit ? "Update Settlement" : "Save Settlement"}
          </Button>
        </div>
      </motion.div>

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
    </div>,
    document.body
  );
}
