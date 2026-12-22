import { useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { AnalyticsPeriod, getDateRangeForPeriod } from "./periodUtils";
import { calculateSpendingAnalytics } from "./spendingAnalytics";
import { calculateCashFlowAnalytics } from "./cashFlowAnalytics";
import { calculateWealthAnalytics } from "./wealthAnalytics";
import { calculateBudgetAnalytics } from "./budgetAnalytics";
import { generateInsights } from "./insightRules";
import { calculateForecastAnalytics } from "./forecastEngine";

export function useAnalyticsEngine(
  period: AnalyticsPeriod,
  customRange?: { start: Date; end: Date },
) {
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];
  const budgets = useLiveQuery(() => db.budgets.toArray()) || [];
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const loans = useLiveQuery(() => db.loans.toArray()) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.toArray()) || [];
  const occurrences = useLiveQuery(() => db.recurringOccurrences.toArray()) || [];
  const investments = useLiveQuery(() => db.investments.toArray()) || [];
  const peopleAgreements = useLiveQuery(() => db.peopleAgreements.toArray()) || [];
  const peopleRepayments = useLiveQuery(() => db.peopleRepayments.toArray()) || [];
  const debtRepayments = useLiveQuery(() => db.debtRepayments.toArray()) || [];

  return useMemo(() => {
    const currentRange = getDateRangeForPeriod(period, customRange);

    const spending = calculateSpendingAnalytics(
      transactions,
      categories,
      currentRange,
      period,
      occurrences,
      recurringItems,
    );
    const cashFlow = calculateCashFlowAnalytics(
      transactions,
      [],
      recurringItems,
      occurrences,
      loans,
      people,
      currentRange,
      period,
    );
    const wealth = calculateWealthAnalytics(
      [],
      investments,
      loans,
      transactions,
      people,
      peopleAgreements,
      peopleRepayments,
      debtRepayments,
    );
    const budget = calculateBudgetAnalytics(
      budgets,
      transactions,
      categories,
      occurrences,
      recurringItems,
    );
    const forecast = calculateForecastAnalytics(
      transactions,
      recurringItems,
      occurrences,
      [],
      people,
      budgets,
      loans,
      debtRepayments,
    );
    const insights = generateInsights(
      period,
      spending,
      cashFlow,
      wealth,
      budget,
      forecast,
    );

    return {
      period,
      currentRange,
      spending,
      cashFlow,
      wealth,
      budget,
      forecast,
      insights,
      transactions,
    };
  }, [
    period,
    customRange,
    transactions,
    budgets,
    categories,
    people,
    loans,
    recurringItems,
    occurrences,
    investments,
    peopleAgreements,
    peopleRepayments,
    debtRepayments,
  ]);
}
