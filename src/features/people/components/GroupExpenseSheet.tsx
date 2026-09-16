import React, { useState } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { X, Calendar, User, ReceiptIndianRupee, SplitSquareHorizontal, Check, Folder, Camera, ChevronLeft } from "lucide-react";
import { Button } from "@/src/features/core/components/Button";
import { Person, Group, Account, Transaction } from "@/src/features/core/types/types";
import { db } from "@/src/features/core/db/db";
import { FieldLabel } from "@/src/features/core/components/FieldLabel";
import { useLiveQuery } from "dexie-react-hooks";
import { v4 as uuidv4 } from "uuid";
import { splitEqual, splitPercentage, splitShares, validateExactSplit, SplitResult } from "../utils/groupBalances";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
interface GroupExpenseSheetProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group;
  people: Person[];
  transactionToEdit?: Transaction | null;
}

type SplitMethod = "equal" | "exact" | "percentage" | "shares";

export function GroupExpenseSheet({ isOpen, onClose, group, people, transactionToEdit }: GroupExpenseSheetProps) {
  const [description, setDescription] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [amount, setAmount] = useState("");
  const [payerId, setPayerId] = useState("you");
  const [splitMethod, setSplitMethod] = useState<SplitMethod>("equal");
  const [splitValues, setSplitValues] = useState<Record<string, number>>({});
  const [selectedCategory, setSelectedCategory] = useState<string>("");

  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const sortedCategories = React.useMemo(
    () => [...categories]
      .filter(c => !c.isArchived && (c.type === 'both' || c.type === 'expense'))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [categories]
  );
  
  React.useEffect(() => {
    if (isOpen && transactionToEdit) {
      setDescription(transactionToEdit.note || "");
      setReceiptUrl(transactionToEdit.receiptUrl || "");
      setSelectedCategory(transactionToEdit.category || "");
      setAmount(transactionToEdit.splitDetails?.totalAmount.toString() || transactionToEdit.amount.toString());
      setPayerId(transactionToEdit.splitDetails?.payerId || "you");
      
      const method = transactionToEdit.splitDetails?.splitMethod || "equal";
      setSplitMethod(method as SplitMethod);
      
      const vals: Record<string, number> = {};
      if (transactionToEdit.splitDetails?.participants) {
        transactionToEdit.splitDetails.participants.forEach(p => {
          if (method === "exact") vals[p.personId] = p.allocatedShare;
          if (method === "percentage") vals[p.personId] = p.percentage || 0;
          if (method === "shares") vals[p.personId] = p.shares || 1;
        });
      }
      setSplitValues(vals);
    } else if (isOpen) {
      // Reset form for new expense
      setDescription("");
    setReceiptUrl("");
      setSelectedCategory("");
      setAmount("");
      setPayerId("you");
      setSplitMethod("equal");
      setSplitValues({});
    }
  }, [isOpen, transactionToEdit]);
  
  // Update splitValues when method changes
  const handleMethodChange = (method: SplitMethod) => {
    setSplitMethod(method);
    const initialValues: Record<string, number> = {};
    group.memberIds.forEach(id => {
      if (method === "exact") initialValues[id] = 0;
      if (method === "percentage") initialValues[id] = 0;
      if (method === "shares") initialValues[id] = 1;
    });
    setSplitValues(initialValues);
  };
  
  // To avoid complex custom UI in this MVP, we use equal split as default
  // In a full implementation, we'd have a full screen split editor
  // Here we'll implement equal split logic fully, and placeholders for others
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);

  const handleSave = async () => {
    const numAmount = parseFloat(amount);
    if (!description || isNaN(numAmount) || numAmount <= 0) return;

    let allocations: SplitResult[] = [];
    
    if (splitMethod === "equal") {
      allocations = splitEqual(numAmount, group.memberIds);
    } else if (splitMethod === "exact") {
      const exactInputs = Object.entries(splitValues).map(([personId, val]: [string, number]) => ({ personId, amount: val || 0 }));
      if (!validateExactSplit(numAmount, exactInputs)) {
        alert("Exact amounts must sum up to the total amount.");
        return;
      }
      allocations = exactInputs.map(i => ({ personId: i.personId, allocatedShare: i.amount }));
    } else if (splitMethod === "percentage") {
      const pctInputs = Object.entries(splitValues).map(([personId, val]: [string, number]) => ({ personId, percentage: val || 0 }));
      const totalPct = pctInputs.reduce((sum, p) => sum + p.percentage, 0);
      if (Math.abs(totalPct - 100) > 0.01) {
        alert("Percentages must sum up to exactly 100%.");
        return;
      }
      allocations = splitPercentage(numAmount, pctInputs);
    } else if (splitMethod === "shares") {
      const sharesInputs = Object.entries(splitValues).map(([personId, val]: [string, number]) => ({ personId, shares: val || 0 }));
      const totalShares = sharesInputs.reduce((sum, s) => sum + s.shares, 0);
      if (totalShares <= 0) {
        alert("Total shares must be greater than 0.");
        return;
      }
      allocations = splitShares(numAmount, sharesInputs);
    }
    
    // Find the personal share for "you"
    const personalShareObj = allocations.find(a => a.personId === "you");
    const personalShare = personalShareObj ? personalShareObj.allocatedShare : 0;
    
    // Calculate the cash outflow amount. 
    // If you paid, it's the full amount. If someone else paid, it's 0 (no cash left your wallet).
    const cashOutflowAmount = payerId === "you" ? numAmount : 0;
    
    const accountToUse = payerId === "you" 
      ? (selectedAccountId === "none" ? undefined : selectedAccountId || undefined)
      : undefined;

    const matchedCategoryObj = categories.find(c => c.name === selectedCategory);

    const transactionData = {
      type: "group_expense" as const,
      amount: cashOutflowAmount, // Affects total balance if user paid
      categoryId: matchedCategoryObj?.id || "general",
      category: selectedCategory || "General",
      date: transactionToEdit?.date || new Date().toISOString(),
      note: description,
      receiptUrl: receiptUrl || undefined,
      accountId: accountToUse,
      groupId: group.id,
      personalShare: personalShare, // Affects monthly analytics
      splitDetails: {
        totalAmount: numAmount,
        payerId: payerId,
        splitMethod: splitMethod,
        participants: allocations
      }
    };
    
    if (transactionToEdit && transactionToEdit.id) {
      await TransactionEngine.update(transactionToEdit.id, transactionData);
    } else {
      await TransactionEngine.add(transactionData);
    }

    onClose();
    // Reset form
    setDescription("");
    setAmount("");
  };

  if (!isOpen) return null;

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
        className="w-full sm:w-[500px] h-full sm:h-[85vh] sm:rounded-[32px] bg-background shadow-2xl relative z-10 flex flex-col overflow-hidden"
      >
        <div className="flex-none pt-safe-top-32 pb-6 px-5 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] flex items-center justify-between text-white rounded-b-[32px] relative shadow-sm">
          <div className="flex items-center relative z-10">
            <button
              onClick={onClose}
              className="p-2 -ml-2 mr-2 text-white hover:bg-white/20 rounded-full transition-colors relative z-10"
            >
              <ChevronLeft size={24} />
            </button>
            <h2 className="text-xl font-bold text-white">{transactionToEdit ? "Edit" : "Add"} Group Expense</h2>
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-5 space-y-6 pb-[0px]">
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
              Total Amount
            </p>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
              Transaction Label / Notes
            </label>
            <div className="relative">
              <ReceiptIndianRupee size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Dinner, Groceries, Cab... *"
                className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-xl text-[16px] focus:outline-none text-text-primary placeholder:text-text-secondary"
              />
            </div>
          </div>

          <div>
              <FieldLabel className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1.5 block ml-1" required>
                Category
              </FieldLabel>
            <div className="relative">
              <Folder size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none z-10" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                required
                className="w-full pl-10 pr-8 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none text-text-primary appearance-none cursor-pointer"
              >
                <option value="" disabled>Select Category</option>
                {sortedCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                Paid By
              </label>
              <select
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                className="w-full pl-3 pr-8 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none text-text-primary appearance-none"
              >
                <option value="you">You</option>
                {group.memberIds.filter(id => id !== "you").map(id => {
                  const p = people.find(person => person.id === id);
                  if (!p) return null;
                  return <option key={id} value={id}>{p.name}</option>;
                })}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                Split Method
              </label>
              <select
                value={splitMethod}
                onChange={(e) => handleMethodChange(e.target.value as SplitMethod)}
                className="w-full pl-3 pr-8 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none text-text-primary appearance-none"
              >
                <option value="equal">Equally</option>
                <option value="exact">Exact Amounts</option>
                <option value="percentage">Percentage</option>
                <option value="shares">Shares</option>
              </select>
            </div>
          </div>
          
          {splitMethod !== "equal" && (
            <div className="bg-surface rounded-2xl p-4 border border-border">
              <h3 className="text-[14px] font-bold text-text-primary mb-3">Split Details</h3>
              <div className="space-y-3">
                {group.memberIds.map(id => {
                  const personName = id === "you" ? "You" : (people.find(p => p.id === id)?.name || "Unknown");
                  return (
                    <div key={id} className="flex items-center justify-between">
                      <span className="text-[15px] text-text-primary font-medium">{personName}</span>
                      <div className="flex items-center space-x-2">
                        <input 
                          type="number"
                          value={splitValues[id] === 0 && splitMethod !== "shares" ? "" : splitValues[id]}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setSplitValues(prev => ({ ...prev, [id]: isNaN(val) ? 0 : val }));
                          }}
                          placeholder="0"
                          className="w-24 text-right bg-background border border-border rounded-lg py-1.5 px-3 text-[15px] focus:outline-none text-text-primary placeholder:text-text-secondary"
                        />
                        <span className="text-text-secondary text-[14px]">
                          {splitMethod === "percentage" ? "%" : splitMethod === "shares" ? "sh" : getCurrencyConfig().symbol}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {payerId === "you" && (
            <div>
              <label className="block text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">
                Paid From Account (Optional)
              </label>
              <div className="flex space-x-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  onClick={() => setSelectedAccountId("none")}
                  className={`px-4 py-2 rounded-xl text-[14px] font-medium transition-colors shrink-0 ${
                    selectedAccountId === "none" || (!selectedAccountId && accounts.length === 0)
                      ? "bg-brand-gradient text-black border border-transparent"
                      : "bg-background border border-border text-text-primary hover:bg-surface/80"
                  }`}
                >
                  None
                </button>
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    onClick={() => setSelectedAccountId(acc.id)}
                    className={`px-4 py-2 rounded-xl text-[14px] font-medium transition-colors shrink-0 ${
                      selectedAccountId === acc.id || (!selectedAccountId && accounts[0]?.id === acc.id)
                        ? "bg-brand-gradient text-black border border-transparent"
                        : "bg-background border border-border text-text-primary hover:bg-surface/80"
                    }`}
                  >
                    {acc.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-primary/5 rounded-xl p-4 border border-primary/10">
            <h3 className="text-[14px] font-semibold text-primary mb-1">Split Summary</h3>
            <p className="text-[13px] text-text-secondary">
              {splitMethod === "equal" 
                ? `Split equally among ${group.memberIds.length} people.` 
                : splitMethod === "exact"
                  ? "Split by exact amounts."
                  : splitMethod === "percentage"
                    ? "Split by percentage."
                    : "Split by shares."}
              {payerId === "you" ? " You will be owed for their shares." : " You will owe your share."}
            </p>
          </div>
        </div>

        <div className="p-5 border-t border-border/40 bg-surface/30 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
          <Button 
            onClick={handleSave}
            disabled={!selectedCategory || !description || !amount || parseFloat(amount) <= 0}
            className="w-full h-14 text-[17px]"
          >
            {transactionToEdit ? "Save Changes" : "Save Expense"}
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
