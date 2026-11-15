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
  }, [location.state, items, occurrences, navigate]);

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
    <div className="fixed inset-0 w-full h-full flex flex-col bg-background overflow-hidden z-50">
      {/* Solid background wrapper for header to prevent any overlapping or smearing from corners */}
      <div className="shrink-0 bg-background z-30 relative">
        <header className="flex flex-col bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 dark:from-[#146BC5] dark:via-[#1499B6] dark:to-[#13B78A] rounded-b-[32px] shadow-sm dark:shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
          <div className="w-full max-w-lg mx-auto px-5 pt-safe-top-32 pb-6 flex flex-col box-border">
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
                onClick={() => navigate('/recurring/add?type=' + activeTab)}
                className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors shrink-0"
              >
                <Plus size={20} />
              </button>
            </div>
            
            <div className="flex bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 rounded-[20px] p-[4px] backdrop-blur-md mt-6 w-full box-border">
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

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar bg-background relative z-0 transform-gpu">
        <div className="w-full max-w-lg mx-auto px-5 pt-8 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] flex flex-col gap-6 box-border">
        <div className="w-full bg-surface border border-border rounded-[20px] py-4 px-5 shadow-sm relative overflow-hidden flex flex-col items-center justify-center">
            <h3 className="text-text-secondary text-[12px] font-bold uppercase tracking-wider mb-1 text-center w-full">
              Total Recurring {activeTab === "income" ? "Income" : "Expenses"}
            </h3>
            <p className="text-2xl font-bold tracking-tight text-text-primary text-center w-full">
              {formatCurrency(filteredItems.reduce((sum, item) => sum + item.amount, 0))}
            </p>
        </div>
        <section className="w-full box-border bg-surface border border-border rounded-[28px] p-5 md:p-6 shadow-sm relative z-0">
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
                className="overflow-hidden flex flex-col gap-1"
              >
                {pendingOccurrences.map((occ, index) => {
                  const item = items.find(i => i.id === occ.recurringId);
                  if (!item) return null;
                  const isOverdue = occ.status === "overdue";
                  return (
                  <React.Fragment key={occ.id}>
                    {index > 0 && <div className="w-[calc(100%-24px)] mx-auto h-[1px] bg-border/50 my-1" />}
                    <div
                      onClick={() => setSelectedOccurrenceId(occ.id!)}
                      className={`flex items-center justify-between py-3 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors rounded-xl px-3 ${isOverdue ? 'bg-red-500/10 dark:bg-red-500/15' : ''}`}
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
                    <div className="flex flex-col shrink-0 items-end">
                      <p className={`text-[16px] font-bold truncate ${item.type === "recurring_income" ? "text-financial-income" : "text-text-primary"}`}>
                        {item.type === "recurring_income" ? "+" : ""}{formatCurrency(occ.amount)}
                      </p>
                      <span className="text-[12px] font-bold text-primary mt-1">
                        {item.type === "recurring_income" ? "Receive" : "Pay Now"}
                      </span>
                    </div>
                    </div>
                  </React.Fragment>
                )})}
              </motion.div>
            )}
          </AnimatePresence>
        </section>
        <section>
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-20 h-20 bg-surface rounded-full flex items-center justify-center mb-5 text-text-secondary shadow-sm border border-border">
                <CalendarClock size={36} strokeWidth={1.5} />
              </div>
              <h3 className="text-[19px] font-bold text-text-primary mb-2">
                No Recurring Items
              </h3>
              <p className="text-[15px] text-text-secondary max-w-[240px] leading-relaxed mb-8">
                Manage bills, subscriptions, and regular incomes easily.
              </p>
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate('/recurring/add?type=' + activeTab)}
                className="px-6 py-3.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[15px] shadow-sm transition-all flex items-center"
              >
                <Plus size={20} className="mr-2" /> Add Recurring Item
              </motion.button>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-2 ml-1">
                Your Subscriptions & Payments
              </h2>
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setSelectedItem(item)}
                  className={`w-full box-border bg-surface border border-border rounded-[28px] p-5 md:p-6 cursor-pointer active:scale-[0.98] transition-all shadow-sm ${item.status === "paused" ? "opacity-60 grayscale-[0.5]" : ""}`}
                >
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-3 items-center">
                    <TransactionDisplayIcon 
                      category={item.category} 
                      subcategory={item.name} 
                      transactionType={item.type === "recurring_income" ? "income" : "expense"}
                      className="w-12 h-12 rounded-full shrink-0"
                    />
                    <div className="min-w-0 flex flex-col pr-1">
                      <h3 className="text-[17px] font-bold text-text-primary leading-tight truncate">
                        {item.name}
                      </h3>
                      <span className="text-[13px] font-medium text-text-secondary capitalize block truncate mt-0.5">
                        {item.frequency}
                        {item.frequency === "custom" && item.customIntervalDays
                          ? ` (${item.customIntervalDays}d)`
                          : ""}
                        <span className="opacity-50 mx-1.5">•</span>
                        {item.category}
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-[17px] font-bold tracking-tight truncate ${item.type === "recurring_income" ? "text-success" : "text-text-primary"}`}
                      >
                        {formatCurrency(item.amount)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[13px] font-medium text-text-secondary bg-background/60 px-4 py-3 rounded-2xl mt-4 border border-border/40 w-full box-border">
                    <div className="flex items-center min-w-0">
                      <CalendarClock size={15} className="mr-2.5 opacity-70 shrink-0" />
                      <span className="truncate">
                        Next: {new Date(item.nextDueDate).toLocaleDateString(
                          undefined,
                          {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          },
                        )}
                      </span>
                    </div>
                    {item.status === "paused" && (
                      <span className="font-bold flex items-center shrink-0 ml-2">
                        <Pause size={14} className="mr-1" /> Paused
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        </div>
      </main>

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
function RecurringDetailSheet({
  itemId,
  onClose,
}: {
  itemId: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const item = useLiveQuery(() => db.recurringItems.get(itemId), [itemId]);
  const { toast } = useToast();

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
        <div className="flex flex-col gap-6">
          
          <div className="bg-background rounded-[24px] p-6 text-center border border-border">
            
            <p className="text-[11px] font-bold text-text-secondary uppercase tracking-widest mb-2">
              Amount
            </p>
            <h3
              className={`text-3xl font-black tracking-tight leading-none truncate px-4 ${item.type === "recurring_income" ? "text-success" : "text-text-primary"}`}
            >
              
              {formatCurrency(item.amount)}
            </h3>
          </div>
          <div className="bg-background rounded-[24px] p-5 border border-border flex flex-col [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0 divide-y divide-border/50">
            
            <div className="flex justify-between items-center">
              
              <span className="text-[15px] text-text-secondary flex items-center">
                <CalendarClock size={16} className="mr-2" /> Next Due Date
              </span>
              <span className="text-[15px] font-semibold text-text-primary">
                {new Date(item.nextDueDate).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <div className="flex justify-between items-center">
              
              <span className="text-[15px] text-text-secondary flex items-center">
                <CheckCircle2 size={16} className="mr-2" /> Status
              </span>
              <span
                className={`text-[15px] font-bold capitalize ${item.status === "active" ? "text-success" : "text-warning"}`}
              >
                {item.status}
              </span>
            </div>
            <div className="flex justify-between items-center">
              
              <span className="text-[15px] text-text-secondary flex items-center">
                <Bell size={16} className="mr-2" /> Reminders
              </span>
              <span className="text-[15px] font-semibold text-text-primary">
                {item.remindersEnabled ? "On" : "Off"}
              </span>
            </div>
          </div>
          {item.receiptUrl && (
            <div className="flex justify-center">
              <ReceiptViewer receiptUrl={item.receiptUrl} />
            </div>
          )}
          {item.notes && (
            <div className="bg-background rounded-[20px] p-4 border border-border">
              
              <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-widest block mb-2">
                Notes
              </span>
              <p className="text-[15px] text-text-primary">{item.notes}</p>
            </div>
          )}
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
              onClick={() => { navigate('/recurring/edit/' + item.id); onClose(); }}
              className="flex flex-col items-center justify-center p-3 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0"
            >
              <Edit size={20} className="mb-1 shrink-0" />
              <span className="text-[11px] truncate w-full px-1">Edit</span>
            </button>
            <button
              onClick={deleteItem}
              className="flex flex-col items-center justify-center p-3 bg-danger-bg text-danger rounded-[16px] font-bold transition-transform active:scale-95 border border-transparent"
            >
              
              <Trash2 size={20} className="mb-1" />
              <span className="text-[12px]">Delete</span>
            </button>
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
      <div className="flex flex-col gap-3">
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
