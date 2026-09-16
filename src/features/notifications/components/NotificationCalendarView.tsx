import React, { useMemo, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useNavigate } from "react-router-dom";
import { db } from "@/src/features/core/db/db";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { RecurringOccurrenceService } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { useNotificationStore } from "../store/NotificationStore";
import { CalendarClock, CheckCircle2, ChevronRight, AlertCircle, Calendar } from "lucide-react";
import { motion } from "motion/react";
import { UpcomingItem } from "../reminderEngine/UpcomingPaymentService";
import { useDynamicNotifications } from "../hooks/useDynamicNotifications";
import { resolveFinancialEmoji } from "@/src/features/timeline/utils/financialEmoji";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";
import { PaymentActionSheet } from "@/src/features/recurring/components/PaymentActionSheet";

export function NotificationCalendarView() {
  const navigate = useNavigate();
  const { setIsCenterOpen } = useNotificationStore();
  const [selectedItem, setSelectedItem] = React.useState<UpcomingItem | null>(null);

  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);

  const { groups, upcomingItems, archivedItems, allGeneratedItems } = useDynamicNotifications();

  const handleNavigate = (item: UpcomingItem) => {
    setSelectedItem(item);
  };

  const handleEditTransaction = (id: string) => {
    setIsCenterOpen(false);
    setTimeout(() => {
      navigate(`/edit/${id}`);
    }, 300);
  };

  if (groups.length === 0 && archivedItems.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-text-secondary pb-10">
        <Calendar size={48} className="opacity-20 mb-4" strokeWidth={1.5} />
        <p className="text-lg font-medium">No Upcoming Payments</p>
        <p className="text-sm opacity-60">You're all clear for the next 7 days.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pt-2 pb-6 px-1 relative">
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
          transition={{ delay: groupIdx * 0.1 }}
          className="relative"
        >
          {/* Header */}
          <div className="flex items-center space-x-2 mb-4">
            <div className={`w-2 h-2 rounded-full ${group.dotColor}`}></div>
            <span className={`text-[14px] font-bold tracking-wide ${group.color.split(' ')[0]}`}>
              {group.label}
            </span>
          </div>

          {/* Items */}
          <div className="bg-surface rounded-2xl border border-border overflow-hidden">
            <div className="flex flex-col">
              {group.items.map((item, index) => {
                const isLast = index === group.items.length - 1;
                
                const dueStatusLabel = item.isOverdue 
                  ? (item.daysRemaining < 0 ? `Due ${Math.abs(item.daysRemaining)} days ago` : 'Overdue')
                  : item.daysRemaining === 0 ? 'Due Today' 
                  : item.daysRemaining === 1 ? 'Due Tomorrow' 
                  : `Due in ${item.daysRemaining} days`;

                return (
                  <TransactionListItem
                    key={item.id}
                    id={item.id}
                    type={item.type}
                    primaryLabel={item.title}
                    secondaryLabel={item.secondaryTitle || "Notification"}
                    amount={item.amount}
                    category={item.category}
                    isOverdue={item.isOverdue}
                    dueStatusLabel={dueStatusLabel}
                    onClick={() => handleNavigate(item)}
                    hideDivider={isLast}
                  />
                );
              })}
            </div>
          </div>
        </motion.div>
      ))}

      {/* Archived Notifications Section */}
      {archivedItems.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: groups.length * 0.1 }}
          className="relative pt-4 border-t border-border/60"
        >
          {/* Header */}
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

          {/* Items */}
          <div className="bg-surface rounded-2xl border border-border overflow-hidden opacity-90">
            <div className="flex flex-col">
              {archivedItems.map((item, index) => {
                const isLast = index === archivedItems.length - 1;
                
                const dueStatusLabel = item.isOverdue 
                  ? (item.daysRemaining < 0 ? `Due ${Math.abs(item.daysRemaining)} days ago` : 'Overdue')
                  : item.daysRemaining === 0 ? 'Due Today' 
                  : item.daysRemaining === 1 ? 'Due Tomorrow' 
                  : `Due in ${item.daysRemaining} days`;

                return (
                  <TransactionListItem
                    key={item.id}
                    id={item.id}
                    type={item.type}
                    primaryLabel={item.title}
                    secondaryLabel={item.secondaryTitle || "Archived Notification"}
                    amount={item.amount}
                    category={item.category}
                    isOverdue={false}
                    dueStatusLabel={dueStatusLabel}
                    onClick={() => handleNavigate(item)}
                    hideDivider={isLast}
                  />
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
      
      {selectedItem && selectedItem.occurrenceId && (
        <PaymentActionSheet
          occurrenceId={selectedItem.occurrenceId}
          defaultAmount={selectedItem.amount}
          defaultDate={selectedItem.dueDate.toISOString()}
          defaultTitle={selectedItem.title}
          defaultSubtitle={selectedItem.secondaryTitle}
          onClose={() => setSelectedItem(null)}
          onViewDetails={(id) => {
            setIsCenterOpen(false);
            setTimeout(() => navigate(`/recurring`), 300);
          }}
        />
      )}
      {selectedItem && !selectedItem.occurrenceId && (
        <PaymentActionSheet
          transactionId={selectedItem.id.replace('tx_', '')}
          defaultAmount={selectedItem.amount}
          defaultDate={selectedItem.dueDate.toISOString()}
          defaultTitle={selectedItem.title}
          defaultSubtitle={selectedItem.secondaryTitle}
          onClose={() => setSelectedItem(null)}
          onEditTransaction={handleEditTransaction}
        />
      )}
    </div>
  );
}
