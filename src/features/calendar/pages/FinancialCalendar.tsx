import React, { useState, useEffect, useMemo } from "react";
import { ChevronLeft, Calendar as CalendarIcon, List, CheckCircle2, ChevronRight, Briefcase, TrendingUp, Bell, Target, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { SegmentedControl } from "@/src/features/core/components/SegmentedControl";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { DateUtils } from "@/src/features/core/utils/dateUtils";
import { db } from "@/src/features/core/db/db";
import { generateCalendarEvents, groupEventsByDay, categorizeGroupLabel } from "../utils/calendarEngine";
import { CalendarEvent } from "../types";
import { RecurringOccurrenceService } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { EventBus } from "@/src/features/core/services/EventBus";

export function FinancialCalendar() {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<"Agenda" | "Month">("Agenda");
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [liquidBalance, setLiquidBalance] = useState(0);
  const [accounts, setAccounts] = useState<any[]>([]);

  // Fetch all raw data on mount
  useEffect(() => {
    loadData();
    
    const reload = () => loadData();
    EventBus.subscribe("transaction_added", reload);
    EventBus.subscribe("recurring_processed", reload);
    EventBus.subscribe("savings_goal_updated", reload);
    
    return () => {
      EventBus.unsubscribe("transaction_added", reload);
      EventBus.unsubscribe("recurring_processed", reload);
      EventBus.unsubscribe("savings_goal_updated", reload);
    };
  }, []);

  const loadData = async () => {
    const [transactions, recurringItems, occurrences, goals, investments, reminders, accounts] = await Promise.all([
      db.transactions.filter(t => !t.isDeleted).toArray(),
      db.recurringItems.filter(r => !r.isDeleted).toArray(),
      db.recurringOccurrences.toArray(),
      db.savingsGoals.filter(g => !g.isDeleted).toArray(),
      db.investments.toArray(),
      db.reminders.toArray(),
      db.accounts.filter(a => !a.isDeleted).toArray()
    ]);
    
    const balance = accounts.reduce((acc, a) => acc + (a.balance || 0), 0);
    setLiquidBalance(balance);
    setAccounts(accounts);

    const generated = generateCalendarEvents({
      transactions,
      recurringItems,
      occurrences,
      goals,
      investments,
      reminders
    }, 90);
    setEvents(generated);
  };

  const dayGroups = useMemo(() => {
    return groupEventsByDay(events, liquidBalance);
  }, [events, liquidBalance]);

  // Group by broad category (Today, This Week, etc)
  const categoryGroups = useMemo(() => {
    const map = new Map<string, typeof dayGroups>();
    
    dayGroups.forEach(dg => {
      const label = categorizeGroupLabel(dg.date);
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(dg);
    });

    const orderedLabels = ["Overdue", "Today", "Tomorrow", "This Week", "Next Week", "This Month", "Next Month", "Future"];
    return orderedLabels.map(label => ({
      label,
      days: map.get(label) || []
    })).filter(g => g.days.length > 0);
  }, [dayGroups]);

  const handleAction = async (event: CalendarEvent) => {
    if (event.actionType === 'mark_paid') {
      // Defer to RecurringOccurrenceService for Mark Paid
      if (event.type === 'recurring') {
        const occurrence = await db.recurringOccurrences.get(event.sourceRecordId);
        if (occurrence) {
          await RecurringOccurrenceService.markPaid(event.sourceRecordId, {
            amount: event.amount,
            accountId: accounts[0]?.id || "",
            date: new Date().toISOString(),
          });
        }
      }
      EventBus.emit("recurring_processed", event.sourceRecordId);
    } else if (event.actionType === 'open_goal') {
      navigate("/savings", { state: { openEntityId: event.sourceRecordId } });
    } else if (event.actionType === 'open_investment') {
      navigate("/investments"); // Could drill down
    }
  };

  const renderEventIcon = (type: string) => {
    switch(type) {
      case 'recurring': return <List size={18} />;
      case 'goal': return <Target size={18} />;
      case 'investment': return <TrendingUp size={18} />;
      case 'reminder': return <Bell size={18} />;
      default: return <Briefcase size={18} />;
    }
  };

  const header = (
 <header className="px-5 pb-4 pt-safe-top-32 glass-header sticky top-0 z-20 space-y-4">
      <div className="flex justify-between items-center w-full">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 rounded-full hover:bg-surface text-text-secondary transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
            Calendar
          </h1>
        </div>
      </div>
      
      <SegmentedControl
        options={[
          { id: "Agenda", label: "Agenda" },
          { id: "Month", label: "Month" }
        ]}
        value={viewMode}
        onChange={(v) => setViewMode(v as any)}
      />
    </header>
  );

  if (viewMode === "Month") {
    return (
      <AppLayout header={header} hideBottomNav className="px-5 py-6 space-y-6">
        <div className="flex flex-col items-center justify-center py-16 text-center bg-surface rounded-[32px] border border-border">
          <div className="w-16 h-16 bg-background rounded-full flex items-center justify-center mb-4 text-text-secondary border border-border">
            <CalendarIcon size={28} strokeWidth={1.5} />
          </div>
          <h3 className="text-[17px] font-bold text-text-primary mb-1">Month View Upcoming</h3>
          <p className="text-[14px] text-text-secondary max-w-[200px] leading-relaxed mb-6">
            Switch back to Agenda for the detailed chronological timeline.
          </p>
          <button onClick={() => setViewMode("Agenda")} className="text-primary font-bold">
            View Agenda
          </button>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout header={header} hideBottomNav className="px-5 py-2 space-y-6 no-scrollbar">
      {categoryGroups.length === 0 ? (
        <div className="text-center text-text-secondary mt-10">No upcoming events.</div>
      ) : (
        categoryGroups.map(group => (
          <div key={group.label} className="space-y-4">
            <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-wider sticky top-[120px] bg-background/90 backdrop-blur-md py-2 z-10">
              {group.label}
            </h2>
            
            {group.days.map((day, idx) => {
              const dateObj = new Date(day.date);
              const isToday = DateUtils.isToday(day.date);
              return (
                <div key={day.date} className="relative pl-4 space-y-3">
                  {/* Timeline Line */}
                  <div className="absolute left-[3px] top-2 bottom-0 w-px bg-border/50 -z-10"></div>
                  
                  {/* Date Header */}
                  <div className="flex items-center space-x-3 -ml-4">
                    <div className={`w-[11px] h-[11px] rounded-full ring-4 ring-background ${isToday ? 'bg-primary' : 'bg-border'}`}></div>
                    <span className={`text-[13px] font-semibold ${isToday ? 'text-primary' : 'text-text-primary'}`}>
                      {isToday ? "Today" : dateObj.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </span>
                  </div>

                  {/* Events for this day */}
                  <div className="space-y-3 ml-1">
                    {day.events.map((evt) => (
                      <div key={evt.id} className="bg-surface rounded-2xl border border-border p-4 shadow-sm flex flex-col space-y-3 relative overflow-hidden group">
                        
                        {/* Priority Indicator */}
                        {evt.priority === 'critical' && <div className="absolute top-0 left-0 w-1 h-full bg-danger"></div>}
                        
                        <div className="flex justify-between items-start">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-xl bg-background border border-border flex items-center justify-center text-text-secondary">
                              {renderEventIcon(evt.type)}
                            </div>
                            <div>
                              <h3 className="text-[16px] font-bold text-text-primary leading-tight">{evt.title}</h3>
                              <p className="text-[12px] text-text-secondary mt-0.5">{evt.subtitle}</p>
                            </div>
                          </div>
                          
                          {evt.amount !== undefined && (
                            <div className={`text-[15px] font-bold ${evt.amount > 0 ? 'text-success' : 'text-text-primary'}`}>
                              {evt.amount > 0 ? '+' : ''}{formatCurrency(Math.abs(evt.amount))}
                            </div>
                          )}
                        </div>

                        {/* Quick Actions */}
                        {evt.actionType !== 'none' && (
                          <div className="pt-3 mt-1 border-t border-border/50 flex justify-end">
                            {evt.actionType === 'mark_paid' && (
                              <button 
                                onClick={() => handleAction(evt)}
                                className="flex items-center space-x-1.5 px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-[13px] font-bold active:scale-95 transition-transform"
                              >
                                <CheckCircle2 size={16} />
                                <span>Mark Paid</span>
                              </button>
                            )}
                            {evt.actionType !== 'mark_paid' && (
                              <button 
                                onClick={() => handleAction(evt)}
                                className="flex items-center space-x-1 text-text-secondary hover:text-text-primary text-[13px] font-semibold transition-colors"
                              >
                                <span>View</span>
                                <ArrowRight size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Cash Flow Line / End of Day Balance */}
                  {(day.balanceBefore !== undefined && day.balanceAfter !== undefined && day.events.some(e => e.amount)) && (
                    <div className="ml-1 mt-3 flex items-center space-x-3 text-[12px] font-medium text-text-secondary bg-surface border border-border rounded-xl px-3 py-2">
                      <span className="flex-1">Balance drops to</span>
                      <span className="font-bold text-text-primary">{formatCurrency(day.balanceAfter)}</span>
                    </div>
                  )}

                  {day.lowBalanceWarning && (
                    <div className="ml-1 mt-2 text-[12px] font-medium text-danger bg-danger/10 px-3 py-2 rounded-xl">
                      Warning: Projected balance may be insufficient for upcoming obligations.
                    </div>
                  )}
                  
                  {/* Space between days */}
                  {idx < group.days.length - 1 && <div className="h-4"></div>}
                </div>
              );
            })}
          </div>
        ))
      )}
    </AppLayout>
  );
}
