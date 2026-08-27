import { v4 as uuidv4 } from "uuid";
import { EventBus } from "@/src/features/core/services/EventBus";
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { useToast } from "@/src/features/core/context/ToastContext";
import {
  ChevronLeft,
  Plus,
  CalendarClock,
  CreditCard,
  Play,
  Pause,
  Edit,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  X,
  Bell,
  BellOff,
  ArrowUpRight,
  ArrowDownRight,
  Smartphone,
  FileText,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Camera, } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { resolveFinancialEmoji } from "@/src/features/timeline/utils/financialEmoji";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { ReceiptSourcePicker } from "@/src/features/core/components/ReceiptSourcePicker";
import { SegmentedControl } from "@/src/features/core/components/SegmentedControl";
import { db } from "@/src/features/core/db/db";
import { auth } from "@/src/features/core/db/firebase";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import {
  RecurringItem,
  RecurringType,
  RecurringFrequency,
  RecurringStatus,
  Transaction,
  TransactionType,
} from "@/src/features/core/types/types";
import { getTransactionStyling } from "@/src/features/timeline/utils/iconMapping";
import { RecurringOccurrenceService, calculateNextDueDate } from "../services/RecurringOccurrenceService";
import { PaymentActionSheet } from "../components/PaymentActionSheet";
import { Button } from "@/src/features/core/components/Button";

const toLocalDatetime = (isoString?: string) => {
  if (!isoString) return "";
  const d = new Date(isoString);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
};
export function RecurringList() {
  const navigate = useNavigate();
  const items = useLiveQuery(() => db.recurringItems.orderBy("createdAt").reverse().toArray()) || [];
  const occurrences = useLiveQuery(() => db.recurringOccurrences.toArray()) || [];
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [returnUrl, setReturnUrl] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<RecurringItem | null>(null);
  const [selectedOccurrenceId, setSelectedOccurrenceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"expense" | "income">("expense");
  const [isUpcomingOpen, setIsUpcomingOpen] = useState(false);
  const location = useLocation();
  const hasOpenedRef = React.useRef(false);

  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);

  useEffect(() => {
    if (location.state?.openEntityId && !hasOpenedRef.current) {
      const id = location.state.openEntityId;
      const occurrence = occurrences.find(o => o.id === id);
      if (occurrence) {
        hasOpenedRef.current = true;
        setSelectedOccurrenceId(id);
      } else {
        const item = items.find((i) => i.id === id);
        if (item) {
          hasOpenedRef.current = true;
          setSelectedItem(item);
        }
      }
    }
    
    if (location.state?.openAddMenu) {
      setIsAddOpen(true);
      if (location.state?.returnUrl) setReturnUrl(location.state.returnUrl);
      navigate(location.pathname, { replace: true, state: { ...location.state, openAddMenu: undefined, returnUrl: undefined } });
    }
  }, [location.state, items, occurrences, navigate]);

  const handleCloseAddSheet = (saved?: boolean) => {
    setIsAddOpen(false);
    if (returnUrl) {
      setReturnUrl(null);
      navigate(returnUrl);
    }
  };

  const filteredItems = items.filter((item) => {
    if (item.isDeleted) return false;
    if (activeTab === "income") {
      return item.type === "recurring_income";
    } else {
      return item.type !== "recurring_income";
    }
  });

  const pendingOccurrences = occurrences
    .filter(o => {
      if ((o.status !== "upcoming" && o.status !== "due" && o.status !== "overdue") || o.isDeleted) return false;
      const parentItem = items.find(i => i.id === o.recurringId);
      if (!parentItem || parentItem.isDeleted) return false;
      return true;
    })
    .sort((a, b) => new Date(a.occurrenceDate).getTime() - new Date(b.occurrenceDate).getTime());
  // Removed unused typeIcons dictionary
  return (
    <div className="flex flex-col absolute inset-0 w-full min-h-0 bg-background overflow-hidden">
      <div className="bg-background">
        <header className="sticky top-0 z-30 flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="px-6 pt-28 pb-6 flex flex-col w-full">
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center min-w-0 flex-1">
                <button
                  onClick={() => navigate(-1)}
                  className="p-2 -ml-2 mr-2 text-white hover:bg-surface/20 rounded-full transition-colors shrink-0"
                >
                  <ChevronLeft size={24} />
                </button>
                <h1 className="text-[28px] font-bold text-white tracking-wide truncate min-w-0 pr-4">
                  Recurring
                </h1>
              </div>
              <button
                onClick={() => setIsAddOpen(true)}
                className="w-10 h-10 rounded-full bg-surface/20 dark:bg-[#0F1728]/72 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors shrink-0"
              >
                <Plus size={20} />
              </button>
            </div>
            
            <div className="flex bg-surface/20 dark:bg-[#0F1728]/72 border border-transparent dark:border-white/10 rounded-[20px] p-[4px] backdrop-blur-md mt-6">
              {[
                { id: "expense", label: "Expense" },
                { id: "income", label: "Income" }
              ].map((type) => (
                <button
                  key={type.id}
                  onClick={() => setActiveTab(type.id as any)}
                  className={`flex-1 py-1.5 text-[15px] font-semibold rounded-[16px] transition-colors ${activeTab === type.id ? "bg-surface text-text-primary shadow-sm" : "text-white/90 hover:text-white"}`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-5 py-6 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] space-y-8 bg-background">
        <div className="bg-surface border border-border rounded-[24px] p-5 shadow-sm relative overflow-hidden flex flex-col items-center justify-center">
            <h3 className="text-text-secondary text-sm font-medium mb-1">
              Total Recurring {activeTab === "income" ? "Income" : "Expenses"}
            </h3>
            <p className="text-3xl font-bold text-text-primary">
              {formatCurrency(filteredItems.reduce((sum, item) => sum + item.amount, 0))}
            </p>
        </div>
        <section className="bg-surface border border-border rounded-[28px] p-5 shadow-sm">
          <div 
            className="flex items-center justify-between cursor-pointer"
            onClick={() => setIsUpcomingOpen(!isUpcomingOpen)}
          >
            <div className="flex items-center">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mr-3">
                <Clock size={20} className="text-primary" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-text-primary">Upcoming Payments</h2>
                <p className="text-[13px] text-text-secondary">
                  {pendingOccurrences.length > 0 
                    ? `${pendingOccurrences.length} payment${pendingOccurrences.length === 1 ? '' : 's'} upcoming` 
                    : "No upcoming payments"}
                </p>
              </div>
            </div>
            <button className="p-2 text-text-secondary">
              {isUpcomingOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
          </div>
          
          <AnimatePresence>
            {isUpcomingOpen && pendingOccurrences.length > 0 && (
              <motion.div
                initial={{ height: 0, opacity: 0, marginTop: 0 }}
                animate={{ height: "auto", opacity: 1, marginTop: 16 }}
                exit={{ height: 0, opacity: 0, marginTop: 0 }}
                className="overflow-hidden space-y-3"
              >
                {pendingOccurrences.map((occ) => {
                  const item = items.find(i => i.id === occ.recurringId);
                  if (!item) return null;
                  const isOverdue = occ.status === "overdue";
                  return (
                  <div
                    key={occ.id}
                    onClick={() => setSelectedOccurrenceId(occ.id!)}
                    className={`bg-surface border ${isOverdue ? "border-red-500/50" : "border-primary/30"} rounded-[20px] p-4 flex items-center justify-between shadow-sm cursor-pointer hover:bg-black/5 dark:hover:bg-surface/5 transition-colors`}
                  >
                    <div className="flex-1 min-w-0 pr-3">
                      <p className="text-[16px] font-bold text-text-primary mb-1 truncate flex items-center gap-2">
                        {item.name}
                        {isOverdue && <span className="text-[10px] bg-red-500/10 text-red-500 px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">Overdue</span>}
                      </p>
                      <p className="text-[13px] text-text-secondary truncate mb-1">
                        Due: {new Date(occ.occurrenceDate).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex space-x-2 shrink-0 items-center">
                      <p className={`text-[18px] font-black truncate mr-2 ${item.type === "recurring_income" ? "text-success" : "text-text-primary"}`}>
                        {formatCurrency(occ.amount)}
                      </p>
                      <ChevronRight size={20} className="text-text-tertiary" />
                    </div>
                  </div>
                )})}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
        <section>
          {" "}
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              {" "}
              <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mb-5 text-text-secondary shadow-sm border border-border">
                {" "}
                <CalendarClock size={36} strokeWidth={1.5} />{" "}
              </div>{" "}
              <h3 className="text-[19px] font-bold text-text-primary mb-2">
                No Recurring Items
              </h3>{" "}
              <p className="text-[15px] text-text-secondary max-w-[240px] leading-relaxed mb-8">
                Manage bills, subscriptions, and regular incomes easily.
              </p>{" "}
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => setIsAddOpen(true)}
                className="px-6 py-3.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[15px] font-bold shadow-sm transition-all flex items-center"
              >
                {" "}
                <Plus size={20} className="mr-2" /> Add Recurring Item{" "}
              </motion.button>{" "}
            </div>
          ) : (
            <div className="space-y-3">
              {" "}
              <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1">
                Your Subscriptions & Payments
              </h2>{" "}
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
                  className={`bg-surface border border-border rounded-[24px] p-5 cursor-pointer active:scale-[0.98] transition-all shadow-sm ${item.status === "paused" ? "opacity-60 grayscale-[0.5]" : ""}`}
                >
                  {" "}
                  <div className="flex items-start justify-between mb-3 min-w-0">
                    <div className="flex items-center space-x-3 min-w-0 flex-1">
                      <TransactionDisplayIcon 
                        category={item.category} 
                        subcategory={item.name} 
                        transactionType={item.type === "recurring_income" ? "income" : "expense"}
                        className="w-12 h-12 rounded-full shrink-0"
                      />
                      <div className="min-w-0 flex-1 pr-3">
                        <h3 className="text-[17px] font-bold text-text-primary leading-tight truncate">
                          {item.name}
                        </h3>
                        <span className="text-[13px] font-medium text-text-secondary capitalize block truncate">
                          {item.frequency}{" "}
                          {item.frequency === "custom" &&
                          item.customIntervalDays
                            ? `(${item.customIntervalDays}d)`
                            : ""}{" "}
                          • {item.category}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 max-w-[40%]">
                      <p
                        className={`text-[17px] font-bold tracking-tight truncate ${item.type === "recurring_income" ? "text-success" : "text-text-primary"}`}
                      >
                        {formatCurrency(item.amount)}
                      </p>
                    </div>
                  </div>{" "}
                  <div className="flex items-center justify-between text-[13px] text-text-secondary bg-background/50 px-3 py-2 rounded-xl border border-border/30">
                    {" "}
                    <div className="flex items-center">
                      {" "}
                      <CalendarClock size={14} className="mr-2" />{" "}
                      <span className="truncate">
                        Next:{" "}
                        {new Date(item.nextDueDate).toLocaleDateString(
                          undefined,
                          {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          },
                        )}
                      </span>{" "}
                    </div>{" "}
                    {item.status === "paused" && (
                      <span className="font-bold flex items-center">
                        <Pause size={14} className="mr-1" /> Paused
                      </span>
                    )}{" "}
                  </div>{" "}
                </div>
              ))}{" "}
            </div>
          )}{" "}
        </section>{" "}
      </main>
      <AnimatePresence>
        {isAddOpen && (
          <AddRecurringSheet onClose={handleCloseAddSheet} initialTab={activeTab} />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {selectedItem && (
          <RecurringDetailSheet
            itemId={selectedItem.id!}
            onClose={() => setSelectedItem(null)}
          />
        )}
      </AnimatePresence>
      {selectedOccurrenceId && (
        <PaymentActionSheet
          occurrenceId={selectedOccurrenceId}
          onClose={() => setSelectedOccurrenceId(null)}
          onViewDetails={(recurringId) => {
            setSelectedOccurrenceId(null);
            const item = items.find(i => i.id === recurringId);
            if (item) setSelectedItem(item);
          }}
        />
      )}
    </div>
  );
}
export function AddRecurringSheet({
  onClose,
  initialItem,
  initialTab = "expense",
}: {
  onClose: (saved?: boolean) => void;
  initialItem?: RecurringItem;
  initialTab?: "expense" | "income";
}) {
  const { toast } = useToast();
  const [name, setName] = useState(initialItem?.name || "");
  const [type, setType] = useState<RecurringType>(
    initialItem?.type || (initialTab === "income" ? "recurring_income" : "subscription"),
  );
  
  const isIncome = type === "recurring_income";
  const [amount, setAmount] = useState(initialItem?.amount?.toString() || "");
  const [frequency, setFrequency] = useState<RecurringFrequency>(
    initialItem?.frequency || "monthly",
  );
  const [customIntervalDays, setCustomIntervalDays] = useState(
    initialItem?.customIntervalDays?.toString() || "14",
  );
  const [category, setCategory] = useState(initialItem?.category || "");
  const [newCategoryPrompt, setNewCategoryPrompt] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [nextDueDate, setNextDueDate] = useState(() => {
    if (initialItem?.nextDueDate)
      return toLocalDatetime(initialItem.nextDueDate);
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [remindersEnabled, setRemindersEnabled] = useState(
    initialItem?.remindersEnabled ?? true,
  );
  const [notes, setNotes] = useState(initialItem?.notes || "");
  const [receiptUrl, setReceiptUrl] = useState(initialItem?.receiptUrl || "");
  const [showReceiptPicker, setShowReceiptPicker] = useState(false);
  const categories = useLiveQuery(() => db.categories.toArray()) || [];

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
    onClose(true);
  };
  return createPortal(
    <motion.div
      initial={{ opacity: 0, y: "100%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: "100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-[100] flex flex-col h-full bg-background pb-[0px]"
    >
      {/* Fixed Blue Background */}
      <div className="absolute top-0 left-0 right-0 h-[45vh] bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] z-0" />

      <header className="flex items-center justify-between px-4 pt-safe-top-16 pb-4 z-20 w-full relative">
        <div className="w-[44px] flex-shrink-0">
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={() => onClose(false)}
            className="p-2 -ml-2 rounded-full hover:bg-surface/10 dark:hover:bg-white/10 transition-colors text-white/90 hover:text-white"
          >
            <ChevronLeft size={28} strokeWidth={2.5} />
          </motion.button>
        </div>
        
        <div className="flex-1 flex justify-center">
          <span className="inline-block text-[11px] font-bold text-white uppercase tracking-widest bg-surface/20 dark:bg-[#0F1728]/72 px-3 py-1.5 rounded-full border border-white/20 dark:border-white/10 shadow-sm backdrop-blur-sm">
            RECURRING
          </span>
        </div>

        <div className="w-[44px] flex justify-end flex-shrink-0"></div>
      </header>

      <main className="flex-1 overflow-y-auto overflow-x-hidden z-10 flex flex-col relative">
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

          <div className="flex-1 px-4 pt-6 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] space-y-5 bg-background rounded-t-[40px] shadow-[0_-8px_30px_rgba(0,0,0,0.08)] relative z-20">
            {/* Main Details */}
            {/* Main Details */}
            <div className="bg-surface p-4 rounded-[32px] border border-border shadow-sm flex flex-col space-y-6">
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
                            ? "bg-surface dark:bg-white/15 text-text-primary dark:text-white shadow-sm border border-black/[0.04]"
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
                <select
                  value={category}
                  onChange={handleCategoryChange}
                  required
                  className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20 text-text-primary"
                >
                <option value="" disabled>
                  Select Category
                </option>
                {categories.filter(c => !c.isArchived && (c.type === "both" || c.type === (isIncome ? "income" : "expense"))).map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
                <option value="___NEW___">+ Create New Category</option>
              </select>
              </div>
            </div>
            <div className="space-y-4">
              {" "}
              <input
                type="text"
                required
                placeholder="Name (e.g. Netflix)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
              />{" "}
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
              </div>{" "}
              {/* Amount is now in the header */}
              <div>
                {" "}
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
              </div>{" "}
              {frequency === "custom" && (
                <div className="flex items-center space-x-3">
                  {" "}
                  <input
                    type="number"
                    required
                    placeholder="Days"
                    value={customIntervalDays}
                    onChange={(e) => setCustomIntervalDays(e.target.value)}
                    className="w-24 min-w-0 shrink-0 px-4 py-3 bg-background border border-border rounded-xl text-[15px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                  />{" "}
                  <span className="text-[14px] text-text-secondary font-medium">
                    Days interval
                  </span>{" "}
                </div>
              )}{" "}
              <div className="min-w-0">
                <label className="block text-[14px] font-semibold text-text-secondary mb-2 ml-1">
                  Next Due Date
                </label>
                <input
                  type="datetime-local"
                  required
                  value={nextDueDate}
                  onChange={(e) => setNextDueDate(e.target.value)}
                  onClick={(e) => { try { if ("showPicker" in HTMLInputElement.prototype) { (e.target as HTMLInputElement).showPicker(); } } catch (err) {} }}
                  className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[17px] focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>{" "}


              <div className="flex items-center justify-between p-4 bg-background border border-border rounded-2xl">
                {" "}
                <div className="flex items-center space-x-3 text-text-primary">
                  {" "}
                  {remindersEnabled ? (
                    <Bell size={20} className="text-primary" />
                  ) : (
                    <BellOff size={20} className="text-text-secondary" />
                  )}{" "}
                  <span className="text-[15px] font-semibold">
                    Reminders
                  </span>{" "}
                </div>{" "}
                <button
                  type="button"
                  onClick={() => setRemindersEnabled(!remindersEnabled)}
                  className={`w-12 h-7 rounded-full transition-colors relative flex items-center px-1 ${remindersEnabled ? "bg-brand-gradient border-transparent" : "bg-surface border border-border"}`}
                >
                  {" "}
                  <motion.div
                    layout
                    className={`w-5 h-5 rounded-full shadow-sm ${remindersEnabled ? "bg-surface" : "bg-text-secondary"}`}
                    animate={{ x: remindersEnabled ? 20 : 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />{" "}
                </button>{" "}
              </div>{" "}
              <textarea
                placeholder="Notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-w-0 px-5 py-4 bg-background border border-border rounded-2xl text-[16px] placeholder:text-text-secondary/70 focus:outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px]"
              />{" "}
              
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                className="w-full py-4 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[17px] shadow-sm mt-4"
              >
                Save Item
              </motion.button>
            </div>{" "}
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
    </motion.div>,
    document.body
  );
}
function RecurringDetailSheet({
  itemId,
  onClose,
}: {
  itemId: string;
  onClose: () => void;
}) {
  const item = useLiveQuery(() => db.recurringItems.get(itemId), [itemId]);
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (item?.isDeleted) {
      onClose();
    }
  }, [item?.isDeleted, onClose]);

  if (!item || item.isDeleted) return null;
  const toggleStatus = async () => {
    const newStatus = item.status === "active" ? "paused" : "active";
    try {
      await db.recurringItems.update(item.id!, {
        status: newStatus,
        updatedAt: Date.now(),
      });
      toast(`Successfully ${newStatus === "active" ? "resumed" : "paused"}`, "success");
    } catch (e) { toast("Failed to update status", "error"); }
  };
  const deleteItem = async () => {

    try {
      await db.recurringItems.update(item.id!, { isDeleted: true, updatedAt: Date.now() });
    EventBus.emit("bill_deleted", item);
    toast("Recurring payment deleted", "success");
    } catch (e) { toast("Failed to delete", "error"); }
    onClose();
  };
  const skipNext = async () => {
    const nextDate = calculateNextDueDate(
      item.nextDueDate,
      item.frequency,
      item.customIntervalDays,
    );
    try {
      await db.recurringItems.update(item.id!, {
        nextDueDate: nextDate,
        updatedAt: Date.now(),
      });
      toast("Skipped next occurrence", "success");
    } catch(e) { toast("Failed to skip", "error"); }
  };
  if (isEditing) {
    return (
      <AddRecurringSheet
        initialItem={item}
        onClose={() => {
          setIsEditing(false);
        }}
      />
    );
  }
  return (
    <>
      <SafeSheetLayout
        onClose={onClose}
        isDragEnabled={false}
        customHeader={
          <div className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 bg-surface z-10 sticky top-0">
            <div className="flex items-center space-x-4 min-w-0 flex-1">
              <div
                className={`w-12 h-12 rounded-full shrink-0 flex items-center justify-center ${item.type === "recurring_income" ? "bg-success-bg text-success" : "bg-primary/10 text-primary"}`}
              >
                {item.type === "bill" && <FileText size={20} />}
                {item.type === "subscription" && <CreditCard size={20} />}
                {item.type === "recurring_expense" && (
                  <ArrowDownRight size={20} />
                )}
                {item.type === "recurring_income" && <ArrowUpRight size={20} />}
                {item.type === "recharge" && <Smartphone size={20} />}
              </div>
              <div className="min-w-0 flex-1 pr-3">
                <div className="flex items-center space-x-2 mb-1.5 flex-wrap gap-y-1">
                  <span className="px-1.5 py-0.5 bg-background border border-border text-text-primary rounded text-[9px] font-bold uppercase tracking-wider shrink-0">
                    {item.type.replace("_", " ")}
                  </span>
                  <span className="px-1.5 py-0.5 bg-background border border-border text-text-primary rounded text-[9px] font-bold uppercase tracking-wider shrink-0">
                    {item.frequency}
                    {item.frequency === "custom" && item.customIntervalDays
                      ? `(${item.customIntervalDays} days)`
                      : ""}
                  </span>
                </div>
                <h2 className="text-[22px] font-bold text-text-primary leading-tight mb-1 truncate">
                  {item.name}
                </h2>
              </div>
            </div>
          </div>
        }
      >
        <div className="space-y-6">
          {" "}
          <div className="bg-background rounded-[24px] p-6 text-center border border-border">
            {" "}
            <p className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-2">
              Amount
            </p>{" "}
            <h3
              className={`text-3xl font-black tracking-tight leading-none truncate px-4 ${item.type === "recurring_income" ? "text-success" : "text-text-primary"}`}
            >
              {" "}
              {formatCurrency(item.amount)}{" "}
            </h3>{" "}
          </div>{" "}
          <div className="bg-background rounded-[24px] p-5 border border-border flex flex-col [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0 divide-y divide-border/50">
            {" "}
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[15px] text-text-secondary flex items-center">
                <CalendarClock size={16} className="mr-2" /> Next Due Date
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {new Date(item.nextDueDate).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>{" "}
            </div>{" "}
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[15px] text-text-secondary flex items-center">
                <CheckCircle2 size={16} className="mr-2" /> Status
              </span>{" "}
              <span
                className={`text-[15px] font-bold capitalize ${item.status === "active" ? "text-success" : "text-warning"}`}
              >
                {item.status}
              </span>{" "}
            </div>{" "}
            <div className="flex justify-between items-center">
              {" "}
              <span className="text-[15px] text-text-secondary flex items-center">
                <Bell size={16} className="mr-2" /> Reminders
              </span>{" "}
              <span className="text-[15px] font-semibold text-text-primary">
                {item.remindersEnabled ? "On" : "Off"}
              </span>{" "}
            </div>{" "}
          </div>{" "}
          {item.receiptUrl && (
            <div className="flex justify-center">
              <ReceiptViewer receiptUrl={item.receiptUrl} />
            </div>
          )}{" "}
          {item.notes && (
            <div className="bg-background rounded-[20px] p-4 border border-border">
              {" "}
              <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block mb-2">
                Notes
              </span>{" "}
              <p className="text-[15px] text-text-primary">{item.notes}</p>{" "}
            </div>
          )}{" "}
          <div className="grid grid-cols-4 gap-2 pt-2">
            <button
              onClick={toggleStatus}
              className={`flex flex-col items-center justify-center p-3 rounded-[16px] font-bold transition-transform active:scale-95 border min-w-0 ${item.status === "active" ? "bg-surface border-border text-text-primary" : "bg-brand-gradient text-black font-bold border-0 border-transparent"}`}
            >
              {item.status === "active" ? (
                <Pause size={20} className="mb-1 shrink-0" />
              ) : (
                <Play size={20} className="mb-1 shrink-0" />
              )}
              <span className="text-[11px] truncate w-full px-1">
                {item.status === "active" ? "Pause" : "Resume"}
              </span>
            </button>
            <button
              onClick={skipNext}
              className="flex flex-col items-center justify-center p-3 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0"
            >
              <CalendarClock size={20} className="mb-1 shrink-0" />
              <span className="text-[11px] truncate w-full px-1">Skip Next</span>
            </button>
            <button
              onClick={() => setIsEditing(true)}
              className="flex flex-col items-center justify-center p-3 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0"
            >
              <Edit size={20} className="mb-1 shrink-0" />
              <span className="text-[11px] truncate w-full px-1">Edit</span>
            </button>
            <button
              onClick={deleteItem}
              className="flex flex-col items-center justify-center p-3 bg-danger-bg text-danger rounded-[16px] font-bold transition-transform active:scale-95 border border-transparent"
            >
              {" "}
              <Trash2 size={20} className="mb-1" />{" "}
              <span className="text-[12px]">Delete</span>{" "}
            </button>{" "}
          </div>
          
          <PaymentHistorySection itemId={item.id!} />
        </div>
      </SafeSheetLayout>
    </>
  );
}

function PaymentHistorySection({ itemId }: { itemId: string }) {
  const occurrences = useLiveQuery(() => 
    db.recurringOccurrences.where("recurringId").equals(itemId).reverse().toArray(), 
    [itemId]
  ) || [];
  
  const pastOccurrences = occurrences.filter(o => o.status === "paid" || o.status === "skipped");
  
  if (pastOccurrences.length === 0) return null;

  return (
    <div className="mt-8">
      <h4 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-4 ml-1">
        Payment History
      </h4>
      <div className="space-y-3">
        {pastOccurrences.map(occ => (
          <div key={occ.id} className="flex justify-between items-center bg-background rounded-2xl p-4 border border-border">
            <div>
              <p className="text-[15px] font-bold text-text-primary">
                {new Date(occ.occurrenceDate).toLocaleDateString()}
              </p>
              <p className={`text-[13px] font-medium ${occ.status === "paid" ? "text-success" : "text-text-secondary"}`}>
                {occ.status === "paid" ? "Paid" : "Skipped"}
              </p>
            </div>
            <p className={`text-[15px] font-bold ${occ.status === "paid" ? "text-text-primary" : "text-text-secondary line-through"}`}>
              {formatCurrency(occ.amount)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
