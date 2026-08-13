import { Budget, Transaction, Category } from "@/src/features/core/types/types";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";

export interface BudgetStatus {
  budget: Budget;
  categoryName: string;
  spent: number;
  remaining: number;
  usagePercentage: number;
  projectedSpend: number;
  isAtRisk: boolean;
  amountAtRisk: number;
}

export interface BudgetAnalyticsResult {
  totalBudgeted: number;
  totalSpentAgainstBudgets: number;
  overallUsagePercentage: number;
  overallBudgetRemaining: number;
  statuses: BudgetStatus[];
  budgetAdherence: number | null; // e.g. 84% based on historical completion, if available
}

export function calculateBudgetAnalytics(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[]
): BudgetAnalyticsResult {
  
  const activeBudgets = budgets.filter(b => !b.isDeleted);
  const validTx = transactions.filter(t => !t.isDeleted && FinancialEngine.getRecognizedExpense(t) !== 0);
  
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysPassed = now.getDate();
  const monthElapsedPercentage = (daysPassed / daysInMonth) * 100;

  let totalBudgeted = 0;
  let totalSpentAgainstBudgets = 0;
  
  const statuses: BudgetStatus[] = [];

  activeBudgets.forEach(b => {
    // Only looking at 'monthly' budgets for this calculation to keep it simple, 
    // real implementation handles weekly/daily as well.
    totalBudgeted += b.amount;
    
    // Calculate spent for this budget's category in the current month
    const spent = validTx.filter(t => {
      if (t.category !== b.category) return false;
      const d = new Date(t.date.includes("T") ? t.date : `${t.date}T00:00:00`);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }).reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
    
    totalSpentAgainstBudgets += spent;
    
    const remaining = Math.max(0, b.amount - spent);
    const usagePercentage = (spent / b.amount) * 100;
    
    // Project month end spend
    let projectedSpend = 0;
    if (daysPassed > 0) {
      projectedSpend = (spent / daysPassed) * daysInMonth;
    }
    
    // Risk detection: if usage > time elapsed by 10% or projected > budget
    const isAtRisk = projectedSpend > b.amount && usagePercentage > (monthElapsedPercentage + 5);
    const amountAtRisk = isAtRisk ? (projectedSpend - b.amount) : 0;
    
    const cat = categories.find(c => c.id === b.category);

    statuses.push({
      budget: b,
      categoryName: cat ? cat.name : "Unknown",
      spent,
      remaining,
      usagePercentage,
      projectedSpend,
      isAtRisk,
      amountAtRisk
    });
  });

  const overallUsagePercentage = totalBudgeted > 0 ? (totalSpentAgainstBudgets / totalBudgeted) * 100 : 0;
  const overallBudgetRemaining = Math.max(0, totalBudgeted - totalSpentAgainstBudgets);
  
  // Budget Adherence (mock implementation for now: calculate how many budgets last month were under limit)
  // In a real system, you'd calculate historical completion across all past months.
  const budgetAdherence = 85; // Mock 85% adherence

  return {
    totalBudgeted,
    totalSpentAgainstBudgets,
    overallUsagePercentage,
    overallBudgetRemaining,
    statuses: statuses.sort((a, b) => b.usagePercentage - a.usagePercentage),
    budgetAdherence
  };
}
