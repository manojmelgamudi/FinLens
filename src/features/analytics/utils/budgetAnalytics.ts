import {
  Budget,
  Transaction,
  Category,
  RecurringOccurrence,
  RecurringItem,
} from "@/src/features/core/types/types";
import { FinancialEngine, round2 } from "@/src/features/core/utils/FinancialEngine";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

export interface BudgetStatus {
  budget: Budget;
  categoryName: string;
  spent: number;
  remaining: number; // Can be negative when overspent
  usagePercentage: number;
  projectedSpend: number;
  isAtRisk: boolean;
  amountAtRisk: number;
}

export interface BudgetAnalyticsResult {
  totalBudgeted: number;
  totalSpentAgainstBudgets: number;
  overallUsagePercentage: number;
  overallBudgetRemaining: number; // Can be negative when overspent
  statuses: BudgetStatus[];
  budgetAdherence: number | null; // Real historical adherence %, or null when no prior completed month history exists
}

function matchesBudgetCategory(
  itemCategory: string | undefined,
  itemCategoryId: string | undefined,
  budgetCategory: string,
  categories: Category[],
): boolean {
  if (!budgetCategory || budgetCategory === "all" || budgetCategory === "All Categories") {
    return true;
  }
  if (itemCategory === budgetCategory || itemCategoryId === budgetCategory) {
    return true;
  }
  const cat = categories.find(
    (c) => c.id === budgetCategory || c.name === budgetCategory,
  );
  if (!cat) return false;
  return itemCategory === cat.name || itemCategory === cat.id || itemCategoryId === cat.id;
}

function resolveBudgetCategoryDisplayName(
  budgetCategory: string,
  categories: Category[],
): string {
  if (!budgetCategory || budgetCategory === "all" || budgetCategory === "All Categories") {
    return "All Categories";
  }
  const cat = categories.find(
    (c) => c.id === budgetCategory || c.name === budgetCategory,
  );
  return cat ? cat.name : budgetCategory;
}

export function calculateBudgetAnalytics(
  budgets: Budget[],
  transactions: Transaction[],
  categories: Category[],
  occurrences: RecurringOccurrence[] = [],
  recurringItems: RecurringItem[] = [],
): BudgetAnalyticsResult {
  const activeBudgets = budgets.filter((b) => !b.isDeleted && !b.isArchived);
  const itemMap = new Map(recurringItems.map((i) => [i.id, i]));

  const validExpenseEvents: { category?: string; categoryId?: string; date: string; amount: number }[] = [];

  for (const t of transactions) {
    const exp = FinancialEngine.getRecognizedExpense(t);
    if (exp !== 0) {
      validExpenseEvents.push({
        category: t.category,
        categoryId: t.categoryId,
        date: DateUtils.getCalendarDate(t.date),
        amount: exp,
      });
    }
  }

  for (const occ of occurrences) {
    const parent = itemMap.get(occ.recurringId);
    const exp = FinancialEngine.getPaidOccurrenceExpense(occ, parent);
    if (exp > 0 && parent) {
      validExpenseEvents.push({
        category: parent.category,
        date: FinancialEngine.getOccurrenceEffectiveDate(occ),
        amount: exp,
      });
    }
  }

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const currentMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const daysPassed = Math.max(1, now.getDate());
  const monthElapsedPercentage = (daysPassed / daysInMonth) * 100;

  let totalBudgeted = 0;
  let totalSpentAgainstBudgets = 0;
  const statuses: BudgetStatus[] = [];

  activeBudgets.forEach((b) => {
    totalBudgeted = round2(totalBudgeted + b.amount);

    const spent = round2(
      validExpenseEvents
        .filter((e) => {
          if (!e.date.startsWith(currentMonthPrefix)) return false;
          return matchesBudgetCategory(e.category, e.categoryId, b.category, categories);
        })
        .reduce((sum, e) => sum + e.amount, 0),
    );

    totalSpentAgainstBudgets = round2(totalSpentAgainstBudgets + spent);

    // Allow negative remaining when overspent
    const remaining = round2(b.amount - spent);
    const usagePercentage = b.amount > 0 ? (spent / b.amount) * 100 : 0;
    const projectedSpend = round2((spent / daysPassed) * daysInMonth);
    const isAtRisk =
      projectedSpend > b.amount && usagePercentage > monthElapsedPercentage + 5;
    const amountAtRisk = isAtRisk ? round2(projectedSpend - b.amount) : 0;

    statuses.push({
      budget: b,
      categoryName: resolveBudgetCategoryDisplayName(b.category, categories),
      spent,
      remaining,
      usagePercentage,
      projectedSpend,
      isAtRisk,
      amountAtRisk,
    });
  });

  const overallUsagePercentage =
    totalBudgeted > 0 ? (totalSpentAgainstBudgets / totalBudgeted) * 100 : 0;
  const overallBudgetRemaining = round2(totalBudgeted - totalSpentAgainstBudgets);

  // Real historical Budget Adherence across past completed months (up to last 6 months)
  // that occurred on/after each budget's creation month and have recorded spending activity.
  let adherenceChecks = 0;
  let adherenceMet = 0;

  for (let mOffset = 1; mOffset <= 6; mOffset++) {
    const d = new Date(currentYear, currentMonth - mOffset, 1);
    const y = d.getFullYear();
    const m = d.getMonth();
    const monthPrefix = `${y}-${String(m + 1).padStart(2, "0")}`;
    const monthEndTs = new Date(y, m + 1, 0, 23, 59, 59, 999).getTime();

    const monthEvents = validExpenseEvents.filter((e) =>
      e.date.startsWith(monthPrefix),
    );
    if (monthEvents.length === 0) continue;

    for (const b of activeBudgets) {
      if ((b.createdAt || 0) > monthEndTs) continue;
      const monthSpent = monthEvents
        .filter((e) =>
          matchesBudgetCategory(e.category, e.categoryId, b.category, categories),
        )
        .reduce((sum, e) => sum + e.amount, 0);
      adherenceChecks++;
      if (monthSpent <= b.amount) {
        adherenceMet++;
      }
    }
  }

  const budgetAdherence =
    adherenceChecks > 0 ? Math.round((adherenceMet / adherenceChecks) * 100) : null;

  return {
    totalBudgeted,
    totalSpentAgainstBudgets,
    overallUsagePercentage,
    overallBudgetRemaining,
    statuses: statuses.sort((a, b) => b.usagePercentage - a.usagePercentage),
    budgetAdherence,
  };
}
