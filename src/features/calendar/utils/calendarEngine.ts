import { CalendarEvent, DayGroup, CalendarEventType, CalendarEventPriority, CalendarEventAction } from "../types";
import { RecurringItem, RecurringOccurrence, SavingsGoal, Investment, Reminder, Transaction } from "@/src/features/core/types/types";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

export interface CalendarRawData {
  recurringItems: RecurringItem[];
  occurrences: RecurringOccurrence[];
  goals: SavingsGoal[];
  investments: Investment[];
  reminders: Reminder[];
  transactions: Transaction[]; // For history matching
}

export function generateCalendarEvents(data: CalendarRawData, daysHorizon = 90): CalendarEvent[] {
  const events: CalendarEvent[] = [];
  const now = new Date();
  
  // Cutoff date for future events
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + daysHorizon);

  // 1. Recurring Occurrences
  // Match occurrences to items to get names and types
  const recurringMap = new Map(data.recurringItems.map(i => [i.id, i]));
  
  data.occurrences.forEach(occ => {
    const item = recurringMap.get(occ.recurringId);
    if (!item) return;

    const occDateStr = occ.occurrenceDate.includes("T") ? occ.occurrenceDate : `${occ.occurrenceDate}T00:00:00`;
    const occDate = new Date(occDateStr);
    if (occDate > cutoff) return;

    let priority: CalendarEventPriority = 'medium';
    if (item.name.toLowerCase().includes('rent') || item.name.toLowerCase().includes('emi')) priority = 'critical';
    if (item.name.toLowerCase().includes('insurance')) priority = 'high';
    if (item.name.toLowerCase().includes('netflix') || item.name.toLowerCase().includes('spotify')) priority = 'low';

    events.push({
      id: `occ_${occ.id}`,
      type: 'recurring',
      date: occ.occurrenceDate,
      title: item.name,
      subtitle: item.type === 'recurring_income' ? 'Expected Income' : 'Recurring Bill',
      amount: occ.amount, // positive for income, negative for expense
      status: occ.status === 'paid' || occ.status === 'skipped' ? 'completed' : 
              occDate < now ? 'overdue' : 'upcoming',
      priority,
      sourceRecordId: occ.id!,
      actionType: 'mark_paid'
    });
  });

  // 2. Savings Goals (Monthly Contributions)
  // Just generate upcoming dummy events for goals with target dates/contributions
  data.goals.forEach(goal => {
    if (goal.status !== 'active' || !goal.plannedContribution) return;
    
    // Naively project next few months on the same date as today or 1st of month.
    // Let's use the 1st of next month, and so on.
    const targetDay = goal.targetDate ? new Date(goal.targetDate.includes("T") ? goal.targetDate : `${goal.targetDate}T00:00:00`).getDate() : 28;
    let d = new Date(now.getFullYear(), now.getMonth(), targetDay);
    if (d < now) d.setMonth(d.getMonth() + 1); // push to next if already past

    while (d <= cutoff) {
      events.push({
        id: `goal_${goal.id}_${d.getTime()}`,
        type: 'goal',
        date: d.toISOString(),
        title: goal.name,
        subtitle: 'Goal Contribution',
        amount: -goal.plannedContribution, // Outflow from cash
        status: 'upcoming',
        priority: 'high',
        sourceRecordId: goal.id!,
        actionType: 'open_goal'
      });
      d.setMonth(d.getMonth() + 1);
    }
  });

  // 3. Investments (Maturities)
  data.investments.forEach(inv => {
    if (inv.status !== 'active' || !inv.typeSpecificData?.maturityDate) return;
    const maturityDateStr = inv.typeSpecificData.maturityDate.includes("T") ? inv.typeSpecificData.maturityDate : `${inv.typeSpecificData.maturityDate}T00:00:00`;
    const maturityDate = new Date(maturityDateStr);
    
    if (maturityDate > now && maturityDate <= cutoff) {
      events.push({
        id: `inv_${inv.id}`,
        type: 'investment',
        date: maturityDate.toISOString(),
        title: inv.name,
        subtitle: 'Maturity',
        amount: inv.currentValue || inv.investedAmount || 0,
        status: 'upcoming',
        priority: 'high',
        sourceRecordId: inv.id!,
        actionType: 'open_investment'
      });
    }
  });

  // 4. Reminders
  data.reminders.forEach(rem => {
    const rDateStr = rem.date.includes("T") ? rem.date : `${rem.date}T00:00:00`;
    const rDate = new Date(rDateStr);
    if (rDate <= cutoff && !rem.isCompleted) {
      events.push({
        id: `rem_${rem.id}`,
        type: 'reminder',
        date: rem.date,
        title: rem.title,
        subtitle: 'Reminder',
        status: rDate < now ? 'overdue' : 'upcoming',
        priority: 'medium',
        sourceRecordId: rem.id!,
        actionType: 'none',
        isCustomReminder: true
      });
    }
  });

  return events.sort((a, b) => {
    const aTime = a.date.endsWith("Z") ? new Date(a.date).getTime() : new Date(a.date.includes("T") ? a.date : `${a.date}T00:00:00`).getTime();
    const bTime = b.date.endsWith("Z") ? new Date(b.date).getTime() : new Date(b.date.includes("T") ? b.date : `${b.date}T00:00:00`).getTime();
    return aTime - bTime;
  });
}

export function groupEventsByDay(events: CalendarEvent[], currentLiquidBalance: number): DayGroup[] {
  const map = new Map<string, CalendarEvent[]>();
  
  events.forEach(e => {
    // Only group uncompleted events for the agenda timeline
    if (e.status === 'completed') return;
    
    const d = DateUtils.getCalendarDate(e.date);
    if (!map.has(d)) map.set(d, []);
    map.get(d)!.push(e);
  });

  const sortedDates = Array.from(map.keys()).sort();
  let runningBalance = currentLiquidBalance;
  const groups: DayGroup[] = [];

  sortedDates.forEach(d => {
    const dayEvents = map.get(d)!;
    const balanceBefore = runningBalance;
    
    // Apply event amounts
    dayEvents.forEach(e => {
      if (e.amount) {
        runningBalance += e.amount;
      }
    });

    const balanceAfter = runningBalance;

    groups.push({
      date: d,
      events: dayEvents,
      balanceBefore,
      balanceAfter,
      lowBalanceWarning: balanceAfter < 5000 // Arbitrary threshold for warning
    });
  });

  return groups;
}

export function categorizeGroupLabel(dateStr: string): string {
  const parts = dateStr.split('-');
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const now = new Date();
  
  d.setHours(0,0,0,0);
  const today = new Date();
  today.setHours(0,0,0,0);
  
  const diffDays = Math.floor((d.getTime() - today.getTime()) / (1000 * 3600 * 24));
  
  if (diffDays < 0) return 'Overdue';
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  
  // This Week
  const dayOfWeek = today.getDay();
  const endOfWeek = new Date(today);
  endOfWeek.setDate(today.getDate() + (7 - dayOfWeek));
  
  if (d <= endOfWeek) return 'This Week';
  
  // Next Week
  const endOfNextWeek = new Date(endOfWeek);
  endOfNextWeek.setDate(endOfWeek.getDate() + 7);
  if (d <= endOfNextWeek) return 'Next Week';
  
  // This Month
  if (d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()) {
    return 'This Month';
  }

  // Next Month
  const nextMonth = new Date(today);
  nextMonth.setMonth(today.getMonth() + 1);
  if (d.getMonth() === nextMonth.getMonth() && d.getFullYear() === nextMonth.getFullYear()) {
    return 'Next Month';
  }

  return 'Future';
}
