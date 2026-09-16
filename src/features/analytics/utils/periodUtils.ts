export type AnalyticsPeriod =
  | "This Month"
  | "Last Month"
  | "3 Months"
  | "6 Months"
  | "This Year"
  | "Custom";

export interface DateRange {
  start: Date;
  end: Date;
}

export function getDateRangeForPeriod(
  period: AnalyticsPeriod,
  customRange?: DateRange
): DateRange {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  switch (period) {
    case "This Month": {
      const start = new Date(currentYear, currentMonth, 1);
      const end = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case "Last Month": {
      const start = new Date(currentYear, currentMonth - 1, 1);
      const end = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case "3 Months": {
      const start = new Date(currentYear, currentMonth - 2, 1);
      const end = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case "6 Months": {
      const start = new Date(currentYear, currentMonth - 5, 1);
      const end = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case "This Year": {
      const start = new Date(currentYear, 0, 1);
      const end = new Date(currentYear, 11, 31, 23, 59, 59, 999);
      return { start, end };
    }
    case "Custom": {
      if (customRange) {
        return customRange;
      }
      return { start: new Date(), end: new Date() };
    }
    default:
      return { start: new Date(), end: new Date() };
  }
}

export function getPreviousPeriodRange(
  period: AnalyticsPeriod,
  currentRange: DateRange
): DateRange {
  const durationMs = currentRange.end.getTime() - currentRange.start.getTime();

  switch (period) {
    case "This Month": {
      // Previous month
      const start = new Date(currentRange.start);
      start.setMonth(start.getMonth() - 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case "Last Month": {
      // 2 months ago
      const start = new Date(currentRange.start);
      start.setMonth(start.getMonth() - 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end };
    }
    case "3 Months": {
      // Previous 3 months
      const start = new Date(currentRange.start);
      start.setMonth(start.getMonth() - 3);
      const end = new Date(currentRange.start.getTime() - 1); // 1 ms before current start
      return { start, end };
    }
    case "6 Months": {
      // Previous 6 months
      const start = new Date(currentRange.start);
      start.setMonth(start.getMonth() - 6);
      const end = new Date(currentRange.start.getTime() - 1);
      return { start, end };
    }
    case "This Year": {
      // Previous Year
      const start = new Date(currentRange.start);
      start.setFullYear(start.getFullYear() - 1);
      const end = new Date(start.getFullYear(), 11, 31, 23, 59, 59, 999);
      return { start, end };
    }
    case "Custom": {
      // Same duration offset backward
      const end = new Date(currentRange.start.getTime() - 1);
      const start = new Date(end.getTime() - durationMs);
      return { start, end };
    }
    default:
      return currentRange;
  }
}

export function getEquivalentPreviousPeriodRange(
  period: AnalyticsPeriod,
  currentRange: DateRange
): DateRange {
  const prevRange = getPreviousPeriodRange(period, currentRange);
  const now = new Date();
  
  if (now.getTime() >= currentRange.start.getTime() && now.getTime() <= currentRange.end.getTime()) {
    // Current period is ongoing, trim the previous period to match elapsed days
    const elapsedDays = Math.max(1, Math.ceil((now.getTime() - currentRange.start.getTime()) / (1000 * 60 * 60 * 24)));
    
    const newEnd = new Date(prevRange.start.getTime() + (elapsedDays - 1) * (1000 * 60 * 60 * 24));
    newEnd.setHours(23, 59, 59, 999);
    
    if (newEnd.getTime() < prevRange.end.getTime()) {
      return {
        start: prevRange.start,
        end: newEnd
      };
    }
  }
  
  return prevRange;
}

export function get3MonthAverageRange(currentRange: DateRange): DateRange {
  // Go back 3 months from the START of the current range
  const start = new Date(currentRange.start);
  start.setMonth(start.getMonth() - 3);
  const end = new Date(currentRange.start.getTime() - 1);
  return { start, end };
}

export function get6MonthAverageRange(currentRange: DateRange): DateRange {
  const start = new Date(currentRange.start);
  start.setMonth(start.getMonth() - 6);
  const end = new Date(currentRange.start.getTime() - 1);
  return { start, end };
}

export function isSamePeriodLastYearRange(currentRange: DateRange): DateRange {
  const start = new Date(currentRange.start);
  start.setFullYear(start.getFullYear() - 1);
  const end = new Date(currentRange.end);
  end.setFullYear(end.getFullYear() - 1);
  return { start, end };
}

export function calculatePercentageChange(current: number, previous: number): { value: number; formatted: string } | null {
  if (previous === 0) {
    return null;
  }
  const change = ((current - previous) / Math.abs(previous)) * 100;
  return { value: change, formatted: `${change > 0 ? "+" : ""}${change.toFixed(1)}%` };
}

export function parseLocalYYYYMMDD(dateStr: string): number {
  if (dateStr.includes("T")) {
    return new Date(dateStr).getTime();
  }
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const [y, m, d] = parts;
    return new Date(Number(y), Number(m) - 1, Number(d)).getTime();
  }
  return new Date(dateStr).getTime();
}

export function isWithinRange(dateStr: string, range: DateRange): boolean {
  if (!dateStr) return false;
  const time = parseLocalYYYYMMDD(dateStr);
  return time >= range.start.getTime() && time <= range.end.getTime();
}
