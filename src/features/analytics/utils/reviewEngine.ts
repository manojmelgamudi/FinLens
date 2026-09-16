import { AnalyticsPeriod, DateRange, getPreviousPeriodRange } from "./periodUtils";
import { SavingsGoal, Person } from "@/src/features/core/types/types";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";

export interface CategoryChange {
  name: string;
  changeAmount: number;
  changePercentage: number;
  isIncrease: boolean;
  categoryId: string;
}

export interface GoalChange {
  name: string;
  progress: number;
  target: number;
  percentage: number;
  progressThisPeriod: number;
  id: string;
}

export interface FinancialReviewReport {
  periodLabel: string;
  isPartial: boolean;
  
  overview: {
    income: number;
    incomeChange: { value: number; formatted: string } | null;
    spending: number;
    spendingChange: { value: number; formatted: string } | null;
    savings: number;
    savingsChange: { value: number; formatted: string } | null;
    savingsRate: number | null;
  };
  
  trend: {
    months: { label: string; amount: number }[];
  };
  
  spendingBreakdown: {
    categories: { name: string; amount: number; percentage: number; color: string; icon: string; categoryId: string }[];
  };
  
  biggestChanges: CategoryChange[];
  
  recurring: {
    monthlyCommitments: number;
    previousCommitments: number;
    change: number;
  };
  
  budgets: {
    totalBudgets: number;
    overBudgetItems: { categoryName: string; amount: number; budget: number }[];
  };
  
  wealth: {
    netWorth: number;
    change: number; // approximate change
  };
  
  people: {
    owed: number;
    collected: number;
  };
  
  goals: GoalChange[];
  
  keyChanges: string[];
}

export function generateFinancialReview(
  analytics: any, 
  goals: SavingsGoal[], 
  people: Person[]
): FinancialReviewReport {
  const isPartial = new Date().getTime() <= analytics.currentRange.end.getTime() && new Date().getTime() >= analytics.currentRange.start.getTime();
  
  let periodLabel = analytics.period;
  if (analytics.period === "This Month") {
    periodLabel = new Date().toLocaleString('default', { month: 'long', year: 'numeric' });
  } else if (analytics.period === "Last Month") {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    periodLabel = d.toLocaleString('default', { month: 'long', year: 'numeric' });
  } else if (analytics.period === "This Year") {
    periodLabel = new Date().getFullYear().toString();
  }

  // Calculate Biggest Changes
  const changes: CategoryChange[] = [];
  analytics.spending.categories.forEach((cat: any) => {
    const changeAmount = cat.amount - cat.previousAmount;
    if (Math.abs(changeAmount) > 500) { // arbitrary meaningful threshold
      const changePercentage = cat.previousAmount > 0 ? (changeAmount / cat.previousAmount) * 100 : 100;
      changes.push({
        name: cat.name,
        categoryId: cat.categoryId,
        changeAmount: Math.abs(changeAmount),
        changePercentage,
        isIncrease: changeAmount > 0
      });
    }
  });

  // Sort by absolute amount of change
  changes.sort((a, b) => b.changeAmount - a.changeAmount);
  const topChanges = changes.slice(0, 3);

  // Goal Progress
  const goalChanges: GoalChange[] = goals.filter(g => !g.isDeleted && g.status === 'active').map(g => {
    // Determine progress this period by looking at transactions linked to this goal.
    // In our current data model, goals don't directly link to tx. We use plannedContribution as a proxy or we can just show total progress.
    // Let's use total progress since it's hard to accurately calculate "this period" without explicit link.
    const progressThisPeriod = g.plannedContribution || 0; // rough proxy for now
    return {
      id: g.id,
      name: g.name,
      progress: g.currentAmount || 0,
      target: g.targetAmount,
      percentage: (g.currentAmount || 0) / g.targetAmount * 100,
      progressThisPeriod
    };
  });

  // Key Changes (Top 3-5 statements)
  const keyChanges: string[] = [];
  
  if (analytics.cashFlow.incomeChange) {
    if (analytics.cashFlow.incomeChange.value > 0) keyChanges.push(`Income increased by ${analytics.cashFlow.incomeChange.formatted}`);
    else keyChanges.push(`Income decreased by ${analytics.cashFlow.incomeChange.formatted}`);
  }
  
  if (analytics.spending.percentageChange) {
    if (analytics.spending.percentageChange.value > 0) keyChanges.push(`Spending increased by ${analytics.spending.percentageChange.formatted}`);
    else keyChanges.push(`Spending decreased by ${analytics.spending.percentageChange.formatted}`);
  }
  
  topChanges.forEach(tc => {
    if (tc.isIncrease) keyChanges.push(`${tc.name} increased by ${Math.round(tc.changePercentage)}%`);
    else keyChanges.push(`${tc.name} decreased by ${Math.abs(Math.round(tc.changePercentage))}%`);
  });

  const savingsChangeAmt = analytics.cashFlow.netCashFlow - analytics.cashFlow.previousNetCashFlow;
  if (Math.abs(savingsChangeAmt) > 1000) {
    const formattedAmt = `${getCurrencyConfig().symbol}${Math.abs(savingsChangeAmt).toLocaleString()}`;
    if (savingsChangeAmt > 0) keyChanges.push(`You saved ${formattedAmt} more than last month! 👏`);
    else keyChanges.unshift(`Savings decreased ${formattedAmt}`);
  }

  // Wealth Change proxy (Net worth change ~ Net cash flow for the period)
  const wealthChange = analytics.cashFlow.netCashFlow; 
  if (wealthChange > 0) keyChanges.push(`Net Worth increased ${getCurrencyConfig().symbol}${wealthChange.toLocaleString()}`);
  else if (wealthChange < 0) keyChanges.push(`Net Worth decreased ${getCurrencyConfig().symbol}${Math.abs(wealthChange).toLocaleString()}`);

  const topCategories = [...analytics.spending.categories].sort((a: any, b: any) => b.amount - a.amount).slice(0, 3);

  // People
  const owed = 0; // Approximated for now
  
  // Actually, 'collected' should be computed from transactions. We can approximate it or leave it as 0 if not easily available.
  const collected = (analytics.transactions || [])
    .filter((t: any) => t.type === 'transfer' && t.accountId && t.category === 'Person Repayment') // Rough proxy
    .reduce((sum: number, t: any) => sum + Math.abs(t.amount), 0);

  return {
    periodLabel,
    isPartial,
    overview: {
      income: analytics.cashFlow.income,
      incomeChange: analytics.cashFlow.incomeChange,
      spending: analytics.spending.totalSpending,
      spendingChange: analytics.spending.percentageChange,
      savings: analytics.cashFlow.netCashFlow,
      savingsChange: analytics.cashFlow.netCashFlowChange,
      savingsRate: analytics.cashFlow.savingsRate
    },
    trend: {
      months: analytics.spending.trendData.map((t: any) => ({ label: t.label, amount: t.amount }))
    },
    spendingBreakdown: {
      categories: topCategories
    },
    biggestChanges: topChanges,
    recurring: {
      monthlyCommitments: analytics.cashFlow.monthlyRecurringCommitments,
      previousCommitments: analytics.cashFlow.monthlyRecurringCommitments, // Hard to fetch historical recurring states without snapshots, fallback to current
      change: 0
    },
    budgets: {
      totalBudgets: analytics.budget.statuses?.length || 0,
      overBudgetItems: (analytics.budget.statuses || [])
        .filter((s: any) => s.spent > s.budget.amount)
        .map((s: any) => ({ categoryName: s.categoryName, amount: s.spent, budget: s.budget.amount }))
    },
    wealth: {
      netWorth: analytics.wealth.netWorth,
      change: wealthChange
    },
    people: {
      owed,
      collected: 0 // Placeholder
    },
    goals: goalChanges,
    keyChanges: keyChanges.slice(0, 5)
  };
}
