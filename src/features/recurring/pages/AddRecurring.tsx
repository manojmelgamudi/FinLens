import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { v4 as uuidv4 } from "uuid";
import { useLiveQuery } from "dexie-react-hooks";
import { motion } from "motion/react";
import { ChevronLeft, Camera, Bell, BellOff } from "lucide-react";
import { createPortal } from "react-dom";

import { db } from "@/src/features/core/db/db";
import { useToast } from "@/src/features/core/context/ToastContext";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { EventBus } from "@/src/features/core/services/EventBus";
import { Button } from "@/src/features/core/components/Button";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { CategorySelect } from "../../categories/components/CategorySelect";
import { useStrictScrollBoundary } from "@/src/features/core/hooks/useStrictScrollBoundary";
import { type RecurringType, type RecurringFrequency, type RecurringItem } from "@/src/features/core/types/types";

const toLocalDatetime = (isoString?: string) => {
  if (!isoString) return "";
  const d = new Date(isoString);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};

export function AddRecurring() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const pageContainerRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);
  useStrictScrollBoundary(scrollContainerRef, pageContainerRef);
  
  const [initialItem, setInitialItem] = useState<RecurringItem | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState<RecurringType>("recurring_expense");
  const [amount, setAmount] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [customIntervalDays, setCustomIntervalDays] = useState("14");
  const [category, setCategory] = useState("");
  const [newCategoryPrompt, setNewCategoryPrompt] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [nextDueDate, setNextDueDate] = useState(() => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  });
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [notes, setNotes] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  
  const isIncome = type === "recurring_income";

  useEffect(() => {
    if (id) {
      db.recurringItems.get(id).then((item) => {
        if (item) {
          setInitialItem(item);
          setName(item.name);
          setType(item.type);
          setAmount(item.amount.toString());
          setFrequency(item.frequency);
          setCustomIntervalDays(item.customIntervalDays?.toString() || "14");
          setCategory(item.category);
          setNextDueDate(item.nextDueDate ? toLocalDatetime(item.nextDueDate).slice(0, 10) : toLocalDatetime(new Date().toISOString()).slice(0, 10));
          setRemindersEnabled(item.remindersEnabled ?? true);
          setNotes(item.notes || "");
          setReceiptUrl(item.receiptUrl || "");
        }
      });
    } else {
      const initialTab = searchParams.get("type") === "income" ? "income" : "expense";
      setType(initialTab === "income" ? "recurring_income" : "subscription");
    }
  }, [id, searchParams]);

  const handleCategoryChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (val === "___NEW___") {
      setNewCategoryPrompt(true);
      setNewCategoryName("");
    } else {
      setCategory(val);
      const cat = categories.find((c) => c.name === val);
      if (cat) {
        setType(
          cat.type === "income"
            ? "recurring_income"
            : "recurring_expense",
        );
      }
    }
  };

  const handleCreateNewCategory = async () => {
    if (newCategoryName && newCategoryName.trim()) {
        const newCat = {
          id: uuidv4(),
          name: newCategoryName.trim(),
          icon: "Tag",
          color: "#6b7280",
          type: (isIncome ? "income" : "expense") as "income" | "expense" | "both",
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
        await db.categories.add(newCat);
        setCategory(newCategoryName.trim());
        setType(isIncome ? "recurring_income" : "recurring_expense");
    } else {
        setCategory("");
    }
    setNewCategoryPrompt(false);
  };

  const frequencies: { id: RecurringFrequency; label: string }[] = [
    { id: "daily", label: "Daily" },
    { id: "weekly", label: "Weekly" },
    { id: "monthly", label: "Monthly" },
    { id: "quarterly", label: "Quarterly" },
    { id: "yearly", label: "Yearly" },
    { id: "custom", label: "Custom" },
  ];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !nextDueDate) return;
    if (initialItem?.id) {
      await db.recurringItems.update(initialItem.id, {
        name,
        type,
        amount: Number(amount),
        frequency,
        customIntervalDays:
          frequency === "custom" ? Number(customIntervalDays) : undefined,
        category,
        nextDueDate: new Date(nextDueDate).toISOString(),
        remindersEnabled,
        notes,
        receiptUrl,
        updatedAt: Date.now(),
      });
      const updatedItem = await db.recurringItems.get(initialItem.id);
      if (updatedItem) EventBus.emit("bill_edited", updatedItem);
    } else {
      const newItemId = uuidv4();
      const newItem = {
        id: newItemId,
        name,
        type,
        amount: Number(amount),
        frequency,
        customIntervalDays:
          frequency === "custom" ? Number(customIntervalDays) : undefined,
        category,
        nextDueDate: new Date(nextDueDate).toISOString(),
        status: "active",
        remindersEnabled,
        notes,
        receiptUrl,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      await db.recurringItems.add(newItem as any);
      EventBus.emit("bill_created", newItem);
    }
    toast(initialItem?.id ? "Recurring payment updated" : "Recurring payment added", "success");
    navigate(-1);
  };

  return (
    <div ref={pageContainerRef} className="flex flex-col absolute inset-0 w-full h-full bg-surface text-white z-0 overflow-hidden overscroll-none">
      <div className="absolute top-0 left-0 right-0 h-[400px] bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] pointer-events-none -z-10" />
      <header 
        className="flex items-center justify-between px-4 pb-4 z-10 w-full"
        style={{ paddingTop: 'var(--finlens-content-top-inset)' }}
      >
        <div className="w-[44px] flex-shrink-0">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 text-white/90 hover:text-white"
          >
            <ChevronLeft size={28} strokeWidth={2.5} />
          </motion.button>
        </div>
        
        <div className="flex-1 flex justify-center">
          <span className="inline-block text-[11px] font-bold text-white uppercase tracking-widest bg-surface/20 dark:bg-black/20 px-3 py-1.5 rounded-full border border-white/20 dark:border-white/10 shadow-sm backdrop-blur-sm">
            RECURRING
          </span>
        </div>

        <div className="w-[44px] flex justify-end flex-shrink-0"></div>
      </header>

      <main ref={scrollContainerRef} className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain overscroll-none z-10 flex flex-col relative">
        <form id="add-recurring-form" onSubmit={handleSave} className="flex flex-col flex-1">
          {/* Big Amount Area */}
          <div className="pb-8 px-6 flex flex-col items-center text-white">
            <div className="mt-2 flex items-center justify-center">
              <span className="text-3xl font-semibold mr-1 text-white/90">
                {getCurrencyConfig().symbol}
              </span>
              <input
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                style={{ width: `${Math.max(4, (amount?.toString() || "").length + 1.5)}ch` }}
                className="bg-transparent text-[clamp(2.5rem,10vw,4rem)] font-bold focus:outline-none text-white text-center placeholder:text-white/50 border-none appearance-none shadow-none"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="flex-1 px-4 pt-6 pb-[max(16px,calc(env(safe-area-inset-bottom,0px)+8px))] flex flex-col gap-5 bg-background rounded-t-[40px] shadow-[0_-8px_30px_rgba(0,0,0,0.08)] relative z-20">
            {/* Main Details */}
            <div className="bg-surface p-4 rounded-[32px] border border-border shadow-sm flex flex-col gap-6">
              <input
                type="text"
                required
                placeholder="Name (e.g. Netflix)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
              />

              <div>
                <label className="block text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">
                  Type
                </label>
                <div className="flex bg-background p-1 rounded-2xl shadow-sm border border-border">
                  {[
                    { id: "expense", label: "Expense" },
                    { id: "income", label: "Income" }
                  ].map((v) => {
                    const isActive = isIncome ? v.id === "income" : v.id === "expense";
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setType(v.id === "income" ? "recurring_income" : "subscription")}
                        className={`flex-1 py-2 text-[14px] font-bold rounded-xl transition-all ${
                          isActive
                            ? "bg-black/10 dark:bg-white/20 text-text-primary dark:text-white shadow-sm border border-black/[0.04]"
                            : "text-text-secondary hover:bg-black/5"
                        }`}
                      >
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Category
                </label>
                <CategorySelect
                  value={category}
                  onChange={handleCategoryChange}
                  type={type}
                  allowNew={true}
                  className={`w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20 ${!category ? "text-text-secondary/60" : "text-text-primary"}`}
                />
              </div>
            </div>
            <div className="flex flex-col gap-4">
                
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Frequency
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {frequencies.map((f) => {
                    const isActive = frequency === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFrequency(f.id)}
                        className={`
                          relative flex flex-col items-center justify-center p-3 h-[48px] rounded-xl text-[13px] font-bold transition-all focus:outline-none border
                          ${
                            isActive
                              ? "bg-brand-gradient text-black border-0 shadow-sm"
                              : "bg-surface text-text-secondary border-border hover:text-text-primary"
                          }
                        `}
                      >
                        {f.label}
                      </button>
                    );
                  })}
                </div>
              {frequency === "custom" && (
                <div className="flex items-center space-x-3">
                  
                  <input
                    type="number"
                    required
                    placeholder="Days"
                    value={customIntervalDays}
                    onChange={(e) => setCustomIntervalDays(e.target.value)}
                    className="w-24 min-w-0 shrink-0 px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                  />
                  <span className="text-[14px] text-text-secondary font-medium">
                    Days interval
                  </span>
                </div>
              )}
              <div className="min-w-0">
                <label className="block text-[16px] text-text-secondary/60 mb-2 ml-1">
                  Due Date
                </label>
                <input
                  type="date"
                  required
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                  className={`w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20 ${!nextDueDate ? "text-text-secondary/60" : "text-text-primary"}`}
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-background border border-border rounded-2xl">
                <div className="flex items-center space-x-3 text-text-primary">
                  {remindersEnabled ? (
                    <Bell size={20} className="text-primary" />
                  ) : (
                    <BellOff size={20} className="text-text-secondary" />
                  )}
                  <span className="text-[15px] font-semibold">Reminders</span>
                </div>
                <button
                  type="button"
                  onClick={() => setRemindersEnabled(!remindersEnabled)}
                  className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 ${remindersEnabled ? "bg-brand-gradient border-transparent" : "bg-surface border border-border"}`}
                >
                  <motion.div
                    layout
                    className={`w-5 h-5 rounded-full shadow-sm ${remindersEnabled ? "bg-surface" : "bg-text-secondary"}`}
                    animate={{ x: remindersEnabled ? 20 : 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                </button>
              </div>

              <textarea
                placeholder="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[16px] text-text-primary placeholder:text-text-secondary/70 focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px]"
              />

              <div className="min-w-0">
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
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
              
              <div className="pt-2 pb-0">
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm"
                >
                  Save Item
                </motion.button>
              </div>
            </div>
          </div>
        </form>
      </main>

      {newCategoryPrompt && createPortal(
        <div className="fixed inset-0 bg-black/60 z-[9999] flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-surface w-full max-w-sm rounded-[24px] p-6 shadow-2xl border border-border">
            <h3 className="text-xl font-bold text-text-primary mb-4">New Category</h3>
            <input
              type="text"
              autoFocus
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
        </div>,
        document.body
      )}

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
    </div>
  );
}
