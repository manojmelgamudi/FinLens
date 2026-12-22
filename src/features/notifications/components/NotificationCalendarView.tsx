import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { RecurringOccurrenceService } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { useNotificationStore } from "../store/NotificationStore";
import { Calendar, History, ArchiveRestore, CheckCircle2 } from "lucide-react";
import { motion } from "motion/react";
import { UpcomingItem } from "../reminderEngine/UpcomingPaymentService";
import { useDynamicNotifications } from "../hooks/useDynamicNotifications";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { PaymentActionSheet } from "@/src/features/recurring/components/PaymentActionSheet";
import { useToast } from "@/src/features/core/context/ToastContext";

const HISTORY_STATUS_BADGES: Record<
  string,
  { label: string; className: string }
> = {
  paid: {
    label: "Paid",
    className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  completed: {
    label: "Completed",
    className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  },
  partial: {
    label: "Partial",
    className: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  },
  skipped: {
    label: "Skipped",
    className: "bg-slate-500/15 text-slate-600 dark:text-slate-300",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  },
  archived: {
    label: "Archived",
    className: "bg-slate-500/15 text-slate-500 dark:text-slate-400",
  },
  active: {
    label: "Active",
    className: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  },
};

export function NotificationCalendarView() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { setIsCenterOpen } = useNotificationStore();
  const [selectedItem, setSelectedItem] = useState<UpcomingItem | null>(null);
  const [activeTab, setActiveTab] = useState<"upcoming" | "history">("upcoming");

  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);

  const {
    groups,
    archivedItems,
    notificationHistory,
    unarchiveNotification,
  } = useDynamicNotifications();

  const handleOpenItem = (item: UpcomingItem) => {
    setSelectedItem(item);
  };

  const handleEditTransaction = (id: string) => {
    setIsCenterOpen(false);
    setTimeout(() => {
      navigate(`/edit/${id}`);
    }, 300);
  };

  const getModuleRoute = (moduleName: string) => {
    switch (moduleName) {
      case "recurring":
        return "/recurring";
      case "people":
      case "groups":
        return "/people";
      case "debts":
        return "/loans";
      case "savings":
        return "/savings";
      case "investments":
        return "/investments";
      default:
        return "/timeline";
    }
  };

  return (
    <div className="space-y-6 pt-2 pb-6 px-1 relative">
      {/* Upcoming / History Segmented Control */}
      <div className="bg-background p-1 rounded-2xl flex items-center border border-border/60">
        <button
          type="button"
          onClick={() => setActiveTab("upcoming")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-bold transition-colors ${
            activeTab === "upcoming"
              ? "bg-surface text-text-primary shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <Calendar size={15} />
          <span>Upcoming</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("history")}
          className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[13px] font-bold transition-colors ${
            activeTab === "history"
              ? "bg-surface text-text-primary shadow-sm"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          <History size={15} />
          <span>History</span>
          {notificationHistory.length > 0 && (
            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
              {notificationHistory.length}
            </span>
          )}
        </button>
      </div>

      {activeTab === "upcoming" && (
        <div className="space-y-8">
          {groups.length === 0 && archivedItems.length === 0 && (
            <div className="flex flex-col items-center justify-center text-text-secondary py-12">
              <Calendar size={48} className="opacity-20 mb-4" strokeWidth={1.5} />
              <p className="text-lg font-medium">No Upcoming Payments</p>
              <p className="text-sm opacity-60">You're all clear for the next 7 days.</p>
            </div>
          )}

          {groups.length === 0 && archivedItems.length > 0 && (
            <div className="flex flex-col items-center justify-center text-text-secondary py-6">
              <Calendar size={40} className="opacity-20 mb-2" strokeWidth={1.5} />
              <p className="text-base font-medium">No Active Upcoming Payments</p>
              <p className="text-xs opacity-60">You're all clear for active notifications.</p>
            </div>
          )}

          {groups.map((group, groupIdx) => (
            <motion.div
              key={group.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: groupIdx * 0.08 }}
              className="relative"
            >
              <div className="flex items-center space-x-2 mb-4">
                <div className={`w-2 h-2 rounded-full ${group.dotColor}`}></div>
                <span className={`text-[14px] font-bold tracking-wide ${group.color.split(" ")[0]}`}>
                  {group.label}
                </span>
              </div>

              <div className="bg-surface rounded-2xl border border-border overflow-hidden">
                <div className="flex flex-col">
                  {group.items.map((item, index) => {
                    const isLast = index === group.items.length - 1;
                    const baseDueLabel = item.isOverdue
                      ? item.daysRemaining < 0
                        ? `Due ${Math.abs(item.daysRemaining)} days ago`
                        : "Overdue"
                      : item.daysRemaining === 0
                        ? "Due Today"
                        : item.daysRemaining === 1
                          ? "Due Tomorrow"
                          : `Due in ${item.daysRemaining} days`;

                    const dueStatusLabel =
                      item.status === "partial" ? `${baseDueLabel} · Partial` : baseDueLabel;

                    return (
                      <TransactionListItem
                        key={`${item.id || "notif"}-${index}`}
                        id={item.id}
                        type={item.type}
                        primaryLabel={item.title}
                        secondaryLabel={item.secondaryTitle || "Notification"}
                        amount={item.amount}
                        category={item.category}
                        isOverdue={item.isOverdue}
                        dueStatusLabel={dueStatusLabel}
                        onClick={() => handleOpenItem(item)}
                        hideDivider={isLast}
                      />
                    );
                  })}
                </div>
              </div>
            </motion.div>
          ))}

          {archivedItems.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: groups.length * 0.08 }}
              className="relative pt-4 border-t border-border/60"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 rounded-full bg-slate-400"></div>
                  <span className="text-[14px] font-bold tracking-wide text-slate-500 dark:text-slate-400">
                    Archived Notifications
                  </span>
                </div>
                <span className="text-[12px] font-bold text-slate-500 bg-slate-500/10 px-2.5 py-0.5 rounded-full">
                  {archivedItems.length}
                </span>
              </div>

              <div className="bg-surface rounded-2xl border border-border overflow-hidden opacity-90">
                <div className="flex flex-col">
                  {archivedItems.map((item, index) => {
                    const isLast = index === archivedItems.length - 1;
                    const dueStatusLabel = item.isOverdue
                      ? item.daysRemaining < 0
                        ? `Due ${Math.abs(item.daysRemaining)} days ago`
                        : "Overdue"
                      : item.daysRemaining === 0
                        ? "Due Today"
                        : item.daysRemaining === 1
                          ? "Due Tomorrow"
                          : `Due in ${item.daysRemaining} days`;

                    return (
                      <TransactionListItem
                        key={`${item.id || "arch"}-${index}`}
                        id={item.id}
                        type={item.type}
                        primaryLabel={item.title}
                        secondaryLabel={item.secondaryTitle || "Archived Notification"}
                        amount={item.amount}
                        category={item.category}
                        isOverdue={false}
                        dueStatusLabel={dueStatusLabel}
                        onClick={() => handleOpenItem(item)}
                        hideDivider={isLast}
                      />
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      )}

      {activeTab === "history" && (
        <div className="space-y-3">
          {notificationHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-text-secondary py-12">
              <CheckCircle2 size={44} className="opacity-20 mb-3" strokeWidth={1.5} />
              <p className="text-base font-medium">No notification history yet</p>
              <p className="text-xs opacity-60 text-center mt-1 max-w-xs">
                Paid, partial, skipped, cancelled, and archived alerts will stay synced here.
              </p>
            </div>
          ) : (
            <div className="bg-surface rounded-2xl border border-border overflow-hidden divide-y divide-border/60">
              {notificationHistory.map((rec) => {
                const badge = HISTORY_STATUS_BADGES[rec.status] || HISTORY_STATUS_BADGES.active;
                const displayDate = rec.actionDate || rec.dueDate;
                const formattedDate = displayDate
                  ? DateUtils.formatDateOnly(displayDate, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : new Date(rec.stateChangedAt || rec.updatedAt).toLocaleDateString();

                return (
                  <div
                    key={rec.id}
                    className="p-4 flex items-center justify-between gap-3 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsCenterOpen(false);
                        navigate(getModuleRoute(rec.module));
                      }}
                      className="flex-1 min-w-0 text-left"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-[14px] font-bold text-text-primary truncate">
                          {rec.title}
                        </p>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-[12px] text-text-secondary truncate mt-0.5">
                        {[rec.subtitle || rec.module, formattedDate].filter(Boolean).join(" · ")}
                      </p>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      {typeof rec.amount === "number" && rec.amount > 0 && (
                        <span className="text-[14px] font-bold text-text-primary tabular-nums">
                          {formatCurrency(rec.amount)}
                        </span>
                      )}
                      {rec.isArchived && (
                        <button
                          type="button"
                          onClick={() => {
                            unarchiveNotification(rec.sourceKey, {
                              module: rec.module,
                              recordId: rec.recordId,
                            });
                            toast("Notification restored", "success");
                          }}
                          title="Restore notification"
                          className="p-2 rounded-xl bg-background hover:bg-border/40 text-text-secondary hover:text-text-primary transition-colors"
                        >
                          <ArchiveRestore size={15} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {selectedItem && (
        <PaymentActionSheet
          occurrenceId={selectedItem.occurrenceId}
          agreementId={selectedItem.agreementId}
          loanId={selectedItem.loanId}
          monthIndex={selectedItem.monthIndex}
          transactionId={
            !selectedItem.occurrenceId &&
            !selectedItem.agreementId &&
            !selectedItem.loanId
              ? selectedItem.id.replace("tx_", "")
              : undefined
          }
          defaultAmount={selectedItem.amount}
          defaultDate={selectedItem.dueDate.toISOString()}
          defaultTitle={selectedItem.title}
          defaultSubtitle={selectedItem.secondaryTitle}
          onClose={() => setSelectedItem(null)}
          onViewDetails={(id) => {
            setIsCenterOpen(false);
            setTimeout(() => {
              if (selectedItem.entityType === "recurring") {
                navigate("/recurring");
              } else if (selectedItem.entityType === "people") {
                navigate(selectedItem.route || `/person/${id}`);
              } else if (selectedItem.entityType === "debt") {
                navigate(selectedItem.route || "/loans");
              }
            }, 250);
          }}
          onEditTransaction={
            !selectedItem.occurrenceId &&
            !selectedItem.agreementId &&
            !selectedItem.loanId
              ? handleEditTransaction
              : undefined
          }
        />
      )}
    </div>
  );
}

