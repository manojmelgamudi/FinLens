import {
  Transaction,
  Category,
  RecurringOccurrence,
  RecurringItem,
} from "@/src/features/core/types/types";
import {
  DateRange,
  isWithinRange,
  getEquivalentPreviousPeriodRange,
  calculatePercentageChange,
  AnalyticsPeriod,
} from "./periodUtils";
import { FinancialEngine, round2 } from "@/src/features/core/utils/FinancialEngine";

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
  periodType: AnalyticsPeriod,
  occurrences: RecurringOccurrence[] = [],
  recurringItems: RecurringItem[] = [],
): SpendingAnalyticsResult {
  const itemMap = new Map(recurringItems.map((i) => [i.id, i]));
  const previousRange = getEquivalentPreviousPeriodRange(periodType, currentRange);

  // Build unified expense records (Expense Transactions + Paid Recurring Occurrences)
  type NormalizedExpense = {
    id: string;
    date: string;
    category: string;
    amount: number;
    label: string;
    isRecurring: boolean;
    sourceTx?: Transaction;
  };

  const validExpenses: NormalizedExpense[] = [];

  for (const t of transactions) {
    const exp = FinancialEngine.getRecognizedExpense(t);
    if (exp !== 0) {
      validExpenses.push({
        id: t.id,
        date: t.date,
        category: t.category || "Uncategorized",
        amount: exp,
        label: t.title || (t as any).merchantName || t.category || "Expense",
        isRecurring: Boolean(t.recurringItemId),
        sourceTx: t,
      });
    }
  }

  for (const occ of occurrences) {
    const parent = itemMap.get(occ.recurringId);
    const exp = FinancialEngine.getPaidOccurrenceExpense(occ, parent);
    if (exp > 0 && parent) {
      const effectiveDate = FinancialEngine.getOccurrenceEffectiveDate(occ);
      validExpenses.push({
        id: occ.id,
        date: effectiveDate,
        category: parent.category || "Bills & Utilities",
        amount: exp,
        label: parent.name,
        isRecurring: true,
        sourceTx: {
          id: occ.id,
          title: parent.name,
          amount: exp,
          type: "expense",
          category: parent.category || "Bills & Utilities",
          date: effectiveDate,
          note: occ.notes || parent.notes || parent.name,
          recurringItemId: parent.id,
          occurrenceId: occ.id,
          createdAt: occ.createdAt,
          updatedAt: occ.updatedAt,
        },
      });
    }
  }

  const currentPeriodExpenses = validExpenses.filter((e) =>
    isWithinRange(e.date, currentRange),
  );
  const previousPeriodExpenses = validExpenses.filter((e) =>
    isWithinRange(e.date, previousRange),
  );

  const totalSpending = round2(
    currentPeriodExpenses.reduce((sum, e) => sum + e.amount, 0),
  );
  const previousPeriodSpending = round2(
    previousPeriodExpenses.reduce((sum, e) => sum + e.amount, 0),
  );
  const percentageChange = calculatePercentageChange(
    totalSpending,
    previousPeriodSpending,
  );

  // Category breakdown (normalize to canonical categoryId before aggregating so name/ID/casing variants never emit duplicate keys)
  const resolveCanonicalCategory = (rawCat: string) => {
    const trimmed = (rawCat || "Uncategorized").trim() || "Uncategorized";
    const matched = categories.find(
      (c) =>
        c.id === trimmed ||
        c.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    return {
      key: matched ? matched.id : trimmed,
      matched,
      fallbackName: trimmed,
    };
  };

  const categoryMap = new Map<
    string,
    { amount: number; matched?: Category; fallbackName: string }
  >();
  currentPeriodExpenses.forEach((e) => {
    const resolved = resolveCanonicalCategory(e.category);
    const existing = categoryMap.get(resolved.key);
    if (existing) {
      existing.amount += e.amount;
    } else {
      categoryMap.set(resolved.key, {
        amount: e.amount,
        matched: resolved.matched,
        fallbackName: resolved.fallbackName,
      });
    }
  });

  const previousCategoryMap = new Map<string, number>();
  previousPeriodExpenses.forEach((e) => {
    const resolved = resolveCanonicalCategory(e.category);
    previousCategoryMap.set(
      resolved.key,
      (previousCategoryMap.get(resolved.key) || 0) + e.amount,
    );
  });

  const categoriesResult: CategorySpend[] = Array.from(categoryMap.entries())
    .map(([categoryKey, entry]) => {
      const cat = entry.matched;
      const previousAmount = previousCategoryMap.get(categoryKey) || 0;
      return {
        categoryId: cat ? cat.id : categoryKey,
        name: cat ? cat.name : entry.fallbackName || "Uncategorized",
        amount: round2(entry.amount),
        previousAmount: round2(previousAmount),
        percentage: totalSpending > 0 ? (entry.amount / totalSpending) * 100 : 0,
        color: cat ? cat.color : "#9CA3AF",
        icon: cat ? cat.icon : "HelpCircle",
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // Merchant / Title analysis
  const merchantMap = new Map<string, number>();
  currentPeriodExpenses.forEach((e) => {
    if (e.label) {
      const merchant = e.label.split(" ")[0].trim();
      if (merchant) {
        merchantMap.set(merchant, (merchantMap.get(merchant) || 0) + e.amount);
      }
    }
  });
  const merchantsResult: MerchantSpend[] = Array.from(merchantMap.entries())
    .map(([name, amount]) => ({ name, amount: round2(amount) }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 10);

  // Daily Analysis & Weekday vs Weekend
  const dailyMap = new Map<string, number>();
  let weekdaySpending = 0;
  let weekendSpending = 0;

  currentPeriodExpenses.forEach((e) => {
    const tDateStr = e.date.includes("T") ? e.date : `${e.date}T00:00:00`;
    const d = new Date(tDateStr);
    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    dailyMap.set(dateKey, (dailyMap.get(dateKey) || 0) + e.amount);

    const dayOfWeek = d.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendSpending += e.amount;
    } else {
      weekdaySpending += e.amount;
    }
  });

  const durationDays = Math.max(
    1,
    Math.ceil(
      (currentRange.end.getTime() - currentRange.start.getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  );
  const averageDailySpend = round2(totalSpending / durationDays);

  let highestSpendingDay: { amount: number; dateStr: string } | null = null;
  let lowestSpendingDay: { amount: number; dateStr: string } | null = null;

  Array.from(dailyMap.entries()).forEach(([dateStr, amount]) => {
    if (!highestSpendingDay || amount > highestSpendingDay.amount) {
      highestSpendingDay = { amount: round2(amount), dateStr };
    }
    if (!lowestSpendingDay || amount < lowestSpendingDay.amount) {
      lowestSpendingDay = { amount: round2(amount), dateStr };
    }
  });

  const largestExpenses = currentPeriodExpenses
    .filter((e) => e.amount > 0 && e.sourceTx)
    .map((e) => e.sourceTx!)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  let fixedExpenses = 0;
  let variableExpenses = 0;
  currentPeriodExpenses.forEach((e) => {
    if (e.isRecurring) fixedExpenses += e.amount;
    else variableExpenses += e.amount;
  });

  let projectedMonthEndSpend: number | null = null;
  if (periodType === "This Month") {
    const now = new Date();
    const daysPassed = now.getDate();
    const totalDays = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
    ).getDate();
    if (daysPassed > 0) {
      projectedMonthEndSpend = round2((totalSpending / daysPassed) * totalDays);
    }
  }

  // Trend Data
  const trendData: TrendDataPoint[] = [];
  if (durationDays <= 31) {
    const current = new Date(currentRange.start);
    while (current <= currentRange.end) {
      const dateKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
      trendData.push({
        label: String(current.getDate()),
        amount: round2(dailyMap.get(dateKey) || 0),
        date: new Date(current),
      });
      current.setDate(current.getDate() + 1);
    }
  } else if (durationDays <= 92) {
    let currentWeekStart = new Date(currentRange.start);
    while (currentWeekStart <= currentRange.end) {
      const weekEnd = new Date(currentWeekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      if (weekEnd > currentRange.end) weekEnd.setTime(currentRange.end.getTime());

      let weekAmount = 0;
      currentPeriodExpenses.forEach((e) => {
        if (isWithinRange(e.date, { start: currentWeekStart, end: weekEnd })) {
          weekAmount += e.amount;
        }
      });

      trendData.push({
        label: `${currentWeekStart.getDate()}/${currentWeekStart.getMonth() + 1}`,
        amount: round2(weekAmount),
        date: new Date(currentWeekStart),
      });
      currentWeekStart.setDate(currentWeekStart.getDate() + 7);
    }
  } else {
    let currentMonth = new Date(
      currentRange.start.getFullYear(),
      currentRange.start.getMonth(),
      1,
    );
    while (currentMonth <= currentRange.end) {
      const monthEnd = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() + 1,
        0,
        23,
        59,
        59,
        999,
      );

      let monthAmount = 0;
      currentPeriodExpenses.forEach((e) => {
        if (isWithinRange(e.date, { start: currentMonth, end: monthEnd })) {
          monthAmount += e.amount;
        }
      });

      trendData.push({
        label: currentMonth.toLocaleString("default", { month: "short" }),
        amount: round2(monthAmount),
        date: new Date(currentMonth),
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
    weekdaySpending: round2(weekdaySpending),
    weekendSpending: round2(weekendSpending),
    largestExpenses,
    fixedExpenses: round2(fixedExpenses),
    variableExpenses: round2(variableExpenses),
    projectedMonthEndSpend,
    trendData,
  };
}
