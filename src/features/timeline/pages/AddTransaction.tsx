import { v4 as uuidv4 } from "uuid";
import { useToast } from "@/src/features/core/context/ToastContext";
import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ChevronLeft,
  Camera,
  Paperclip,
  Calendar,
  Tag as TagIcon,
  Wallet,
  Hash,
  Trash2,
  User,
  Repeat,
  Clock,
} from "lucide-react";
import { motion } from "motion/react";
import { db } from "@/src/features/core/db/db";
import { type TransactionType, type RecurringFrequency, type RecurringType } from "@/src/features/core/types/types";
import { EventBus } from "@/src/features/core/services/EventBus";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { Button } from "@/src/features/core/components/Button";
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
  const { id } = useParams();
  const [searchParams] = useSearchParams();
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
      .slice(0, 16);
  });
  const [dueDate, setDueDate] = useState(searchParams.get("dueDate") || "");
  const [tagsInput, setTagsInput] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringFrequency, setRecurringFrequency] = useState<RecurringFrequency>("monthly");
  const [nextDueDate, setNextDueDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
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
          setDate(toLocalDatetime(t.date));
          setDueDate(t.dueDate ? toLocalDatetime(t.dueDate) : "");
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
    }
  }, [id, searchParams]);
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
      } else {
        await TransactionEngine.add(transactionData);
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
      navigate(-1);
    } catch (error: any) {
      console.error("Failed to save transaction:", error);
      toast(error.message || "An error occurred", "error");
    }
  };
  const handleDelete = async () => {
    if (id) {
      await TransactionEngine.delete(id);
      navigate(-1);
    }
  };
  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };
  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 text-white relative">
      {" "}
      <header 
        className="flex items-center justify-between px-4 pb-4 z-10 w-full"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
      >
        {" "}
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={() => navigate(-1)}
          className="p-2 -ml-2 text-white/90 hover:text-white"
        >
          {" "}
          <ChevronLeft size={28} strokeWidth={2.5} />{" "}
        </motion.button>{" "}
        {id && (
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={handleDelete}
            className="p-2 -mr-2 text-white bg-white/20 rounded-full"
          >
            {" "}
            <Trash2 size={20} />{" "}
          </motion.button>
        )}{" "}
      </header>{" "}
      <main className="flex-1 overflow-y-auto overflow-x-hidden z-0 flex flex-col">
        {" "}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1">
          {" "}
          {/* Big Amount Area */}{" "}
          <div className="pt-2 pb-8 px-6 flex flex-col items-center">
            {" "}
            <span className="text-[13px] font-bold text-blue-600 uppercase tracking-widest bg-white px-4 py-2 rounded-xl shadow-sm">
              {" "}
              {TYPE_LABELS[type]}{" "}
            </span>{" "}
            <div className="mt-6 flex items-center justify-center text-white">
              {" "}
              <span className="text-3xl font-medium mr-1 opacity-90">
                ₹
              </span>{" "}
              <input
                ref={amountRef}
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-[200px] bg-transparent text-6xl font-bold focus:outline-none text-white text-center placeholder:text-white/40 tracking-tight"
                placeholder="0.00"
              />{" "}
            </div>{" "}
          </div>{" "}
          <div className="flex-1 px-4 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-5 bg-surface rounded-t-[32px] border-t border-border shadow-[0_-8px_30px_rgba(0,0,0,0.05)]">
            {" "}
            {/* Main Details */}{" "}
            <div className="bg-background p-2 rounded-[32px] border border-border shadow-sm flex flex-col divide-y divide-border/50">
              {" "}
              <div className="flex items-center px-4 py-3">
                {" "}
                <Hash size={20} className="text-text-secondary mr-4" />{" "}
                <select
                  required
                  value={category}
                  onChange={handleCategoryChange}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary "
                >
                  <option value="" disabled>Select Category</option>
                  {filteredCategories.map(c => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                  <option value="___NEW___">+ Create New Category</option>
                </select>{" "}
              </div>{" "}
              {showAccount && (
                <div className="flex items-center px-4 py-3">
                  {" "}
                  <Wallet size={20} className="text-text-secondary mr-4" />{" "}
                  <select
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary "
                  >
                    {" "}
                    <option value="">
                      Select Account {type === "transfer" ? "(From)" : ""}
                    </option>{" "}
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}{" "}
                  </select>{" "}
                </div>
              )}{" "}
              {type === "transfer" && (
                <div className="flex items-center px-4 py-3">
                  {" "}
                  <Wallet size={20} className="text-text-secondary mr-4" />{" "}
                  <select
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary "
                  >
                    {" "}
                    <option value="" disabled>
                      Select Account (To)
                    </option>{" "}
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}{" "}
                  </select>{" "}
                </div>
              )}{" "}
              <div className="flex items-center px-4 py-3">
                {" "}
                <Calendar size={20} className="text-text-secondary mr-4" />{" "}
                <input
                  type="datetime-local"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary"
                />{" "}
              </div>{" "}
            </div>{" "}
            {/* Recurring Toggle */}
            {!id && (
              <div className="bg-background p-2 rounded-[32px] border border-border shadow-sm flex flex-col divide-y divide-border/50 mb-4">
                <div className="flex px-4 py-3 items-center justify-between">
                  <div className="flex items-center">
                    <Repeat size={20} className="text-text-secondary mr-4" />
                    <span className="text-[17px] font-medium text-text-primary">Recurring Transaction?</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    onChange={(e) => setIsRecurring(e.target.checked)}
                    className="w-6 h-6 rounded border-border text-primary focus:ring-primary/50 bg-transparent"
                  />
                </div>
                {isRecurring && (
                  <div className="flex flex-col divide-y divide-border/50 border-t border-border/50">
                    <div className="flex items-center px-4 py-3">
                      <Clock size={20} className="text-primary mr-4" />
                      <select
                        value={recurringFrequency}
                        onChange={(e) => setRecurringFrequency(e.target.value as RecurringFrequency)}
                        className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary "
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
                        <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest mb-1">
                          Next Due
                        </span>
                        <input
                          type="datetime-local"
                          required
                          value={nextDueDate}
                          onChange={(e) => setNextDueDate(e.target.value)}
                          onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                          className="w-full bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Optional Details */}{" "}
            <div className="bg-background p-2 rounded-[32px] border border-border shadow-sm flex flex-col divide-y divide-border/50">
              {" "}
              <div className="flex px-4 py-3">
                {" "}
                <Paperclip
                  size={20}
                  className="text-text-secondary mr-4 mt-0.5"
                />{" "}
                <textarea
                  placeholder="Transaction Label / Notes (Required) *"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary placeholder:text-text-secondary/50 resize-none"
                />{" "}
              </div>{" "}
              <div className="flex items-center px-4 py-3">
                {" "}
                <TagIcon size={20} className="text-text-secondary mr-4" />{" "}
                <input
                  type="text"
                  placeholder="Tags (comma separated)"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary placeholder:text-text-secondary/50"
                />{" "}
              </div>{" "}
              {!isRecurring && (
                <div className="flex items-center px-4 py-3 border-t border-border/50">
                  {" "}
                  <span className="text-[13px] font-semibold text-text-secondary mr-4 uppercase tracking-widest">
                    Due (Opt)
                  </span>{" "}
                  <input
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                    className="flex-1 bg-transparent border-none focus:outline-none text-[17px] font-medium text-text-primary"
                  />{" "}
                </div>
              )}{" "}
            </div>{" "}
            {/* Receipt Attachment */}{" "}
            <div className="bg-background p-4 rounded-[32px] border border-border shadow-sm">
              {" "}
              <label className="flex flex-col items-center justify-center w-full py-4 border-2 border-dashed border-border rounded-2xl text-text-secondary hover:stroke-brand-gradient hover:border-brand-gradient transition-colors cursor-pointer bg-surface/50">
                {" "}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleReceiptUpload}
                />{" "}
                {receiptUrl ? (
                  <img
                    src={receiptUrl}
                    alt="Receipt"
                    className="max-h-32 rounded-lg object-contain"
                  />
                ) : (
                  <>
                    {" "}
                    <Camera size={24} className="mb-2" />{" "}
                    <span className="text-[14px] font-semibold">
                      Attach Receipt
                    </span>{" "}
                  </>
                )}{" "}
              </label>{" "}
            </div>{" "}
            <div className="pt-2 pb-6">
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
        <div className="fixed inset-0 bg-black/60 z-[120] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-surface w-full max-w-sm rounded-[24px] p-6 shadow-2xl border border-border">
            <h3 className="text-xl font-bold text-text-primary mb-4">New Category</h3>
            <input
              type="text"
              placeholder="Category Name"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="w-full px-4 py-3 bg-background border border-border rounded-xl text-[16px] focus:outline-none focus:ring-2 focus:ring-primary/50 text-text-primary mb-6"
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
    
    </div>
  );
}
