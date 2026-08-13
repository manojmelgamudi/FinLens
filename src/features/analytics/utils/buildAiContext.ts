import { FinancialDomain } from "./aiIntentResolver";
import { db } from "@/src/features/core/db/db";
import { generateCalendarEvents } from "@/src/features/calendar/utils/calendarEngine";
import { generateFinancialReview } from "./reviewEngine";

export async function buildAiContext(analytics: any, domains: FinancialDomain[]) {
  const context: any = {
    period: analytics.period,
    generatedAt: new Date().toISOString()
  };

  const includeSummary = domains.includes("SUMMARY");

  if (domains.includes("SPENDING") || includeSummary) {
    context.spending = {
      total: analytics.spending.totalSpending,
      previousTotal: analytics.spending.previousTotal,
      changePercent: analytics.spending.spendingChange?.value || 0,
      categories: analytics.spending.categories ? analytics.spending.categories.map((c: any) => ({
        name: c.name,
        amount: c.amount,
        percentage: c.percentage
      })) : [],
      topMerchants: analytics.spending.topMerchants ? analytics.spending.topMerchants.slice(0, 3).map((m: any) => ({
        name: m.name,
        amount: m.amount
      })) : []
    };
  }

  if (domains.includes("CASH_FLOW") || includeSummary) {
    context.cashFlow = {
      income: analytics.cashFlow.income,
      expenses: analytics.cashFlow.expenses,
      netCashFlow: analytics.cashFlow.netCashFlow,
      savingsRate: analytics.cashFlow.savingsRate,
      cashRunwayMonths: analytics.cashFlow.cashRunwayMonths
    };
  }

  if (domains.includes("WEALTH") || includeSummary) {
    context.wealth = {
      netWorth: analytics.wealth.netWorth,
      totalAssets: analytics.wealth.totalAssets,
      totalLiabilities: analytics.wealth.totalLiabilities,
      liquidityRatio: analytics.wealth.liquidityRatio
    };
  }

  if (domains.includes("INVESTMENTS")) {
    context.investments = {
      totalInvested: analytics.wealth.totalInvested,
      allocation: analytics.wealth.investmentAllocation ? analytics.wealth.investmentAllocation.map((a: any) => ({
        category: a.category,
        value: a.amount,
        percentage: a.percentage
      })) : []
    };
  }

  if (domains.includes("PEOPLE")) {
    context.people = {
      totalReceivables: analytics.wealth.people?.youAreOwed || 0,
      totalPayables: analytics.wealth.people?.youOwe || 0,
      topBorrower: analytics.wealth.people?.topBorrower || null,
      topLender: analytics.wealth.people?.topLender || null
    };
  }

  if (domains.includes("UPCOMING") || domains.includes("CASH_FLOW") || includeSummary) {
    const [transactions, recurringItems, occurrences, goals, investments, reminders] = await Promise.all([
      db.transactions.filter(t => !t.isDeleted).toArray(),
      db.recurringItems.filter(r => !r.isDeleted).toArray(),
      db.recurringOccurrences.toArray(),
      db.savingsGoals.filter(g => !g.isDeleted).toArray(),
      db.investments.toArray(),
      db.reminders.toArray(),
    ]);
    
    const events = generateCalendarEvents({
      transactions,
      recurringItems,
      occurrences,
      goals,
      investments,
      reminders
    }, 30);
    
    context.upcoming = {
      next7DaysNet: analytics.cashFlow.upcoming7Days.net,
      events: events.map(e => ({
        name: e.title,
        type: e.type,
        amount: e.amount,
        date: e.date
      }))
    };
  }

  if (domains.includes("FORECAST") || includeSummary) {
    context.forecast = {
      monthEnd: analytics.forecast?.monthEnd,
      outlook30: analytics.forecast?.outlook30 ? {
        totalIncome: analytics.forecast.outlook30.totalIncome,
        totalScheduledExpenses: analytics.forecast.outlook30.totalScheduledExpenses,
        totalProjectedVariable: analytics.forecast.outlook30.totalProjectedVariable,
        totalProjectedNet: analytics.forecast.outlook30.totalProjectedNet,
        hasShortfallRisk: analytics.forecast.outlook30.hasShortfallRisk
      } : null
    };
  }

  if (domains.includes("BUDGET")) {
    context.budget = {
      totalBudgeted: analytics.budget.totalBudgeted,
      totalSpent: analytics.budget.totalSpent,
      atRisk: analytics.budget.budgets.filter((b: any) => b.isAtRisk).map((b: any) => ({
        category: b.category,
        percentage: b.percentageUsed
      }))
    };
  }

  if (domains.includes("RECURRING")) {
    context.recurring = {
      monthlyCommitted: analytics.cashFlow.monthlyRecurringCommitments,
      subscriptionCost: analytics.cashFlow.monthlySubscriptionCost,
      activeCount: analytics.cashFlow.activeSubscriptionsCount
    };
  }

  // Include insights relevant to the domains
  context.insights = analytics.insights ? analytics.insights.filter((i: any) => {
    return i.category === "GENERAL" || domains.some(d => i.category.includes(d));
  }).map((i: any) => ({
    title: i.title,
    description: i.description,
    severity: i.severity
  })) : [];

  if (domains.includes("REVIEW")) {
    const [goals, people] = await Promise.all([
      db.savingsGoals.toArray(),
      db.people.toArray()
    ]);
    const reviewData = generateFinancialReview(analytics, goals, people);
    context.review = {
      period: reviewData.periodLabel,
      isPartial: reviewData.isPartial,
      overview: reviewData.overview,
      biggestChanges: reviewData.biggestChanges,
      keyChanges: reviewData.keyChanges
    };
  }

  return context;
}
