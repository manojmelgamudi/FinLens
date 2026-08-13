export type CalendarEventType = 
  | 'income' 
  | 'expense' 
  | 'recurring' 
  | 'person' 
  | 'investment' 
  | 'goal' 
  | 'reminder' 
  | 'forecast';

export type CalendarEventStatus = 'upcoming' | 'overdue' | 'completed';

export type CalendarEventPriority = 'critical' | 'high' | 'medium' | 'low';

export type CalendarEventAction = 'mark_paid' | 'open_person' | 'open_investment' | 'open_goal' | 'none';

export interface CalendarEvent {
  id: string; // Unique within the calendar to ensure React key uniqueness
  type: CalendarEventType;
  date: string; // ISO string
  title: string;
  subtitle: string;
  amount?: number;
  status: CalendarEventStatus;
  priority: CalendarEventPriority;
  sourceRecordId: string; // Links back to the original recurring item, goal, etc.
  actionType: CalendarEventAction;
  isCustomReminder?: boolean;
}

export interface DayGroup {
  date: string; // ISO Date YYYY-MM-DD
  events: CalendarEvent[];
  balanceBefore?: number;
  balanceAfter?: number;
  lowBalanceWarning?: boolean;
}
