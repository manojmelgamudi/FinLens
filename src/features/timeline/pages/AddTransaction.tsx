import { v4 as uuidv4 } from "uuid";
import { useToast } from "@/src/features/core/context/ToastContext";
import { getLocalTodayDate } from "@/src/features/core/utils/date-policy";
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams, useLocation } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  Camera,
  AlignLeft,
  Calendar,
  Tag as TagIcon,
  Wallet,
  Hash,
  Trash2,
  User,
  Repeat,
  Clock,
  Check,
  CalendarClock,
} from "lucide-react";
import { motion } from "motion/react";
import { db } from "@/src/features/core/db/db";
import { type TransactionType, type RecurringFrequency, type RecurringType } from "@/src/features/core/types/types";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { EventBus } from "@/src/features/core/services/EventBus";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { Button } from "@/src/features/core/components/Button";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { CategorySelect } from "../../categories/components/CategorySelect";
import { useStrictScrollBoundary } from "@/src/features/core/hooks/useStrictScrollBoundary";
const TYPE_LABELS: Record<string, string> = {
  expense: "Expense",
  income: "Income",
  transfer: "Transfer",
  loan_given: "Loan Given",
  loan_received: "Loan Received",
  interest: "Interest",
  loan_payment: "Loan Payment",
  bill_payment: "Bill Payment",
  subscription: "Subscription",
  investment: "Investment",
  investment_buy: "Investment Buy",
  investment_sell: "Investment Sell",
  saving: "Saving",
  refund: "Refund",
  adjustment: "Adjustment",
};
const toLocalDatetime = (isoString?: string) => {
  if (!isoString) return "";
  const d = new Date(isoString);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export function AddTransaction() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  useStrictScrollBoundary(scrollContainerRef, pageContainerRef);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const isIncomeLike = [
    "income",
    "loan_received",
    "refund",
    "adjustment",
    "investment_sell",
  ].includes(type);
  const showAccount = type !== "interest";
  const [category, setCategory] = useState("");
  const [newCategoryPrompt, setNewCategoryPrompt] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [personId, setPersonId] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10); // YYYY-MM-DD
  });
  const [dueDate, setDueDate] = useState(searchParams.get("dueDate") || "");
  const [tagsInput, setTagsInput] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringFrequency>("monthly");
  const [nextDueDate, setNextDueDate] = useState(toLocalDatetime(new Date().toISOString()));
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const filteredCategories = categories.filter(c => !c.isArchived && (c.type === "both" || c.type === (isIncomeLike ? "income" : "expense")));

  const handleCategoryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "___NEW___") {
      setNewCategoryPrompt(true);
      setNewCategoryName("");
    } else {
      setCategory(val);
    }
  };

  const handleCreateNewCategory = async () => {
    if (newCategoryName && newCategoryName.trim()) {
        const newCat = {
          id: uuidv4(),
          name: newCategoryName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: (isIncomeLike ? "income" : "expense") as "income" | "expense" | "both",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await db.categories.add(newCat);
        setCategory(newCategoryName.trim());
    } else {
        setCategory("");
    }
    setNewCategoryPrompt(false);
  };
  const people = useLiveQuery(() => db.people.toArray()) || [];
  useEffect(() => {
    if (id) {
      db.transactions.get(id).then((t) => {
        if (t) {
          setAmount(t.amount.toString());
          setType(t.type);
          setCategory(t.category);
          setAccountId(t.accountId || "");
          setToAccountId(t.toAccountId || "");
          setPersonId(t.personId || "");
          setNote(t.note || "");
          setDate(toLocalDatetime(t.date).slice(0, 10));
          setDueDate(t.dueDate ? toLocalDatetime(t.dueDate).slice(0, 10) : "");
          setTagsInput(t.tags ? t.tags.join(", ") : "");
          setReceiptUrl(t.receiptUrl || "");
        }
      });
    } else {
      const typeParam = searchParams.get("type") as TransactionType;
      if (typeParam && TYPE_LABELS[typeParam]) {
        setType(typeParam);
      }
      const personIdParam = searchParams.get("personId");
      if (personIdParam) setPersonId(personIdParam);
      
      // Handle native intent handoffs
      const state = location.state as any;
      if (state?.intent && state?.payload) {
        const payload = state.payload;
        if (state.type === 'expense') setType('expense');
        if (state.type === 'income') setType('income');
        
        if (payload.amount) setAmount(payload.amount.toString());
        if (payload.category) {
          // Verify category exists, otherwise create it or leave blank
          const catExists = categories.some(c => c.name.toLowerCase() === String(payload.category).toLowerCase());
          if (catExists) {
            setCategory(payload.category);
          } else {
            // For intents, we can auto-create the category to match Siri's expectation
            const newCat = {
              id: uuidv4(),
              name: payload.category,
              icon: "Tag",
              color: "#6b7280",
              type: "both" as any,
              createdAt: Date.now(),
              updatedAt: Date.now()
            };
            db.categories.add(newCat).then(() => {
              setCategory(payload.category);
            });
          }
        }
        if (payload.note) setNote(payload.note);
        if (payload.date) {
           setDate(toLocalDatetime(payload.date).slice(0, 10));
        }
        
        // Clear state so it doesn't loop on refresh
        navigate(location.pathname, { replace: true, state: {} });
      }
    }
  }, [id, searchParams, location.state, categories, navigate, location.pathname]);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || isNaN(Number(amount))) return;
    if (!category || !date) return;
    if (type === "transfer" && (!accountId || !toAccountId)) return;
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      const transactionData = {
        amount: Number(amount),
        type,
        category,
        accountId: showAccount ? accountId || "default_cash" : undefined,
        toAccountId: type === "transfer" ? toAccountId : undefined,
        personId: personId || undefined,
        date: new Date(date).toISOString(),
        note,
        tags,
        dueDate: dueDate ? new Date(dueDate).toISOString() : undefined,
        receiptUrl,
        isPending: !!dueDate,
      };
      if (id) {
        await TransactionEngine.update(id, transactionData);
        toast(`${TYPE_LABELS[type]} updated`, "success");
      } else {
        await TransactionEngine.add(transactionData);
        toast(`${TYPE_LABELS[type]} added`, "success");
        if (isRecurring) {
           let recurringType: RecurringType = "recurring_expense";
           if (isIncomeLike) {
             recurringType = "recurring_income";
           } else if (type === "bill_payment") {
             recurringType = "bill";
           } else if (type === "subscription") {
             recurringType = "subscription";
           }
           const newItemId = uuidv4();
           await db.recurringItems.add({
              id: newItemId,
              name: note || category || "Recurring",
              type: recurringType,
              amount: Number(amount),
              frequency: recurringFrequency,
              category,
              nextDueDate: new Date(nextDueDate).toISOString(),
              status: "active",
              remindersEnabled: true,
              notes: note,
              receiptUrl: receiptUrl || undefined,
              createdAt: Date.now(),
              updatedAt: Date.now(),
           });
           EventBus.emit("bill_added", null);
        }
      }
      window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true });
    } catch (error: any) {
      console.error("Failed to save transaction:", error);
      toast(error.message || "An error occurred", "error");
    }
  };
  const handleDelete = async () => {
    if (id) {
      await TransactionEngine.delete(id);
      toast(`${TYPE_LABELS[type]} deleted`, "success");
      window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true });
    }
  };
  const handleReceiptUpload = (file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      setReceiptUrl(reader.result as string);
      setShowReceiptPicker(false);
    };
    reader.readAsDataURL(file);
  };
  return (
    <div ref={pageContainerRef} className="flex flex-col absolute inset-0 w-full h-full bg-surface text-white z-0 overflow-hidden overscroll-none">
      <div className="absolute top-0 left-0 right-0 h-[400px] bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] pointer-events-none -z-10" />
      {" "}
      <header 
        className="flex items-center justify-between px-4 pb-4 z-10 w-full"
        style={{ paddingTop: 'var(--finlens-content-top-inset)' }}
      >
        <div className="w-[44px] flex-shrink-0">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true })}
            className="p-2 -ml-2 text-white/90 hover:text-white"
          >
            <ChevronLeft size={28} strokeWidth={2.5} />
          </motion.button>
        </div>

        <div className="flex-1 flex justify-center">
          <span className="inline-block text-[11px] font-bold text-white uppercase tracking-widest bg-surface/20 dark:bg-black/20 px-3 py-1.5 rounded-full border border-white/20 dark:border-white/10 shadow-sm backdrop-blur-sm">
            {TYPE_LABELS[type] || (type ? type.replace(/_/g, ' ') : "TRANSACTION")}
          </span>
        </div>

        <div className="w-[44px] flex justify-end flex-shrink-0">
          {id && (
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleDelete}
              className="p-2 -mr-2 text-white bg-surface/20 dark:bg-black/20 rounded-full"
            >
              <Trash2 size={20} />
            </motion.button>
          )}
        </div>
      </header>{" "}
      <main ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain overscroll-none z-0 flex flex-col">
        {" "}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          {" "}
          {/* Big Amount Area */}{" "}
          <div className="pt-2 pb-8 px-6 flex flex-col items-center">
            <div className="mt-2 flex items-center justify-center text-white relative">
              {" "}
              <span className="text-3xl font-medium mr-1 opacity-90">
                {getCurrencyConfig().symbol}
              </span>{" "}
              <input
                ref={amountRef}
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{ width: `${Math.max(4, (amount?.toString() || "").length + 1.5)}ch` }}
                className="bg-transparent text-[clamp(2.5rem,10vw,4rem)] font-bold focus:outline-none text-white text-center placeholder:text-white/40 tracking-tight border-none appearance-none shadow-none"
                placeholder="0.00"
              />{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex-1 px-4 pt-6 pb-[max(16px,calc(env(safe-area-inset-bottom,0px)+8px))] space-y-5 bg-surface dark:bg-[#0f1728]/95 dark:backdrop-blur-xl rounded-t-[32px] border-t border-border dark:border-white/10 shadow-[0_-8px_30px_rgba(0,0,0,0.05)] relative">
            {" "}
            {/* Main Details */}
            <div className="bg-background dark:bg-[#161E30]/75 p-2 rounded-[32px] border border-border dark:border-white/10 shadow-sm flex flex-col divide-y divide-border/50 dark:divide-white/5">
              {/* Transaction Name (Notes) */}
              <div className="flex px-4 py-3">
                <AlignLeft size={20} className="text-text-secondary mr-4 mt-0.5" />
                <textarea
                  placeholder="Transaction Label / Notes *"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[16px] text-text-primary placeholder:text-text-secondary/60 resize-none"
                />
              </div>

              {/* Date */}
              <div className="flex items-center px-4 py-3">
                <Calendar size={20} className="text-text-secondary mr-4" />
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
                  onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                  className={`flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium ${!date ? "text-text-secondary/60" : "text-text-primary"}`}
                />
              </div>

              {/* Category */}
              <div className="flex items-center px-4 py-3">
                <Hash size={20} className="text-text-secondary mr-4" />
                <CategorySelect
                  value={category}
                  onChange={handleCategoryChange}
                  type={type}
                  allowNew={true}
                  className={`flex-1 bg-transparent border-none text-[17px] font-medium ${!category ? "text-text-secondary/60" : "text-text-primary"}`}
                />
              </div>

              {/* Account (From) */}
              {showAccount && (
                <div className="flex items-center px-4 py-3">
                  <Wallet size={20} className="text-text-secondary mr-4" />
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className={`flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium ${!accountId ? "text-text-secondary/60" : "text-text-primary"}`}
                  >
                    <option value="">Select Account {type === "transfer" ? "(From)" : ""}</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Account (To) */}
              {type === "transfer" && (
                <div className="flex items-center px-4 py-3">
                  <Wallet size={20} className="text-text-secondary mr-4" />
                  <select
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className={`flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium ${!toAccountId ? "text-text-secondary/60" : "text-text-primary"}`}
                  >
                    <option value="" disabled>Select Account (To)</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Tags */}
              <div className="flex items-center px-4 py-3">
                <TagIcon size={20} className="text-text-secondary mr-4" />
                <input
                  type="text"
                  placeholder="Tags (comma separated)"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary placeholder:text-text-secondary/50"
                />
              </div>

              {/* Due Date (Optional) */}
              {!isRecurring && (
                <div className="flex items-center px-4 py-3">
                  <CalendarClock size={20} className="text-text-secondary mr-4 shrink-0" />
                  <span className="text-[16px] text-text-secondary/60 mr-4 whitespace-nowrap">Due Date (Optional)</span>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className={`flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium ${!dueDate ? "text-text-secondary/60" : "text-text-primary"}`}
                  />
                </div>
              )}
            </div>

            {/* Recurring Toggle */}
            {!id && (
              <div className="bg-background dark:bg-[#161E30]/75 p-2 rounded-[32px] border border-border dark:border-white/10 shadow-sm flex flex-col divide-y divide-border/50 dark:divide-white/5 mb-4">
                <div className="flex px-4 py-3 items-center justify-between">
                  <div className="flex items-center">
                    <Repeat size={20} className="text-text-secondary mr-4" />
                    <span className="text-[17px] font-medium text-text-primary">Recurring Transaction?</span>
                  </div>
                  <div
                    onClick={() => setIsRecurring(!isRecurring)}
                    className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer transition-colors border ${isRecurring ? 'bg-primary border-primary' : 'bg-transparent border-border dark:border-white/20'}`}
                  >
                    {isRecurring && <Check size={16} className="text-white" strokeWidth={3} />}
                  </div>
                </div>
                {isRecurring && (
                  <div className="flex flex-col divide-y divide-border/50 border-t border-border/50">
                    <div className="flex items-center px-4 py-3">
                      <Clock size={20} className="text-primary mr-4" />
                      <select
                        value={recurringFrequency}
                        onChange={(e) => setRecurringFrequency(e.target.value as RecurringFrequency)}
                        className={`flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium ${!recurringFrequency ? "text-text-secondary/60" : "text-text-primary"}`}
                      >
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="yearly">Yearly</option>
                      </select>
                    </div>
                    <div className="flex items-center px-4 py-3">
                      <Calendar size={20} className="text-primary mr-4" />
                      <div className="flex flex-col flex-1">
                        <span className="text-[16px] text-text-secondary/60 mb-1">Due Date</span>
                        <input
                          type="date"
                          required
                          value={nextDueDate}
                          onChange={(e) => setNextDueDate(e.target.value)}
                          onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                          className={`w-full bg-transparent border-none focus:outline-none text-[17px] font-medium ${!nextDueDate ? "text-text-secondary/60" : "text-text-primary"}`}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
            {/* Receipt Attachment */}{" "}
            <div className="bg-background dark:bg-[#161E30]/75 p-4 rounded-[32px] border border-border dark:border-white/10 shadow-sm">
              {" "}
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowReceiptPicker(true)}
                  className="flex flex-col items-center justify-center w-full py-8 border-2 border-dashed border-border dark:border-white/20 rounded-2xl bg-surface dark:bg-white/5 hover:bg-black/5 dark:hover:bg-white/10 active:bg-black/10 dark:active:bg-white/20 transition-all cursor-pointer text-text-secondary hover:text-text-primary"
                >
                  {receiptUrl ? (
                    <img
                      src={receiptUrl}
                      alt="Receipt"
                      className="max-h-32 rounded-lg object-contain"
                    />
                  ) : (
                    <>
                      <Camera size={24} className="mb-2" />
                      <span className="text-[14px] font-semibold">
                        Attach Receipt
                      </span>
                    </>
                  )}
                </button>
              </div>{" "}
            </div>{" "}
            <div className="pt-2 pb-0">
              {" "}
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={!category || !amount || !date || !note || (type === "transfer" && (!accountId || !toAccountId))}
                className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] font-bold shadow-[0_8px_16px_rgba(0,0,0,0.1)] active:shadow-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {" "}
                Save {TYPE_LABELS[type]}{" "}
              </motion.button>{" "}
            </div>{" "}
          </div>{" "}
        </form>{" "}
      </main>{" "}
      
      {newCategoryPrompt && (
        <div className="fixed inset-0 bg-black/60 dark:bg-black/80 z-[120] flex items-center justify-center p-4">
          <div className="bg-surface dark:bg-[#1A2338] w-full max-w-sm rounded-[24px] p-6 shadow-2xl border border-border dark:border-white/10">
            <h3 className="text-xl font-bold text-text-primary mb-4">New Category</h3>
            <input
              type="text"
              placeholder="Category Name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="w-full px-4 py-3 bg-background dark:bg-[#0F1626] border border-border dark:border-white/10 rounded-xl text-[16px] focus:outline-none focus:ring-2 focus:ring-primary/50 text-text-primary mb-6"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleCreateNewCategory();
                }
              }}
            />
            <div className="flex justify-end space-x-3">
              <Button 
                variant="secondary"
                type="button"
                onClick={() => {
                  setNewCategoryPrompt(false);
                  setCategory("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleCreateNewCategory}
              >
                Create
              </Button>
            </div>
          </div>
        </div>
      )}
      {showReceiptPicker && (
        <ReceiptSourcePicker
          onClose={() => setShowReceiptPicker(false)}
          onFileSelected={handleReceiptUpload}
        />
      )}
    
    </div>
  );
}
