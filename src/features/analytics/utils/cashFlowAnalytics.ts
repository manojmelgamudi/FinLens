import { Transaction, Account, RecurringItem, RecurringOccurrence, Loan, Person } from "@/src/features/core/types/types";
import { DateRange, isWithinRange, getPreviousPeriodRange, getEquivalentPreviousPeriodRange, calculatePercentageChange, AnalyticsPeriod } from "./periodUtils";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";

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
  // Snapshot
  income: number;
  expenses: number;
  saved: number;
  netCashFlow: number;
  savingsRate: number | null;
  previousNetCashFlow: number;
  netCashFlowChange: { value: number; formatted: string } | null;
  
  // Trend
  trendData: CashFlowTrendPoint[];

  // Income Analytics
  incomeSources: { name: string; amount: number }[];
  averageMonthlyIncome: number | null; // calculated if enough history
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
  
  // Runway
  cashRunwayMonths: number | null;
}

function calculateForecast(
  days: number,
  occurrences: RecurringOccurrence[],
  recurringItems: RecurringItem[],
  people: Person[] | undefined
): UpcomingForecast {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const targetDate = new Date(today);
  targetDate.setDate(today.getDate() + days);
  targetDate.setHours(23, 59, 59, 999);

  let incoming = 0;
  let payments = 0;
  const events: UpcomingPayment[] = [];

  // 1. Recurring items
  occurrences.filter(o => !o.isDeleted && (o.status === 'upcoming' || o.status === 'due' || o.status === 'overdue')).forEach(o => {
    const oDateStr = o.occurrenceDate.includes("T") ? o.occurrenceDate : `${o.occurrenceDate}T00:00:00`;
    const d = new Date(oDateStr);
    if (d <= targetDate) {
      const parent = recurringItems.find(r => r.id === o.recurringId);
      if (parent) {
        if (parent.type === 'recurring_income') {
          incoming += o.amount;
          events.push({ name: parent.name, amount: o.amount, dateStr: o.occurrenceDate, type: "recurring", id: o.id });
        } else {
          payments += o.amount;
          events.push({ name: parent.name, amount: -o.amount, dateStr: o.occurrenceDate, type: "recurring", id: o.id });
        }
      }
    }
  });

  // 2. People receivables / payables
  // In FinLens, people balances are derived from transactions/loans, not directly on Person object.
  // We'll skip people forecasts here to avoid type errors unless we pass down a calculated ledger.

  events.sort((a, b) => {
    const aDateStr = a.dateStr.includes("T") ? a.dateStr : `${a.dateStr}T00:00:00`;
    const bDateStr = b.dateStr.includes("T") ? b.dateStr : `${b.dateStr}T00:00:00`;
    return new Date(aDateStr).getTime() - new Date(bDateStr).getTime();
  });

  return {
    incoming,
    payments,
    net: incoming - payments,
    events
  };
}

export function calculateCashFlowAnalytics(
  transactions: Transaction[],
  accounts: Account[],
  recurringItems: RecurringItem[],
  occurrences: RecurringOccurrence[],
  loans: Loan[],
  people: Person[] | undefined,
  currentRange: DateRange,
  periodType: AnalyticsPeriod
): CashFlowAnalyticsResult {
  
  const validTx = transactions.filter((t) => !t.isDeleted);
  
  // 1. Calculate Income & Expenses (Avoid double counting transfers if properly categorized)
  const currentTx = validTx.filter(t => isWithinRange(t.date, currentRange));
  const prevRange = getEquivalentPreviousPeriodRange(periodType, currentRange);
  const prevTx = validTx.filter(t => isWithinRange(t.date, prevRange));

  const income = currentTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedIncome(t), 0);
  const expenses = currentTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
  const netCashFlow = income - expenses;
  const saved = Math.max(0, netCashFlow);
  const savingsRate = income > 0 ? (netCashFlow / income) * 100 : 0;

  // 3. Previous Period Metrics
  const previousIncome = prevTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedIncome(t), 0);
  const prevExpenses = prevTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
  
  const previousNetCashFlow = previousIncome - prevExpenses;
  const netCashFlowChange = calculatePercentageChange(netCashFlow, previousNetCashFlow);
  const incomeChange = calculatePercentageChange(income, previousIncome);

  // 2. Trend Data
  const trendData: CashFlowTrendPoint[] = [];
  const durationDays = Math.max(1, Math.ceil((currentRange.end.getTime() - currentRange.start.getTime()) / (1000 * 60 * 60 * 24)));

  if (durationDays <= 31) {
    // Daily trend
    const dailyIncomeMap = new Map<string, number>();
    const dailyExpenseMap = new Map<string, number>();
    currentTx.forEach(t => {
      const tDateStr = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
      const d = new Date(tDateStr);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (FinancialEngine.getRecognizedIncome(t) > 0) {
        dailyIncomeMap.set(dateKey, (dailyIncomeMap.get(dateKey) || 0) + FinancialEngine.getRecognizedIncome(t));
      } else if (FinancialEngine.getRecognizedExpense(t) > 0) {
        const amt = FinancialEngine.getRecognizedExpense(t);
        dailyExpenseMap.set(dateKey, (dailyExpenseMap.get(dateKey) || 0) + amt);
      }
    });

    const current = new Date(currentRange.start);
    while (current <= currentRange.end) {
      const dateKey = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
      const inc = dailyIncomeMap.get(dateKey) || 0;
      const out = dailyExpenseMap.get(dateKey) || 0;
      trendData.push({
        label: String(current.getDate()),
        income: inc,
        outflow: out,
        net: inc - out,
        date: new Date(current)
      });
      current.setDate(current.getDate() + 1);
    }
  } else if (durationDays <= 92) {
    // Weekly trend
    let currentWeekStart = new Date(currentRange.start);
    while (currentWeekStart <= currentRange.end) {
      const weekEnd = new Date(currentWeekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      if (weekEnd > currentRange.end) weekEnd.setTime(currentRange.end.getTime());

      let weekInc = 0;
      let weekOut = 0;
      currentTx.forEach(t => {
        const tDateStr = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
        const d = new Date(tDateStr).getTime();
        if (d >= currentWeekStart.getTime() && d <= weekEnd.getTime()) {
          weekInc += FinancialEngine.getRecognizedIncome(t);
          weekOut += FinancialEngine.getRecognizedExpense(t);
        }
      });

      trendData.push({
        label: `${currentWeekStart.getDate()}/${currentWeekStart.getMonth()+1}`,
        income: weekInc,
        outflow: weekOut,
        net: weekInc - weekOut,
        date: new Date(currentWeekStart)
      });
      currentWeekStart.setDate(currentWeekStart.getDate() + 7);
    }
  } else {
    // Monthly trend
    let currentMonth = new Date(currentRange.start.getFullYear(), currentRange.start.getMonth(), 1);
    while (currentMonth <= currentRange.end) {
      const monthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0, 23, 59, 59, 999);
      
      let monthInc = 0;
      let monthOut = 0;
      currentTx.forEach(t => {
        const tDateStr = t.date.includes("T") ? t.date : `${t.date}T00:00:00`;
        const d = new Date(tDateStr).getTime();
        if (d >= currentMonth.getTime() && d <= monthEnd.getTime()) {
          monthInc += FinancialEngine.getRecognizedIncome(t);
          monthOut += FinancialEngine.getRecognizedExpense(t);
        }
      });

      trendData.push({
        label: currentMonth.toLocaleString('default', { month: 'short' }),
        income: monthInc,
        outflow: monthOut,
        net: monthInc - monthOut,
        date: new Date(currentMonth)
      });
      currentMonth.setMonth(currentMonth.getMonth() + 1);
    }
  }

  // 3. Income Analytics
  const incomeMap = new Map<string, number>();
  const incomeTx = currentTx.filter(t => FinancialEngine.getRecognizedIncome(t) > 0);
  incomeTx.forEach(t => {
    const source = t.category || "Other";
    incomeMap.set(source, (incomeMap.get(source) || 0) + FinancialEngine.getRecognizedIncome(t));
  });
  const incomeSources = Array.from(incomeMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);
    
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const income6Months = validTx
    .filter(t => FinancialEngine.getRecognizedIncome(t) > 0 && new Date(t.date.includes("T") ? t.date : `${t.date}T00:00:00`) >= sixMonthsAgo)
    .reduce((sum, t) => sum + FinancialEngine.getRecognizedIncome(t), 0);
  const averageMonthlyIncome = income6Months / 6;

  // 4. Commitments
  const activeRecurring = recurringItems.filter(r => !r.isDeleted && r.status === 'active' && r.type !== 'recurring_income');
  let monthlyRecurringCommitments = 0;
  let monthlySubscriptionCost = 0;
  let activeSubscriptionsCount = 0;

  activeRecurring.forEach(r => {
    let monthlyAmount = r.amount;
    if (r.frequency === 'yearly') monthlyAmount = r.amount / 12;
    if (r.frequency === 'weekly') monthlyAmount = r.amount * 4.33;
    if (r.frequency === 'daily') monthlyAmount = r.amount * 30;
    
    monthlyRecurringCommitments += monthlyAmount;
    
    if (r.type === 'subscription') {
      monthlySubscriptionCost += monthlyAmount;
      activeSubscriptionsCount++;
    }
  });

  const committedIncomeRatio = averageMonthlyIncome > 0 ? (monthlyRecurringCommitments / averageMonthlyIncome) * 100 : null;

  // 5. Future Forecast
  const upcoming7Days = calculateForecast(7, occurrences, recurringItems, people);
  const upcoming30Days = calculateForecast(30, occurrences, recurringItems, people);
  const upcoming90Days = calculateForecast(90, occurrences, recurringItems, people);

  // 6. Cash Runway
  const liquidAccounts = accounts.filter(a => !a.isDeleted && ['cash', 'bank', 'wallet', 'upi'].includes(a.type));
  const liquidCash = liquidAccounts.reduce((sum, a) => sum + a.balance, 0);
  
  const expenses6Months = validTx
    .filter(t => FinancialEngine.getRecognizedExpense(t) > 0 && new Date(t.date.includes("T") ? t.date : `${t.date}T00:00:00`) >= sixMonthsAgo)
    .reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
  const avgMonthlyExpenses = expenses6Months / 6;

  const cashRunwayMonths = avgMonthlyExpenses > 0 ? liquidCash / avgMonthlyExpenses : null;

  return {
    income,
    expenses,
    saved,
    netCashFlow,
    savingsRate,
    previousNetCashFlow,
    netCashFlowChange,
    trendData,
    incomeSources,
    averageMonthlyIncome,
    previousIncome,
    incomeChange,
    monthlyRecurringCommitments,
    committedIncomeRatio,
    monthlySubscriptionCost,
    activeSubscriptionsCount,
    upcoming7Days,
    upcoming30Days,
    upcoming90Days,
    cashRunwayMonths
  };
}
