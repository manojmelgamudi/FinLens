import {
  Transaction,
  Account,
  RecurringItem,
  RecurringOccurrence,
  Loan,
  Person,
} from "@/src/features/core/types/types";
import {
  DateRange,
  isWithinRange,
  getEquivalentPreviousPeriodRange,
  calculatePercentageChange,
  AnalyticsPeriod,
} from "./periodUtils";
import { FinancialEngine, round2 } from "@/src/features/core/utils/FinancialEngine";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

export interface UpcomingPayment {
  name: string;
  amount: number;
  dateStr: string;
  type: "recurring" | "loan" | "transaction" | "person";
  id: string;
}

export interface UpcomingForecast {
  incoming: number;
  payments: number;
  net: number;
  events: UpcomingPayment[];
}

export interface CashFlowTrendPoint {
  label: string;
  income: number;
  outflow: number;
  net: number;
  date: Date;
}

export interface CashFlowAnalyticsResult {
  // Actual Snapshot (Income + Expense Transactions + Paid Recurring Occurrences)
  income: number;
  expenses: number;
  saved: number;
  netCashFlow: number;
  savingsRate: number | null;
  previousNetCashFlow: number;
  netCashFlowChange: { value: number; formatted: string } | null;

  // Projected Recurring Obligations (never included in actual cash flow)
  projectedIncome: number;
  projectedExpenses: number;
  overdueExpenses: number;

  // Trend
  trendData: CashFlowTrendPoint[];

  // Income Analytics
  incomeSources: { name: string; amount: number }[];
  averageMonthlyIncome: number | null;
  previousIncome: number;
  incomeChange: { value: number; formatted: string } | null;

  // Commitments
  monthlyRecurringCommitments: number;
  committedIncomeRatio: number | null;
  monthlySubscriptionCost: number;
  activeSubscriptionsCount: number;

  // Future Forecast
  upcoming7Days: UpcomingForecast;
  upcoming30Days: UpcomingForecast;
  upcoming90Days: UpcomingForecast;

  // Runway (retired Accounts module => null)
  cashRunwayMonths: number | null;
}

function toCashFlowRange(range: DateRange) {
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return {
    startDate: fmt(range.start),
    endDate: fmt(range.end),
  };
}

function calculateForecast(
  days: number,
  occurrences: RecurringOccurrence[],
  recurringItems: RecurringItem[],
): UpcomingForecast {
  const todayIso = DateUtils.todayCalendarDate();
  const targetIso = DateUtils.addCalendarDays(todayIso, days);

  let incoming = 0;
  let payments = 0;
  const events: UpcomingPayment[] = [];
  const seenOccurrenceIds = new Set<string>();

  occurrences
    .filter(
      (o) =>
        !o.isDeleted &&
        !o.isArchived &&
        (o.status === "upcoming" ||
          o.status === "pending" ||
          o.status === "due" ||
          o.status === "overdue" ||
          o.status === "partial"),
    )
    .forEach((o) => {
      const dedupKey = o.id || o.identity || `${o.recurringId}-${o.occurrenceDate}`;
      if (seenOccurrenceIds.has(dedupKey)) return;
      seenOccurrenceIds.add(dedupKey);

      const occYmd = DateUtils.getCalendarDate(o.occurrenceDate);
      if (occYmd <= targetIso) {
        const parent = recurringItems.find(
          (r) =>
            r.id === o.recurringId &&
            !r.isDeleted &&
            !r.isArchived &&
            r.status === "active",
        );
        if (parent) {
          const amt =
            o.status === "partial"
              ? round2(Math.max(0, o.remainingAmount ?? o.amount - (o.paidAmount || 0)))
              : o.amount;
          if (amt <= 0) return;
          if (parent.type === "recurring_income") {
            incoming += amt;
            events.push({
              name: parent.name,
              amount: amt,
              dateStr: occYmd,
              type: "recurring",
              id: dedupKey,
            });
          } else {
            payments += amt;
            events.push({
              name: parent.name,
              amount: -amt,
              dateStr: occYmd,
              type: "recurring",
              id: dedupKey,
            });
          }
        }
      }
    });

  events.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

  return {
    incoming: round2(incoming),
    payments: round2(payments),
    net: round2(incoming - payments),
    events,
  };
}

export function calculateCashFlowAnalytics(
  transactions: Transaction[],
  _accounts: Account[],
  recurringItems: RecurringItem[],
  occurrences: RecurringOccurrence[],
  _loans: Loan[],
  _people: Person[] | undefined,
  currentRange: DateRange,
  periodType: AnalyticsPeriod,
): CashFlowAnalyticsResult {
  const itemMap = new Map(recurringItems.map((i) => [i.id, i]));
  const currentCfRange = toCashFlowRange(currentRange);
  const prevRange = getEquivalentPreviousPeriodRange(periodType, currentRange);
  const prevCfRange = toCashFlowRange(prevRange);

  const summary = FinancialEngine.calculateCashFlowSummary(
    transactions,
    occurrences,
    recurringItems,
    currentCfRange,
  );
  const prevSummary = FinancialEngine.calculateCashFlowSummary(
    transactions,
    occurrences,
    recurringItems,
    prevCfRange,
  );

  const income = summary.actualIncome;
  const expenses = summary.actualExpense;
  const netCashFlow = summary.actualNet;
  const saved = Math.max(0, netCashFlow);
  const savingsRate = income > 0 ? (netCashFlow / income) * 100 : null;

  const previousIncome = prevSummary.actualIncome;
  const previousNetCashFlow = prevSummary.actualNet;
  const netCashFlowChange = calculatePercentageChange(
    netCashFlow,
    previousNetCashFlow,
  );
  const incomeChange = calculatePercentageChange(income, previousIncome);

  // Build normalized cash-flow events for trend & source breakdown
  type CFEvent = { date: string; income: number; expense: number; category: string };
  const validEvents: CFEvent[] = [];

  for (const t of transactions) {
    if (t.isDeleted) continue;
    const inc = FinancialEngine.getRecognizedIncome(t);
    const exp = FinancialEngine.getRecognizedExpense(t);
    if (inc > 0 || exp !== 0) {
      validEvents.push({
        date: DateUtils.getCalendarDate(t.date),
        income: inc,
        expense: exp,
        category: t.category || "Other",
      });
    }
  }

  for (const occ of occurrences) {
    const parent = itemMap.get(occ.recurringId);
    if (!parent || occ.isDeleted || occ.isArchived) continue;
    if (occ.status !== "paid" && occ.status !== "partial") continue;
    const inc = FinancialEngine.getPaidOccurrenceIncome(occ, parent);
    const exp = FinancialEngine.getPaidOccurrenceExpense(occ, parent);
    if (inc > 0 || exp > 0) {
      validEvents.push({
        date: FinancialEngine.getOccurrenceEffectiveDate(occ),
        income: inc,
        expense: exp,
        category: parent.category || parent.name || "Recurring",
      });
    }
  }

  const currentEvents = validEvents.filter((e) =>
    FinancialEngine.isDateInRange(e.date, currentCfRange),
  );

  // Trend Data
  const trendData: CashFlowTrendPoint[] = [];
  const durationDays = Math.max(
    1,
    Math.ceil(
      (currentRange.end.getTime() - currentRange.start.getTime()) /
        (1000 * 60 * 60 * 24),
    ),
  );

  if (durationDays <= 31) {
    const dailyIncomeMap = new Map<string, number>();
    const dailyExpenseMap = new Map<string, number>();
    currentEvents.forEach((e) => {
      if (e.income > 0) {
        dailyIncomeMap.set(e.date, (dailyIncomeMap.get(e.date) || 0) + e.income);
      }
      if (e.expense !== 0) {
        dailyExpenseMap.set(e.date, (dailyExpenseMap.get(e.date) || 0) + e.expense);
      }
    });

    const current = new Date(currentRange.start);
    while (current <= currentRange.end) {
      const dateKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
      const inc = round2(dailyIncomeMap.get(dateKey) || 0);
      const out = round2(dailyExpenseMap.get(dateKey) || 0);
      trendData.push({
        label: String(current.getDate()),
        income: inc,
        outflow: out,
        net: round2(inc - out),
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

      let weekInc = 0;
      let weekOut = 0;
      currentEvents.forEach((e) => {
        if (isWithinRange(e.date, { start: currentWeekStart, end: weekEnd })) {
          weekInc += e.income;
          weekOut += e.expense;
        }
      });

      trendData.push({
        label: `${currentWeekStart.getDate()}/${currentWeekStart.getMonth() + 1}`,
        income: round2(weekInc),
        outflow: round2(weekOut),
        net: round2(weekInc - weekOut),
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

      let monthInc = 0;
      let monthOut = 0;
      currentEvents.forEach((e) => {
        if (isWithinRange(e.date, { start: currentMonth, end: monthEnd })) {
          monthInc += e.income;
          monthOut += e.expense;
        }
      });

      trendData.push({
        label: currentMonth.toLocaleString("default", { month: "short" }),
        income: round2(monthInc),
        outflow: round2(monthOut),
        net: round2(monthInc - monthOut),
        date: new Date(currentMonth),
      });
      currentMonth.setMonth(currentMonth.getMonth() + 1);
    }
  }

  // Income Sources
  const incomeMap = new Map<string, number>();
  currentEvents
    .filter((e) => e.income > 0)
    .forEach((e) => {
      incomeMap.set(e.category, (incomeMap.get(e.category) || 0) + e.income);
    });
  const incomeSources = Array.from(incomeMap.entries())
    .map(([name, amount]) => ({ name, amount: round2(amount) }))
    .sort((a, b) => b.amount - a.amount);

  const sixMonthsAgoYmd = DateUtils.addCalendarMonths(
    DateUtils.todayCalendarDate(),
    -6,
  );
  const income6Months = validEvents
    .filter((e) => e.income > 0 && e.date >= sixMonthsAgoYmd)
    .reduce((sum, e) => sum + e.income, 0);
  const averageMonthlyIncome = income6Months > 0 ? round2(income6Months / 6) : null;

  // Commitments
  const activeRecurring = recurringItems.filter(
    (r) => !r.isDeleted && r.status === "active" && r.type !== "recurring_income",
  );
  let monthlyRecurringCommitments = 0;
  let monthlySubscriptionCost = 0;
  let activeSubscriptionsCount = 0;

  activeRecurring.forEach((r) => {
    let monthlyAmount = r.amount;
    if (r.frequency === "yearly") monthlyAmount = r.amount / 12;
    if (r.frequency === "quarterly") monthlyAmount = r.amount / 3;
    if (r.frequency === "weekly") monthlyAmount = r.amount * 4.33;
    if (r.frequency === "daily") monthlyAmount = r.amount * 30;
    if (r.frequency === "custom" && r.customIntervalDays) {
      monthlyAmount = r.amount * (30 / r.customIntervalDays);
    }

    monthlyRecurringCommitments += monthlyAmount;

    if (r.type === "subscription") {
      monthlySubscriptionCost += monthlyAmount;
      activeSubscriptionsCount++;
    }
  });

  const committedIncomeRatio =
    averageMonthlyIncome && averageMonthlyIncome > 0
      ? (monthlyRecurringCommitments / averageMonthlyIncome) * 100
      : null;

  return {
    income,
    expenses,
    saved,
    netCashFlow,
    savingsRate,
    previousNetCashFlow,
    netCashFlowChange,
    projectedIncome: summary.projectedIncome,
    projectedExpenses: summary.projectedExpense,
    overdueExpenses: summary.overdueExpense,
    trendData,
    incomeSources,
    averageMonthlyIncome,
    previousIncome,
    incomeChange,
    monthlyRecurringCommitments: round2(monthlyRecurringCommitments),
    committedIncomeRatio,
    monthlySubscriptionCost: round2(monthlySubscriptionCost),
    activeSubscriptionsCount,
    upcoming7Days: calculateForecast(7, occurrences, recurringItems),
    upcoming30Days: calculateForecast(30, occurrences, recurringItems),
    upcoming90Days: calculateForecast(90, occurrences, recurringItems),
    cashRunwayMonths: null,
  };
}
