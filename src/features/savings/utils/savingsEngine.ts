import { SavingsGoal, SavingsContribution } from "@/src/features/core/types/types";
import { round2 } from "@/src/features/core/utils/FinancialEngine";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

export interface SavingsGoalMetrics {
  goal: SavingsGoal;
  totalSaved: number;
  remainingAmount: number;
  progressPercent: number;
  totalMonths: number | null;
  remainingMonths: number | null;
  initialMonthlyTarget: number | null;
  dynamicMonthlyTarget: number | null;
  finalMonthAdjustment: number | null;
  isCompleted: boolean;
  contributionCount: number;
}

/**
 * Counts inclusive calendar months from startYmd to endYmd (minimum 1 if endYmd >= startYmd).
 */
export function countMonthsInclusive(startYmd: string, endYmd: string): number {
  const s = DateUtils.getCalendarDate(startYmd);
  const e = DateUtils.getCalendarDate(endYmd);
  if (!s || !e) return 1;
  if (e < s) return 1;

  const [sy, sm] = s.split("-").map(Number);
  const [ey, em] = e.split("-").map(Number);
  const diff = (ey - sy) * 12 + (em - sm) + 1;
  return Math.max(1, diff);
}

/**
 * Calculates independent Savings Goal progress, monthly targets, and remaining-month recalculation.
 * Never depends on Transactions or Accounts.
 */
export function calculateSavingsGoalMetrics(
  goal: SavingsGoal,
  contributions: SavingsContribution[],
  asOfDate: string = DateUtils.todayCalendarDate(),
): SavingsGoalMetrics {
  const goalContribs = contributions.filter(
    (c) => !c.isDeleted && c.goalId === goal.id,
  );

  let totalSaved = 0;
  if (goalContribs.length > 0) {
    for (const c of goalContribs) {
      if (c.kind === "withdrawal") {
        totalSaved -= Math.abs(c.amount || 0);
      } else {
        totalSaved += Math.abs(c.amount || 0);
      }
    }
    totalSaved = round2(Math.max(0, totalSaved));
  } else {
    // Legacy compatibility if goal.currentAmount exists before contributions were logged
    totalSaved = round2(Math.max(0, goal.currentAmount || 0));
  }

  const targetAmount = round2(Math.max(0, goal.targetAmount || 0));
  const remainingAmount = round2(Math.max(0, targetAmount - totalSaved));
  const progressPercent =
    targetAmount > 0
      ? Math.max(0, Math.min(100, Math.round((totalSaved / targetAmount) * 100)))
      : 100;

  const isCompleted =
    goal.status === "reached" || (targetAmount > 0 && remainingAmount <= 0.01);

  let totalMonths: number | null = null;
  let remainingMonths: number | null = null;
  let initialMonthlyTarget: number | null = null;
  let dynamicMonthlyTarget: number | null = null;
  let finalMonthAdjustment: number | null = null;

  if (goal.targetDate && targetAmount > 0) {
    const startRef =
      goal.startDate ||
      new Date(goal.createdAt || Date.now()).toISOString().split("T")[0];
    totalMonths = countMonthsInclusive(startRef, goal.targetDate);
    remainingMonths = isCompleted
      ? 0
      : countMonthsInclusive(asOfDate, goal.targetDate);

    initialMonthlyTarget = round2(targetAmount / totalMonths);
    if (isCompleted) {
      dynamicMonthlyTarget = 0;
      finalMonthAdjustment = 0;
    } else {
      dynamicMonthlyTarget = round2(remainingAmount / remainingMonths);
      finalMonthAdjustment = round2(
        remainingAmount - dynamicMonthlyTarget * Math.max(0, remainingMonths - 1),
      );
    }
  }

  return {
    goal,
    totalSaved,
    remainingAmount,
    progressPercent,
    totalMonths,
    remainingMonths,
    initialMonthlyTarget,
    dynamicMonthlyTarget,
    finalMonthAdjustment,
    isCompleted,
    contributionCount: goalContribs.length,
  };
}
