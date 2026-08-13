import { Transaction, Category } from "@/src/features/core/types/types";
import { DateRange, isWithinRange, getPreviousPeriodRange, getEquivalentPreviousPeriodRange, calculatePercentageChange, AnalyticsPeriod } from "./periodUtils";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";

export interface CategorySpend {
  categoryId: string;
  name: string;
  amount: number;
  previousAmount: number;
  percentage: number;
  color: string;
  icon: string;
}

export interface MerchantSpend {
  name: string;
  amount: number;
}

export interface TrendDataPoint {
  label: string;
  amount: number;
  date: Date;
}

export interface SpendingAnalyticsResult {
  totalSpending: number;
  previousPeriodSpending: number;
  percentageChange: { value: number; formatted: string } | null;
  categories: CategorySpend[];
  merchants: MerchantSpend[];
  averageDailySpend: number;
  highestSpendingDay: { amount: number; dateStr: string } | null;
  lowestSpendingDay: { amount: number; dateStr: string } | null;
  weekdaySpending: number;
  weekendSpending: number;
  largestExpenses: Transaction[];
  fixedExpenses: number;
  variableExpenses: number;
  projectedMonthEndSpend: number | null;
  trendData: TrendDataPoint[];
}

export function calculateSpendingAnalytics(
  transactions: Transaction[],
  categories: Category[],
  currentRange: DateRange,
  periodType: AnalyticsPeriod
): SpendingAnalyticsResult {
  
  // 1. Filter out deleted, keep only recognized expenses
  const validTransactions = transactions.filter(
    (t) => !t.isDeleted && FinancialEngine.getRecognizedExpense(t) !== 0
  );

  // 2. Separate into current period and previous period
  const previousRange = getEquivalentPreviousPeriodRange(periodType, currentRange);

  const currentPeriodTx = validTransactions.filter((t) =>
    isWithinRange(t.date, currentRange)
  );
  
  const previousPeriodTx = validTransactions.filter((t) =>
    isWithinRange(t.date, previousRange)
  );

  const totalSpending = currentPeriodTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
  const previousPeriodSpending = previousPeriodTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
  
  const percentageChange = calculatePercentageChange(totalSpending, previousPeriodSpending);

  // 3. Category Analysis
  const categoryMap = new Map<string, number>();
  currentPeriodTx.forEach((t) => {
    if (t.category) {
      const amount = FinancialEngine.getRecognizedExpense(t);
      categoryMap.set(t.category, (categoryMap.get(t.category) || 0) + amount);
    }
  });

  const previousCategoryMap = new Map<string, number>();
  previousPeriodTx.forEach((t) => {
    if (t.category) {
      const amount = FinancialEngine.getRecognizedExpense(t);
      previousCategoryMap.set(t.category, (previousCategoryMap.get(t.category) || 0) + amount);
    }
  });

  const categoriesResult: CategorySpend[] = Array.from(categoryMap.entries())
    .map(([categoryId, amount]) => {
      const cat = categories.find((c) => c.id === categoryId);
      const previousAmount = previousCategoryMap.get(categoryId) || 0;
      return {
        categoryId,
        name: cat ? cat.name : "Uncategorized",
        amount,
        previousAmount,
        percentage: totalSpending > 0 ? (amount / totalSpending) * 100 : 0,
        color: cat ? cat.color : "#9CA3AF",
        icon: cat ? cat.icon : "HelpCircle"
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // 4. Merchant Analysis (using note field's first word or specific structure)
  // Assuming note acts as merchant name for simplicity, ignoring empty
  const merchantMap = new Map<string, number>();
  currentPeriodTx.forEach((t) => {
    if (t.note) {
      // Very basic extraction, in a real app might be a dedicated field
      const merchant = t.note.split(" ")[0].trim(); 
      if (merchant) {
        const amount = FinancialEngine.getRecognizedExpense(t);
        merchantMap.set(merchant, (merchantMap.get(merchant) || 0) + amount);
      }
    }
  });

  const merchantsResult: MerchantSpend[] = Array.from(merchantMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);

  // 5. Daily Analysis & Weekday vs Weekend
  const dailyMap = new Map<string, number>();
  let weekdaySpending = 0;
  let weekendSpending = 0;

  currentPeriodTx.forEach((t) => {
    const tDateStr = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
    const d = new Date(tDateStr);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const amount = FinancialEngine.getRecognizedExpense(t);
    dailyMap.set(dateKey, (dailyMap.get(dateKey) || 0) + amount);

    const dayOfWeek = d.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendSpending += amount;
    } else {
      weekdaySpending += amount;
    }
  });

  const durationDays = Math.max(1, Math.ceil((currentRange.end.getTime() - currentRange.start.getTime()) / (1000 * 60 * 60 * 24)));
  const averageDailySpend = totalSpending / durationDays;

  let highestSpendingDay: { amount: number; dateStr: string } | null = null;
  let lowestSpendingDay: { amount: number; dateStr: string } | null = null;

  Array.from(dailyMap.entries()).forEach(([dateStr, amount]) => {
    if (!highestSpendingDay || amount > highestSpendingDay.amount) {
      highestSpendingDay = { amount, dateStr };
    }
    if (!lowestSpendingDay || amount < lowestSpendingDay.amount) {
      lowestSpendingDay = { amount, dateStr };
    }
  });

  // 6. Largest Expenses (Excluding refunds for this view)
  const largestExpenses = currentPeriodTx
    .filter(t => t.type !== 'refund')
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  // 7. Fixed vs Variable
  let fixedExpenses = 0;
  let variableExpenses = 0;

  currentPeriodTx.forEach((t) => {
    const amount = FinancialEngine.getRecognizedExpense(t);
    // Basic heuristic: if it has a recurringItemId, it's fixed. Otherwise variable.
    // Real implementation might check categories like Rent, Utilities, etc.
    if (t.recurringItemId) {
      fixedExpenses += amount;
    } else {
      variableExpenses += amount;
    }
  });

  // 8. Projected Month-End (Only if period is "This Month")
  let projectedMonthEndSpend: number | null = null;
  if (periodType === "This Month") {
    const now = new Date();
    const daysPassed = now.getDate();
    const totalDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    
    if (daysPassed > 0) {
      const runRate = totalSpending / daysPassed;
      projectedMonthEndSpend = runRate * totalDays;
    }
  }

  // 9. Trend Data (Aggregate based on duration)
  const trendData: TrendDataPoint[] = [];
  
  if (durationDays <= 31) {
    // Daily trend
    const current = new Date(currentRange.start);
    while (current <= currentRange.end) {
      const dateKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
      const amount = dailyMap.get(dateKey) || 0;
      trendData.push({
        label: String(current.getDate()), // e.g. "12"
        amount,
        date: new Date(current)
      });
      current.setDate(current.getDate() + 1);
    }
  } else if (durationDays <= 92) {
    // Weekly trend (group by ISO week or roughly 7 days)
    let currentWeekStart = new Date(currentRange.start);
    while (currentWeekStart <= currentRange.end) {
      const weekEnd = new Date(currentWeekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      if (weekEnd > currentRange.end) weekEnd.setTime(currentRange.end.getTime());

      let weekAmount = 0;
      currentPeriodTx.forEach(t => {
        const tDateStr = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
        const d = new Date(tDateStr).getTime();
        if (d >= currentWeekStart.getTime() && d <= weekEnd.getTime()) {
          weekAmount += FinancialEngine.getRecognizedExpense(t);
        }
      });

      trendData.push({
        label: `${currentWeekStart.getDate()}/${currentWeekStart.getMonth()+1}`,
        amount: weekAmount,
        date: new Date(currentWeekStart)
      });

      currentWeekStart.setDate(currentWeekStart.getDate() + 7);
    }
  } else {
    // Monthly trend
    let currentMonth = new Date(currentRange.start.getFullYear(), currentRange.start.getMonth(), 1);
    while (currentMonth <= currentRange.end) {
      const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0, 23, 59, 59, 999);
      
      let monthAmount = 0;
      currentPeriodTx.forEach(t => {
        const tDateStr = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
        const d = new Date(tDateStr).getTime();
        if (d >= currentMonth.getTime() && d <= monthEnd.getTime()) {
          monthAmount += FinancialEngine.getRecognizedExpense(t);
        }
      });

      trendData.push({
        label: currentMonth.toLocaleString('default', { month: 'short' }), // "Jan"
        amount: monthAmount,
        date: new Date(currentMonth)
      });

      currentMonth.setMonth(currentMonth.getMonth() + 1);
    }
  }

  return {
    totalSpending,
    previousPeriodSpending,
    percentageChange,
    categories: categoriesResult,
    merchants: merchantsResult,
    averageDailySpend,
    highestSpendingDay,
    lowestSpendingDay,
    weekdaySpending,
    weekendSpending,
    largestExpenses,
    fixedExpenses,
    variableExpenses,
    projectedMonthEndSpend,
    trendData
  };
}
