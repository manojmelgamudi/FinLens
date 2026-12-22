import React, { useMemo, useState, useEffect } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Link, useNavigate } from "react-router-dom";
import { motion, PanInfo } from "motion/react";
import { CheckCircle2, ChevronRight, CalendarClock } from "lucide-react";
import { useNotificationStore } from "@/src/features/notifications/store/NotificationStore";
import { db } from "@/src/features/core/db/db";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { RecurringOccurrenceService } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { PaymentActionSheet } from "@/src/features/recurring/components/PaymentActionSheet";
import { TransactionEngine } from "@/src/features/timeline/utils/transactions";
import { resolveFinancialEmoji } from "@/src/features/timeline/utils/financialEmoji";
import { getFinancialMovementColor } from "@/src/features/core/utils/financialColors";

import { useDynamicNotifications } from "@/src/features/notifications/hooks/useDynamicNotifications";
import { UpcomingItem } from "@/src/features/notifications/reminderEngine/UpcomingPaymentService";
import { TransactionListItem } from "@/src/features/timeline/components/TransactionListItem";



export function UpcomingPaymentsWidget() {
  const navigate = useNavigate();
  const { setIsCenterOpen, setFilterCategory } = useNotificationStore();
  
  const { upcomingItems: allUpcomingItems } = useDynamicNotifications();

  const [selectedItem, setSelectedItem] = useState<UpcomingItem | null>(null);

  // Trigger generation on mount
  useEffect(() => {
    RecurringOccurrenceService.generateOccurrences();
  }, []);

  const upcomingItems = useMemo(() => {
    // Only keep items within next 7 days for the widget
    return allUpcomingItems.filter(item => item.daysRemaining <= 7);
  }, [allUpcomingItems]);

  const stats = useMemo(() => {
    let todayCount = 0;
    let tomorrowCount = 0;
    let next7DaysCount = 0;

    upcomingItems.forEach(i => {
      if (i.daysRemaining <= 0) todayCount++;
      else if (i.daysRemaining === 1) tomorrowCount++;
      else if (i.daysRemaining > 1 && i.daysRemaining <= 7) next7DaysCount++;
    });

    return { todayCount, tomorrowCount, next7DaysCount };
  }, [upcomingItems]);

  const displayedItems = upcomingItems.slice(0, 4);



  const getDueIndicator = (days: number, isOverdue: boolean) => {
    const { textClass, bgClass } = getFinancialMovementColor({
      type: "neutral",
      status: isOverdue ? "overdue" : "upcoming"
    });
    const classStr = `text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${textClass} ${bgClass}`;
    
    if (isOverdue) return <span className={classStr}>Overdue</span>;
    if (days === 0) return <span className={classStr}>Today</span>;
    if (days === 1) return <span className={classStr}>Tomorrow</span>;
    return <span className={classStr}>{days} Days</span>;
  };

  return (
    <div className="glass-card rounded-[24px] p-4 flex flex-col relative overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex flex-col space-y-1">
          <div className="flex items-center space-x-2">
            <CalendarClock size={16} className="text-primary" />
            <h2 className="text-[15px] font-bold text-text-primary uppercase tracking-wider">
              Upcoming
            </h2>
          </div>
          <div className="flex items-center space-x-2 text-[11px] font-bold text-text-secondary uppercase tracking-wider">
            <span>Today {stats.todayCount}</span>
            <span className="w-1 h-1 rounded-full bg-border"></span>
            <span>Tomorrow {stats.tomorrowCount}</span>
            <span className="w-1 h-1 rounded-full bg-border"></span>
            <span>Week {stats.next7DaysCount}</span>
          </div>
        </div>
        <button
          onClick={() => {
            setFilterCategory("Upcoming Payments");
            setIsCenterOpen(true);
          }}
          className="text-[13px] font-semibold text-primary hover:opacity-80 transition-opacity bg-primary/10 px-3 py-1.5 rounded-full"
        >
          View All
        </button>
      </div>

      {upcomingItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-5 text-center">
          <div className="w-10 h-10 bg-success-bg rounded-full flex items-center justify-center mb-2">
            <CheckCircle2 size={20} className="text-success" />
          </div>
          <h3 className="text-[14px] font-bold text-text-primary">
            You're all caught up
          </h3>
          <p className="text-[12px] text-text-secondary mt-0.5">
            Nothing due in the next 7 days.
          </p>
        </div>
      ) : (
        <div className="flex flex-col -mx-4">
          {displayedItems.map((item, index) => {
            const isLast = index === displayedItems.length - 1;
            return (
              <TransactionListItem
                key={`${item.id || "upcoming"}-${index}`}
                id={item.id}
                type={item.type}
                primaryLabel={item.title}
                secondaryLabel={""}
                amount={item.amount}
                category={item.category}
                isOverdue={item.isOverdue}
                dueStatusLabel={getDueIndicator(item.daysRemaining, item.isOverdue)}
                onClick={() => setSelectedItem(item)}
                hideDivider={isLast}
              />
            );
          })}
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
            if (selectedItem.entityType === "recurring") {
              navigate("/recurring");
            } else if (selectedItem.entityType === "people") {
              navigate(selectedItem.route || `/person/${id}`);
            } else if (selectedItem.entityType === "debt") {
              navigate(selectedItem.route || "/loans");
            }
          }}
          onEditTransaction={
            !selectedItem.occurrenceId &&
            !selectedItem.agreementId &&
            !selectedItem.loanId
              ? (id) => navigate(`/edit/${id}`)
              : undefined
          }
        />
      )}
    </div>
  );
}
