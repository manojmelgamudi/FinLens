import { v4 as uuidv4 } from "uuid";
import { EventBus } from "@/src/features/core/services/EventBus";
import React, { useState, useEffect } from "react";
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
  StopCircle,
  Edit,
  Trash2,
  CheckCircle2,
  Clock,
  Bell,
  ArrowUpRight,
  ArrowDownRight,
  ChevronDown,
  ChevronUp,
  Archive,
  ArchiveRestore,
  XCircle,
  FileText,
  Smartphone,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { TransactionDisplayIcon } from "@/src/features/timeline/components/TransactionDisplayIcon";
import { ReceiptViewer } from "@/src/features/core/components/ReceiptViewer";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { db } from "@/src/features/core/db/db";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { RecurringItem } from "@/src/features/core/types/types";
import {
  RecurringOccurrenceService,
  calculateNextDueDate,
} from "../services/RecurringOccurrenceService";
import { TransactionLifecycleService } from "@/src/features/core/services/TransactionLifecycleService";
import { PaymentActionSheet } from "../components/PaymentActionSheet";

const STATUS_BADGE: Record<string, string> = {
  upcoming: "bg-blue-500/10 text-blue-500 border-blue-500/20",
  pending: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25",
  overdue: "bg-red-500/15 text-red-500 border-red-500/25",
  partial: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25",
  paid: "bg-emerald-500/15 text-emerald-500 border-emerald-500/25",
  skipped: "bg-zinc-500/15 text-text-secondary border-border",
  cancelled: "bg-rose-500/15 text-rose-500 border-rose-500/25",
  archived: "bg-slate-500/15 text-slate-500 border-slate-500/25",
};

export function RecurringList() {
  const navigate = useNavigate();
  const items = useLiveQuery(() => db.recurringItems.orderBy("createdAt").reverse().toArray()) || [];
  const occurrences = useLiveQuery(() => db.recurringOccurrences.toArray()) || [];
  const [selectedItem, setSelectedItem] = useState<RecurringItem | null>(null);
  const [selectedOccurrenceId, setSelectedOccurrenceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"expense" | "income">("expense");
  const [isUpcomingOpen, setIsUpcomingOpen] = useState(true);
  const location = useLocation();
  const hasOpenedRef = React.useRef(false);

  const todayIso = DateUtils.todayCalendarDate();

  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);

  useEffect(() => {
    if (location.state?.openEntityId && !hasOpenedRef.current) {
      const id = location.state.openEntityId;
      const occurrence = occurrences.find((o) => o.id === id);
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
    if (item.isDeleted || item.isArchived) return false;
    if (activeTab === "income") {
      return item.type === "recurring_income";
    }
    return item.type !== "recurring_income";
  });

  const activeTotal = filteredItems
    .filter((i) => i.status === "active")
    .reduce((sum, item) => sum + item.amount, 0);

  const pendingOccurrences = Array.from(
    occurrences
      .filter((o) => {
        if (
          o.isDeleted ||
          o.isArchived ||
          o.status === "paid" ||
          o.status === "skipped" ||
          o.status === "cancelled"
        )
          return false;
        const parentItem = items.find((i) => i.id === o.recurringId);
        if (
          !parentItem ||
          parentItem.isDeleted ||
          parentItem.isArchived ||
          parentItem.status === "stopped" ||
          parentItem.status === "cancelled" ||
          parentItem.status === "paused"
        )
          return false;
        const matchesTab =
          activeTab === "income"
            ? parentItem.type === "recurring_income"
            : parentItem.type !== "recurring_income";
        return matchesTab;
      })
      .reduce((map, o) => {
        const dedupKey = o.id || o.identity || `${o.recurringId}-${o.occurrenceDate}`;
        if (!map.has(dedupKey)) {
          const parentItem = items.find((i) => i.id === o.recurringId)!;
          const liveStatus = RecurringOccurrenceService.computeStatus(o, todayIso, parentItem);
          map.set(dedupKey, { occ: o, item: parentItem, liveStatus });
        }
        return map;
      }, new Map<string, { occ: typeof occurrences[number]; item: typeof items[number]; liveStatus: ReturnType<typeof RecurringOccurrenceService.computeStatus> }>())
      .values(),
  ).sort((a, b) => a.occ.occurrenceDate.localeCompare(b.occ.occurrenceDate));

  return (
    <div className="fixed inset-0 w-full h-full flex flex-col bg-background overflow-hidden z-50">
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
                onClick={() => navigate("/recurring/add?type=" + activeTab)}
                className="w-10 h-10 rounded-full bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 text-white flex items-center justify-center hover:bg-surface/30 dark:hover:bg-white/10 transition-colors shrink-0"
              >
                <Plus size={20} />
              </button>
            </div>

            <div className="flex bg-surface/20 dark:bg-black/20 border border-transparent dark:border-white/10 rounded-[20px] p-[4px] backdrop-blur-md mt-6 w-full box-border">
              {[
                { id: "expense", label: "Expense" },
                { id: "income", label: "Income" },
              ].map((type) => (
                <button
                  key={type.id}
                  onClick={() => setActiveTab(type.id as "expense" | "income")}
                  className={`flex-1 py-1.5 text-[15px] font-semibold rounded-[16px] transition-colors ${
                    activeTab === type.id ? "bg-surface text-text-primary shadow-sm" : "text-white/90 hover:text-white"
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>
        </header>
      </div>

      <main className="flex-1 overflow-y-auto overflow-x-hidden no-scrollbar bg-background relative z-0 transform-gpu">
        <div className="w-full max-w-lg mx-auto px-5 pt-6 pb-[calc(env(safe-area-inset-bottom,0px)+2rem)] flex flex-col gap-6 box-border">
          <div className="w-full bg-surface border border-border rounded-[20px] py-4 px-5 shadow-sm relative overflow-hidden flex flex-col items-center justify-center">
            <h3 className="text-text-secondary text-[12px] font-bold uppercase tracking-wider mb-1 text-center w-full">
              Active Recurring {activeTab === "income" ? "Income" : "Expenses"}
            </h3>
            <p className="text-2xl font-bold tracking-tight text-text-primary text-center w-full">
              {formatCurrency(activeTotal)}
            </p>
            <p className="text-[11px] text-text-secondary mt-1">
              Unpaid items are projected only until marked paid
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
                  <h2 className="text-[16px] font-bold text-text-primary">Upcoming & Due</h2>
                  <p className="text-[13px] text-text-secondary">
                    {pendingOccurrences.length > 0
                      ? `${pendingOccurrences.length} payment${pendingOccurrences.length === 1 ? "" : "s"} awaiting action`
                      : "All caught up"}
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
                  {pendingOccurrences.map(({ occ, item, liveStatus }, index) => (
                    <React.Fragment key={`${occ.id || occ.identity || "occ"}-${index}`}>
                      {index > 0 && <div className="w-[calc(100%-24px)] mx-auto h-[1px] bg-border/50 my-1" />}
                      <div
                        onClick={() => setSelectedOccurrenceId(occ.id!)}
                        className={`flex items-center justify-between py-3 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors rounded-xl px-3 ${
                          liveStatus === "overdue" ? "bg-red-500/10 dark:bg-red-500/15" : ""
                        }`}
                      >
                        <div className="flex-1 min-w-0 pr-3">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="text-[15px] font-bold text-text-primary truncate">
                              {item.name}
                            </p>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border shrink-0 ${
                                STATUS_BADGE[liveStatus] || STATUS_BADGE.upcoming
                              }`}
                            >
                              {liveStatus}
                            </span>
                          </div>
                          <p className="text-[12px] text-text-secondary truncate">
                            Due {DateUtils.formatDateOnly(occ.occurrenceDate, { month: "short", day: "numeric" })}
                            {liveStatus === "partial" && (occ.paidAmount || 0) > 0
                              ? ` • Paid ${formatCurrency(occ.paidAmount || 0)} of ${formatCurrency(occ.amount)}`
                              : ""}
                            {occ.paymentDeadline && occ.paymentDeadline !== occ.occurrenceDate
                              ? ` • Deadline ${DateUtils.formatDateOnly(occ.paymentDeadline, { month: "short", day: "numeric" })}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex flex-col shrink-0 items-end">
                          <p className={`text-[15px] font-bold truncate ${item.type === "recurring_income" ? "text-financial-income" : "text-text-primary"}`}>
                            {item.type === "recurring_income" ? "+" : ""}
                            {formatCurrency(
                              liveStatus === "partial"
                                ? Math.max(0, occ.remainingAmount ?? occ.amount - (occ.paidAmount || 0))
                                : occ.amount,
                            )}
                          </p>
                          <span className="text-[11px] font-bold text-primary mt-0.5">
                            {item.type === "recurring_income" ? "Receive" : "Pay Now"}
                          </span>
                        </div>
                      </div>
                    </React.Fragment>
                  ))}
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
                  onClick={() => navigate("/recurring/add?type=" + activeTab)}
                  className="px-6 py-3.5 bg-brand-gradient text-black font-bold border-0 rounded-2xl text-[15px] shadow-sm transition-all flex items-center"
                >
                  <Plus size={20} className="mr-2" /> Add Recurring Item
                </motion.button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest mb-2 ml-1">
                  Your Templates
                </h2>
                {filteredItems.map((item, idx) => {
                  const isStopped = item.status === "stopped" || item.status === "cancelled";
                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      onClick={() => setSelectedItem(item)}
                      className={`w-full box-border bg-surface border border-border rounded-[28px] p-5 cursor-pointer active:scale-[0.98] transition-all shadow-sm ${
                        item.status !== "active" ? "opacity-65 grayscale-[0.4]" : ""
                      }`}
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
                            className={`text-[17px] font-bold tracking-tight truncate ${
                              item.type === "recurring_income" ? "text-success" : "text-text-primary"
                            }`}
                          >
                            {formatCurrency(item.amount)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-[13px] font-medium text-text-secondary bg-background/60 px-4 py-3 rounded-2xl mt-4 border border-border/40 w-full box-border">
                        <div className="flex items-center min-w-0">
                          <CalendarClock size={15} className="mr-2.5 opacity-70 shrink-0" />
                          <span className="truncate">
                            Next:{" "}
                            {DateUtils.formatDateOnly(item.nextDueDate, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                        {item.status === "paused" && (
                          <span className="font-bold flex items-center shrink-0 ml-2 text-amber-500">
                            <Pause size={14} className="mr-1" /> Paused
                          </span>
                        )}
                        {isStopped && (
                          <span className="font-bold flex items-center shrink-0 ml-2 text-text-secondary">
                            <StopCircle size={14} className="mr-1" /> Stopped
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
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
            const item = items.find((i) => i.id === recurringId);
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

  const isStopped = item.status === "stopped" || item.status === "cancelled";

  const togglePause = async () => {
    const newStatus = item.status === "active" ? "paused" : "active";
    try {
      await RecurringOccurrenceService.setTemplateStatus(item.id!, newStatus);
      toast(`Recurring item ${newStatus === "active" ? "resumed" : "paused"}`, "success");
    } catch {
      toast("Failed to update status", "error");
    }
  };

  const stopItem = async () => {
    try {
      await TransactionLifecycleService.cancel({
        module: "recurring",
        recordId: item.id!,
        recordType: "template",
      });
      toast("Recurring item stopped (past paid history preserved)", "success");
    } catch {
      toast("Failed to stop recurring item", "error");
    }
  };

  const archiveItem = async () => {
    try {
      if (item.isArchived) {
        await TransactionLifecycleService.restore({
          module: "recurring",
          recordId: item.id!,
          recordType: "template",
        });
        toast("Recurring item restored from archive", "success");
      } else {
        await TransactionLifecycleService.archive({
          module: "recurring",
          recordId: item.id!,
          recordType: "template",
          allowActiveArchive: true,
        });
        toast("Recurring item archived", "success");
      }
      onClose();
    } catch (err: any) {
      toast(err.message || "Failed to update archive state", "error");
    }
  };

  const deleteItem = async () => {
    try {
      await db.recurringItems.update(item.id!, { isDeleted: true, updatedAt: Date.now() });
      EventBus.emit("bill_deleted", item);
      EventBus.emit("lifecycle:changed", {
        module: "recurring",
        recordId: item.id!,
        action: "cancel",
      });
      toast("Recurring item deleted", "success");
    } catch {
      toast("Failed to delete", "error");
    }
    onClose();
  };

  const skipNext = async () => {
    try {
      const unpaid = await db.recurringOccurrences
        .where("recurringId")
        .equals(item.id!)
        .filter((o) => !o.isDeleted && o.status !== "paid" && o.status !== "skipped")
        .toArray();
      if (unpaid.length > 0) {
        unpaid.sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate));
        await RecurringOccurrenceService.skip(unpaid[0].id);
      } else {
        const nextDate = calculateNextDueDate(
          item.nextDueDate,
          item.frequency,
          item.customIntervalDays,
        );
        await RecurringOccurrenceService.updateTemplateSafe(item.id!, {
          nextDueDate: DateUtils.getCalendarDate(nextDate),
        });
      }
      toast("Skipped next occurrence", "success");
    } catch {
      toast("Failed to skip", "error");
    }
  };

  return (
    <SafeSheetLayout
      onClose={onClose}
      isDragEnabled={false}
      customHeader={
        <div className="flex-none flex items-center justify-between px-4 pt-5 pb-4 border-b border-border/50 bg-surface z-10 sticky top-0">
          <div className="flex items-center space-x-4 min-w-0 flex-1">
            <div
              className={`w-12 h-12 rounded-full shrink-0 flex items-center justify-center ${
                item.type === "recurring_income" ? "bg-success-bg text-success" : "bg-primary/10 text-primary"
              }`}
            >
              {item.type === "bill" && <FileText size={20} />}
              {item.type === "subscription" && <CreditCard size={20} />}
              {item.type === "recurring_expense" && <ArrowDownRight size={20} />}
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
                    ? `(${item.customIntervalDays}d)`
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
            Template Amount
          </p>
          <h3
            className={`text-3xl font-black tracking-tight leading-none truncate px-4 ${
              item.type === "recurring_income" ? "text-success" : "text-text-primary"
            }`}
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
              {DateUtils.formatDateOnly(item.nextDueDate, {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
          {item.paymentDeadline && (
            <div className="flex justify-between items-center">
              <span className="text-[15px] text-text-secondary flex items-center">
                <Clock size={16} className="mr-2" /> Payment Deadline
              </span>
              <span className="text-[15px] font-semibold text-text-primary">
                {DateUtils.formatDateOnly(item.paymentDeadline, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            </div>
          )}
          <div className="flex justify-between items-center">
            <span className="text-[15px] text-text-secondary flex items-center">
              <CheckCircle2 size={16} className="mr-2" /> Status
            </span>
            <span
              className={`text-[15px] font-bold capitalize ${
                item.status === "active"
                  ? "text-success"
                  : isStopped
                    ? "text-text-secondary"
                    : "text-warning"
              }`}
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

        {item.customFields && Object.keys(item.customFields).length > 0 && (
          <div className="bg-background rounded-[20px] p-4 border border-border space-y-2">
            <span className="text-[12px] font-semibold text-text-secondary uppercase tracking-widest block">
              Additional Details
            </span>
            {Object.entries(item.customFields).map(([k, v]) => (
              <div key={k} className="flex justify-between text-sm">
                <span className="text-text-secondary capitalize">{k.replace(/^custom_/, "").replace(/_/g, " ")}</span>
                <span className="font-medium text-text-primary">{Array.isArray(v) ? v.join(", ") : String(v)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-5 gap-2 pt-2">
          <button
            onClick={togglePause}
            className={`flex flex-col items-center justify-center p-2.5 rounded-[16px] font-bold transition-transform active:scale-95 border min-w-0 ${
              item.status === "active"
                ? "bg-surface border-border text-text-primary"
                : "bg-brand-gradient text-black border-0"
            }`}
          >
            {item.status === "active" ? (
              <Pause size={18} className="mb-1 shrink-0" />
            ) : (
              <Play size={18} className="mb-1 shrink-0" />
            )}
            <span className="text-[10px] truncate w-full px-0.5">
              {item.status === "active" ? "Pause" : "Resume"}
            </span>
          </button>

          {!isStopped ? (
            <button
              onClick={stopItem}
              className="flex flex-col items-center justify-center p-2.5 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0"
            >
              <StopCircle size={18} className="mb-1 shrink-0" />
              <span className="text-[10px] truncate w-full px-0.5">Stop</span>
            </button>
          ) : (
            <button
              onClick={togglePause}
              className="flex flex-col items-center justify-center p-2.5 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0"
            >
              <Play size={18} className="mb-1 shrink-0" />
              <span className="text-[10px] truncate w-full px-0.5">Restart</span>
            </button>
          )}

          <button
            onClick={skipNext}
            disabled={isStopped}
            className="flex flex-col items-center justify-center p-2.5 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0 disabled:opacity-40"
          >
            <CalendarClock size={18} className="mb-1 shrink-0" />
            <span className="text-[10px] truncate w-full px-0.5">Skip</span>
          </button>

          <button
            onClick={() => {
              navigate("/recurring/edit/" + item.id);
              onClose();
            }}
            className="flex flex-col items-center justify-center p-2.5 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0"
          >
            <Edit size={18} className="mb-1 shrink-0" />
            <span className="text-[10px] truncate w-full px-0.5">Edit</span>
          </button>

          <button
            onClick={archiveItem}
            className="flex flex-col items-center justify-center p-2.5 bg-surface text-text-primary rounded-[16px] border border-border font-bold transition-transform active:scale-95 min-w-0"
          >
            {item.isArchived ? (
              <ArchiveRestore size={18} className="mb-1 shrink-0" />
            ) : (
              <Archive size={18} className="mb-1 shrink-0" />
            )}
            <span className="text-[10px] truncate w-full px-0.5">
              {item.isArchived ? "Restore" : "Archive"}
            </span>
          </button>

          <button
            onClick={deleteItem}
            className="flex flex-col items-center justify-center p-2.5 bg-danger-bg text-danger rounded-[16px] font-bold transition-transform active:scale-95 border border-transparent min-w-0"
          >
            <Trash2 size={18} className="mb-1 shrink-0" />
            <span className="text-[10px] truncate w-full px-0.5">Delete</span>
          </button>
        </div>

        <PaymentHistorySection itemId={item.id!} />
      </div>
    </SafeSheetLayout>
  );
}

function PaymentHistorySection({ itemId }: { itemId: string }) {
  const occurrences =
    useLiveQuery(
      () => db.recurringOccurrences.where("recurringId").equals(itemId).reverse().toArray(),
      [itemId],
    ) || [];

  const pastOccurrences = occurrences
    .filter(
      (o) =>
        !o.isDeleted &&
        (o.status === "paid" ||
          o.status === "partial" ||
          o.status === "skipped" ||
          o.status === "cancelled"),
    )
    .sort((a, b) => (b.actualDate || b.occurrenceDate).localeCompare(a.actualDate || a.occurrenceDate));

  if (pastOccurrences.length === 0) return null;

  return (
    <div className="mt-4">
      <h4 className="text-[13px] font-bold text-text-secondary uppercase tracking-widest mb-3 ml-1">
        Payment History
      </h4>
      <div className="flex flex-col gap-2.5">
        {pastOccurrences.map((occ, idx) => {
          const displayAmt =
            occ.status === "partial"
              ? occ.paidAmount || occ.actualAmount || 0
              : occ.actualAmount ?? occ.paidAmount ?? occ.amount;
          const displayDate = occ.actualDate || occ.occurrenceDate;
          const statusText =
            occ.status === "paid"
              ? "Paid"
              : occ.status === "partial"
                ? `Partial (${formatCurrency(displayAmt)} of ${formatCurrency(occ.amount)})`
                : occ.status === "cancelled"
                  ? "Cancelled"
                  : "Skipped";

          return (
            <div
              key={`${occ.id || occ.identity || "hist"}-${idx}`}
              className="flex justify-between items-center bg-background rounded-2xl p-4 border border-border"
            >
              <div>
                <p className="text-[15px] font-bold text-text-primary">
                  {DateUtils.formatDateOnly(displayDate, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
                <p
                  className={`text-[12px] font-semibold ${
                    occ.status === "paid"
                      ? "text-success"
                      : occ.status === "partial"
                        ? "text-amber-500"
                        : occ.status === "cancelled"
                          ? "text-rose-500"
                          : "text-text-secondary"
                  }`}
                >
                  {statusText}
                  {occ.actualDate && occ.actualDate !== occ.occurrenceDate
                    ? ` (Due ${DateUtils.formatDateOnly(occ.occurrenceDate, { month: "short", day: "numeric" })})`
                    : ""}
                </p>
              </div>
              <p
                className={`text-[15px] font-bold ${
                  occ.status === "paid" || occ.status === "partial"
                    ? "text-text-primary"
                    : "text-text-secondary line-through"
                }`}
              >
                {formatCurrency(displayAmt)}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

