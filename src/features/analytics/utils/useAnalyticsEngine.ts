import { useState, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";
import { AnalyticsPeriod, DateRange, getDateRangeForPeriod } from "./periodUtils";
import { calculateSpendingAnalytics } from "./spendingAnalytics";
import { calculateCashFlowAnalytics } from "./cashFlowAnalytics";
import { calculateWealthAnalytics } from "./wealthAnalytics";
import { calculateBudgetAnalytics } from "./budgetAnalytics";
import { generateInsights } from "./insightRules";
import { calculateForecastAnalytics } from "./forecastEngine";

export function useAnalyticsEngine(period: AnalyticsPeriod) {
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];
  const accounts = useLiveQuery(() => db.accounts.toArray()) || [];
  const budgets = useLiveQuery(() => db.budgets.toArray()) || [];
  const categories = useLiveQuery(() => db.categories.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  const loans = useLiveQuery(() => db.loans.toArray()) || [];
  const recurringItems = useLiveQuery(() => db.recurringItems.toArray()) || [];
  const occurrences = useLiveQuery(() => db.recurringOccurrences.toArray()) || [];
  const investments = useLiveQuery(() => db.investments.toArray()) || [];

  return useMemo(() => {
    // Basic caching/memoization guard. In a real heavy app, you might want deeper memoization per domain.
    const currentRange = getDateRangeForPeriod(period);

    const spending = calculateSpendingAnalytics(transactions, categories, currentRange, period);
    const cashFlow = calculateCashFlowAnalytics(transactions, accounts, recurringItems, occurrences, loans, people, currentRange, period);
    const wealth = calculateWealthAnalytics(accounts, investments, loans, transactions, people);
    const budget = calculateBudgetAnalytics(budgets, transactions, categories);
    const forecast = calculateForecastAnalytics(transactions, recurringItems, occurrences, accounts, people, budgets, loans);
    const insights = generateInsights(period, spending, cashFlow, wealth, budget, forecast);

    return {
      period,
      currentRange,
      spending,
      cashFlow,
      wealth,
      budget,
      forecast,
      insights,
      transactions
    };
  }, [period, transactions, accounts, budgets, categories, people, loans, recurringItems, occurrences, investments]);
}
