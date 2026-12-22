import {
  Transaction,
  RecurringItem,
  RecurringOccurrence,
  Account,
  Person,
  Budget,
  Loan,
  DebtRepayment,
} from "@/src/features/core/types/types";
import { FinancialEngine, round2 } from "@/src/features/core/utils/FinancialEngine";
import { calculateNextDueDate } from "@/src/features/recurring/services/RecurringOccurrenceService";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

export interface ForecastEvent {
  id: string;
  name: string;
  dateStr: string;
  amount: number;
  type: "scheduled" | "projected";
  sourceId?: string;
  sourceType:
    | "recurring"
    | "person_receivable"
    | "person_payable"
    | "loan_payable"
    | "variable_spend";
  isPaid?: boolean;
}

export interface HorizonForecast {
  days: number;
  totalIncome: number;
  totalScheduledExpenses: number;
  totalProjectedVariable: number;
  totalProjectedNet: number;
  events: ForecastEvent[];
  lowestBalance: number | null;
  hasShortfallRisk: boolean;
}

export interface MonthEndForecast {
  projectedSpending: number;
  projectedSavings: number;
  projectedSavingsRate: number;
}

export interface BudgetForecast {
  budgetId: string;
  name: string;
  budgetAmount: number;
  currentSpend: number;
  projectedMonthEndSpend: number;
  isProjectedToOverspend: boolean;
}

export interface ForecastAnalyticsResult {
  monthEnd: MonthEndForecast | null;
  outlook30: HorizonForecast;
  outlook60: HorizonForecast;
  outlook90: HorizonForecast;
  budgetForecasts: BudgetForecast[];
  confidence: "High" | "Medium" | "Low";
}

export function calculateForecastAnalytics(
  transactions: Transaction[],
  recurringItems: RecurringItem[],
  occurrences: RecurringOccurrence[],
  _accounts: Account[],
  _people: Person[],
  budgets: Budget[],
  _loans: Loan[],
  _debtRepayments: DebtRepayment[] = [],
): ForecastAnalyticsResult {
  const now = new Date();
  const todayIso = DateUtils.todayCalendarDate();
  const itemMap = new Map(recurringItems.map((i) => [i.id, i]));

  // Start projection from current month's Cash Flow net instead of retired account balances
  const monthStartIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const monthEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const monthEndIso = `${monthEndDate.getFullYear()}-${String(monthEndDate.getMonth() + 1).padStart(2, "0")}-${String(monthEndDate.getDate()).padStart(2, "0")}`;

  const currentMonthSummary = FinancialEngine.calculateCashFlowSummary(
    transactions,
    occurrences,
    recurringItems,
    { startDate: monthStartIso, endDate: monthEndIso },
  );

  const scheduledEvents: ForecastEvent[] = [];
  const activeItems = recurringItems.filter(
    (i) => i.status === "active" && !i.isDeleted && !i.isArchived,
  );

  // Unpaid & partial recurring occurrences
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
    .forEach((occ) => {
      const item = activeItems.find((i) => i.id === occ.recurringId);
      if (!item) return;

      const rawAmt =
        occ.status === "partial"
          ? Math.max(0, occ.remainingAmount ?? occ.amount - (occ.paidAmount || 0))
          : Math.abs(occ.amount);
      if (rawAmt <= 0) return;
      const amount = item.type === "recurring_income" ? rawAmt : -rawAmt;
      scheduledEvents.push({
        id: occ.id,
        name: item.name,
        dateStr: DateUtils.getCalendarDate(occ.occurrenceDate),
        amount,
        type: "scheduled",
        sourceId: item.id,
        sourceType: "recurring",
      });
    });

  const day90Iso = DateUtils.addCalendarDays(todayIso, 90);
  activeItems.forEach((item) => {
    const itemOccurrences = occurrences.filter(
      (o) => o.recurringId === item.id && !o.isDeleted,
    );
    let lastDate = item.nextDueDate || item.firstDueDate || todayIso;
    if (itemOccurrences.length > 0) {
      const dates = itemOccurrences
        .map((o) => DateUtils.getCalendarDate(o.occurrenceDate))
        .sort();
      lastDate = dates[dates.length - 1];
    }

    let nextExtrapolated = calculateNextDueDate(
      lastDate,
      item.frequency,
      item.customIntervalDays,
    );
    let guard = 0;
    while (
      DateUtils.getCalendarDate(nextExtrapolated) > DateUtils.getCalendarDate(lastDate) &&
      DateUtils.getCalendarDate(nextExtrapolated) <= day90Iso &&
      guard < 120
    ) {
      guard++;
      const ymd = DateUtils.getCalendarDate(nextExtrapolated);
      const rawAmt = Math.abs(item.amount);
      const amount = item.type === "recurring_income" ? rawAmt : -rawAmt;
      scheduledEvents.push({
        id: `${item.id}_extrapolated_${ymd}`,
        name: item.name,
        dateStr: ymd,
        amount,
        type: "scheduled",
        sourceId: item.id,
        sourceType: "recurring",
      });
      nextExtrapolated = calculateNextDueDate(
        nextExtrapolated,
        item.frequency,
        item.customIntervalDays,
      );
    }
  });

  // Variable daily spend pace (last 90 days of Expense transactions, excluding recurring)
  const past90Iso = DateUtils.addCalendarDays(todayIso, -90);
  const variableTx = transactions.filter(
    (t) =>
      !t.isDeleted &&
      FinancialEngine.getRecognizedExpense(t) > 0 &&
      !t.recurringItemId &&
      DateUtils.getCalendarDate(t.date) >= past90Iso,
  );
  const totalVariable90 = variableTx.reduce(
    (sum, t) => sum + FinancialEngine.getRecognizedExpense(t),
    0,
  );
  const dailyVariablePace = round2(totalVariable90 / 90);

  for (let i = 1; i <= 90; i++) {
    scheduledEvents.push({
      id: `projected_var_${i}`,
      name: "Projected Daily Variable Spend",
      dateStr: DateUtils.addCalendarDays(todayIso, i),
      amount: -dailyVariablePace,
      type: "projected",
      sourceType: "variable_spend",
    });
  }

  scheduledEvents.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

  const buildHorizon = (days: number): HorizonForecast => {
    const targetIso = DateUtils.addCalendarDays(todayIso, days);
    const events = scheduledEvents.filter(
      (e) =>
        (e.type === "scheduled" ? e.dateStr >= todayIso : e.dateStr > todayIso) &&
        e.dateStr <= targetIso,
    );

    let totalIncome = 0;
    let totalScheduledExpenses = 0;
    let totalProjectedVariable = 0;
    let runningNet = currentMonthSummary.actualNet;
    let lowestBalance: number | null = runningNet;

    events.forEach((e) => {
      if (e.amount > 0) {
        totalIncome += e.amount;
      } else if (e.type === "scheduled") {
        totalScheduledExpenses += Math.abs(e.amount);
      } else {
        totalProjectedVariable += Math.abs(e.amount);
      }
      runningNet += e.amount;
      if (runningNet < lowestBalance!) lowestBalance = round2(runningNet);
    });

    return {
      days,
      totalIncome: round2(totalIncome),
      totalScheduledExpenses: round2(totalScheduledExpenses),
      totalProjectedVariable: round2(totalProjectedVariable),
      totalProjectedNet: round2(
        totalIncome - totalScheduledExpenses - totalProjectedVariable,
      ),
      events,
      lowestBalance,
      hasShortfallRisk: lowestBalance !== null && lowestBalance < 0,
    };
  };

  const outlook30 = buildHorizon(30);
  const outlook60 = buildHorizon(60);
  const outlook90 = buildHorizon(90);

  const remainingMonthEvents = scheduledEvents.filter(
    (e) => e.dateStr > todayIso && e.dateStr <= monthEndIso,
  );
  const remainingScheduledSpend = remainingMonthEvents
    .filter((e) => e.type === "scheduled" && e.amount < 0)
    .reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const remainingProjectedVarSpend = remainingMonthEvents
    .filter((e) => e.type === "projected" && e.amount < 0)
    .reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const remainingIncome = remainingMonthEvents
    .filter((e) => e.amount > 0)
    .reduce((sum, e) => sum + e.amount, 0);

  const projectedSpending = round2(
    currentMonthSummary.actualExpense +
      remainingScheduledSpend +
      remainingProjectedVarSpend,
  );
  const projectedTotalIncome = round2(
    currentMonthSummary.actualIncome + remainingIncome,
  );
  const projectedSavings = round2(projectedTotalIncome - projectedSpending);
  const projectedSavingsRate =
    projectedTotalIncome > 0
      ? (projectedSavings / projectedTotalIncome) * 100
      : 0;

  // Budget forecasts combining Expense transactions + Paid Recurring Occurrences
  const currentMonthPaidOccurrences = occurrences.filter((occ) => {
    const parent = itemMap.get(occ.recurringId);
    if (!parent) return false;
    if (FinancialEngine.getPaidOccurrenceExpense(occ, parent) <= 0) return false;
    const eff = FinancialEngine.getOccurrenceEffectiveDate(occ);
    return eff >= monthStartIso && eff <= monthEndIso;
  });

  const activeBudgets = budgets.filter((b) => !b.isDeleted && !b.isArchived);
  const budgetForecasts: BudgetForecast[] = activeBudgets.map((b) => {
    const isAll =
      !b.category || b.category === "all" || b.category === "All Categories";

    const txSpend = transactions
      .filter((t) => {
        const exp = FinancialEngine.getRecognizedExpense(t);
        if (exp === 0) return false;
        const ymd = DateUtils.getCalendarDate(t.date);
        if (ymd < monthStartIso || ymd > monthEndIso) return false;
        return isAll || t.category === b.category || t.categoryId === b.category;
      })
      .reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);

    const occSpend = currentMonthPaidOccurrences
      .filter((occ) => {
        const parent = itemMap.get(occ.recurringId);
        return isAll || parent?.category === b.category;
      })
      .reduce(
        (sum, occ) =>
          sum +
          FinancialEngine.getPaidOccurrenceExpense(
            occ,
            itemMap.get(occ.recurringId),
          ),
        0,
      );

    const currentSpend = round2(txSpend + occSpend);

    const remainingCatScheduled = remainingMonthEvents
      .filter(
        (e) =>
          e.type === "scheduled" && e.amount < 0 && e.sourceType === "recurring",
      )
      .reduce((sum, e) => {
        const item = itemMap.get(e.sourceId || "");
        if (item && (isAll || item.category === b.category)) {
          return sum + Math.abs(e.amount);
        }
        return sum;
      }, 0);

    const dailyCatPace = isAll
      ? dailyVariablePace
      : variableTx
          .filter((t) => t.category === b.category || t.categoryId === b.category)
          .reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0) / 90;

    const daysRemaining = Math.max(0, monthEndDate.getDate() - now.getDate());
    const projectedMonthEndSpend = round2(
      currentSpend + remainingCatScheduled + dailyCatPace * daysRemaining,
    );

    return {
      budgetId: b.id,
      name: b.name,
      budgetAmount: b.amount,
      currentSpend,
      projectedMonthEndSpend,
      isProjectedToOverspend: projectedMonthEndSpend > b.amount,
    };
  });

  return {
    monthEnd: {
      projectedSpending,
      projectedSavings,
      projectedSavingsRate,
    },
    outlook30,
    outlook60,
    outlook90,
    budgetForecasts,
    confidence: "Medium",
  };
}
