import { formatCurrency } from "@/src/features/core/utils/utils";
import { SpendingAnalyticsResult } from "./spendingAnalytics";
import { CashFlowAnalyticsResult } from "./cashFlowAnalytics";
import { WealthAnalyticsResult } from "./wealthAnalytics";
import { BudgetAnalyticsResult } from "./budgetAnalytics";
import { AnalyticsPeriod } from "./periodUtils";
import { ForecastAnalyticsResult } from "./forecastEngine";

export type InsightCategory = 
  | "SPENDING" 
  | "BUDGET" 
  | "CASH_FLOW" 
  | "RECURRING" 
  | "INCOME" 
  | "PEOPLE" 
  | "WEALTH" 
  | "INVESTMENT" 
  | "DEBT" 
  | "SYSTEM";

export type InsightSeverity = "INFO" | "ATTENTION" | "IMPORTANT";
export type InsightType = "positive" | "negative" | "neutral" | "warning";

export interface Insight {
  id: string; // Also serves as fingerprint
  category: InsightCategory;
  type: InsightType;
  severity: InsightSeverity;
  title: string;
  description: string;
  priority: number; // Lower is higher priority
  action?: string; // Optional route action
  entityId?: string;
  createdAt: string;
}

function deduplicate(insights: Insight[]): Insight[] {
  const map = new Map<string, Insight>();
  insights.forEach(i => map.set(i.id, i));
  return Array.from(map.values());
}

export function generateInsights(
  period: AnalyticsPeriod,
  spending: SpendingAnalyticsResult | null,
  cashFlow: CashFlowAnalyticsResult | null,
  wealth: WealthAnalyticsResult | null,
  budget: BudgetAnalyticsResult | null,
  forecast: ForecastAnalyticsResult | null
): Insight[] {
  let insights: Insight[] = [];
  const now = new Date().toISOString();

  // 1. SPENDING & BUDGET INSIGHTS
  if (spending) {
    spending.categories.forEach(cat => {
      // Category Spike: If spent is > 40% of total spending and amount > 5000 (arbitrary threshold for "meaningful")
      if (cat.percentage > 40 && cat.amount > 5000) {
        insights.push({
          id: `SPENDING_SPIKE_${cat.name.replace(/\s+/g, '_')}_${period}`,
          category: "SPENDING",
          type: "warning",
          severity: "ATTENTION",
          title: `${cat.name} spending high`,
          description: `${cat.name} accounts for ${cat.percentage.toFixed(0)}% of your spending this period.`,
          priority: 5,
          action: "/spending",
          entityId: cat.name,
          createdAt: now
        });
      }
    });
  }

  if (budget) {
    budget.statuses.forEach(b => {
      // Only emit one insight per budget. Overspend Risk takes priority over Near Limit.
      if (b.isAtRisk) {
        insights.push({
          id: `BUDGET_OVERSPEND_RISK_${b.budget.category}_${period}`,
          category: "BUDGET",
          type: "negative",
          severity: "IMPORTANT",
          title: `${b.categoryName} overspend risk`,
          description: `At current pace, you may exceed your ${formatCurrency(b.budget.amount)} limit.`,
          priority: 4,
          action: "/budgets",
          entityId: b.budget.category,
          createdAt: now
        });
      } else if (b.usagePercentage >= 90) {
        insights.push({
          id: `BUDGET_NEAR_LIMIT_${b.budget.category}_${period}`,
          category: "BUDGET",
          type: "warning",
          severity: "ATTENTION",
          title: `${b.categoryName} near limit`,
          description: `You have used ${b.usagePercentage.toFixed(0)}% of your budget.`,
          priority: 5,
          action: "/budgets",
          entityId: b.budget.category,
          createdAt: now
        });
      }
    });
  }

  if (forecast && forecast.budgetForecasts) {
    forecast.budgetForecasts.forEach(b => {
      if (b.isProjectedToOverspend) {
        insights.push({
          id: `PROJECTED_BUDGET_OVER_${b.budgetId}_${period}`,
          category: "BUDGET",
          type: "negative",
          severity: "IMPORTANT",
          title: `${b.name} projected overspend`,
          description: `You are projected to spend ${formatCurrency(b.projectedMonthEndSpend)}, which is ${formatCurrency(b.projectedMonthEndSpend - b.budgetAmount)} over your limit.`,
          priority: 3,
          action: "/budgets",
          entityId: b.budgetId,
          createdAt: now
        });
      }
    });
  }

  // 2. CASH FLOW & INCOME INSIGHTS
  if (cashFlow) {
    if (cashFlow.upcoming7Days.net < 0 && cashFlow.upcoming7Days.events.length > 0) {
      insights.push({
        id: `UPCOMING_SHORTFALL_7DAYS`,
        category: "CASH_FLOW",
        type: "negative",
        severity: "IMPORTANT",
        title: "Upcoming Shortfall",
        description: `Scheduled payments may exceed expected income by ${formatCurrency(Math.abs(cashFlow.upcoming7Days.net))} in the next 7 days.`,
        priority: 2,
        action: "/cashflow",
        createdAt: now
      });
    }

    if (cashFlow.upcoming7Days.events.length >= 3) {
      const totalPayments = cashFlow.upcoming7Days.payments;
      if (totalPayments > 0) {
        insights.push({
          id: `PAYMENT_CLUSTER_7DAYS`,
          category: "CASH_FLOW",
          type: "neutral",
          severity: "INFO",
          title: "Payment Cluster",
          description: `${formatCurrency(totalPayments)} is scheduled across ${cashFlow.upcoming7Days.events.length} events in the next 7 days.`,
          priority: 3,
          action: "/cashflow",
          createdAt: now
        });
      }
    }

    if (cashFlow.committedIncomeRatio !== null && cashFlow.committedIncomeRatio > 50) {
      insights.push({
        id: `HIGH_RECURRING_RATIO`,
        category: "RECURRING",
        type: "warning",
        severity: "ATTENTION",
        title: "High Fixed Commitments",
        description: `${cashFlow.committedIncomeRatio.toFixed(0)}% of your expected income is tied to recurring payments.`,
        priority: 5,
        action: "/cashflow",
        createdAt: now
      });
    }

    if (cashFlow.savingsRate !== null && cashFlow.savingsRate >= 20) {
      insights.push({
        id: `STRONG_SAVINGS_RATE_${period}`,
        category: "INCOME",
        type: "positive",
        severity: "INFO",
        title: "Strong Savings",
        description: `You saved ${cashFlow.savingsRate.toFixed(1)}% of your income this period.`,
        priority: 10,
        action: "/cashflow",
        createdAt: now
      });
    }
  }

  if (forecast && forecast.outlook30) {
    if (forecast.outlook30.hasShortfallRisk) {
      insights.push({
        id: `TEMPORARY_CASH_SHORTFALL`,
        category: "CASH_FLOW",
        type: "negative",
        severity: "IMPORTANT",
        title: "Cash Shortfall Risk",
        description: `Your liquid balances are projected to drop below zero in the next 30 days due to upcoming obligations.`,
        priority: 1,
        action: "/analytics/outlook",
        createdAt: now
      });
    }
  }

  // 3. WEALTH, INVESTMENT & PEOPLE INSIGHTS
  if (wealth) {
    if (wealth.outdatedValuationsCount > 0) {
      insights.push({
        id: `STALE_VALUATIONS`,
        category: "WEALTH",
        type: "warning",
        severity: "ATTENTION",
        title: "Outdated Valuations",
        description: `${wealth.outdatedValuationsCount} investments haven't been manually updated in over 30 days.`,
        priority: 9,
        action: "/investments",
        createdAt: now
      });
    }

    if (wealth.upcomingMaturities.length > 0) {
      const nextMaturity = wealth.upcomingMaturities[0];
      insights.push({
        id: `UPCOMING_MATURITY_${nextMaturity.id}`,
        category: "INVESTMENT",
        type: "positive",
        severity: "INFO",
        title: "Upcoming Maturity",
        description: `${nextMaturity.name} for ${formatCurrency(nextMaturity.amount)} is maturing soon.`,
        priority: 8,
        action: "/investments",
        entityId: nextMaturity.id,
        createdAt: now
      });
    }

    if (wealth.people.youAreOwed > 10000) {
      insights.push({
        id: `HIGH_RECEIVABLES`,
        category: "PEOPLE",
        type: "neutral",
        severity: "INFO",
        title: "Large Receivables",
        description: `You are owed ${formatCurrency(wealth.people.youAreOwed)}. Consider reminding your borrowers.`,
        priority: 7,
        action: "/people",
        createdAt: now
      });
    }
  }

  // Deduplicate using fingerprints (IDs)
  insights = deduplicate(insights);

  // Sort by priority (lower number = higher priority)
  return insights.sort((a, b) => a.priority - b.priority);
}
