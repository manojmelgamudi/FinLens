import { describe, it, expect } from "vitest";
import { DateUtils } from "../dateUtils";
import { FinancialEngine } from "../FinancialEngine";
import {
  buildEmiInstallments,
  analyzeRepayment,
  calculatePeopleBalances,
} from "../RepaymentEngine";
import { calculateBudgetAnalytics } from "@/src/features/analytics/utils/budgetAnalytics";
import { calculateSavingsGoalMetrics } from "@/src/features/savings/utils/savingsEngine";
import { computeOccurrenceStatus } from "@/src/features/recurring/services/RecurringOccurrenceService";
import {
  Transaction,
  RecurringItem,
  RecurringOccurrence,
  Budget,
  Category,
  SavingsGoal,
  SavingsContribution,
  PersonAgreement,
  PersonRepayment,
} from "@/src/features/core/types/types";

describe("FinLens Complete Transaction Model Redesign", () => {
  describe("Calendar Month Progression & Edge Dates", () => {
    it("clamps Jan 31 -> Feb 28 (or Feb 29 leap year) -> Mar 31 without drifting", () => {
      const start2025 = "2025-01-31";
      expect(DateUtils.addCalendarMonthsPreserveDay(start2025, 1)).toBe("2025-02-28");
      expect(DateUtils.addCalendarMonthsPreserveDay(start2025, 2)).toBe("2025-03-31");
      expect(DateUtils.addCalendarMonthsPreserveDay(start2025, 3)).toBe("2025-04-30");

      const leap2024 = "2024-01-31";
      expect(DateUtils.addCalendarMonthsPreserveDay(leap2024, 1)).toBe("2024-02-29");
      expect(DateUtils.addCalendarMonthsPreserveDay(leap2024, 2)).toBe("2024-03-31");
    });
  });

  describe("RepaymentEngine (Shared by People & Debts)", () => {
    it("handles EMI Method A (fixed installment count) with exact final-installment remainder adjustment", () => {
      const rows = buildEmiInstallments(1000, {
        emiMethod: "installment_count",
        tenureMonths: 3,
        startDate: "2025-01-31",
      });

      expect(rows).toHaveLength(3);
      expect(rows[0]).toEqual({ monthIndex: 1, date: "2025-01-31", targetAmount: 333.33 });
      expect(rows[1]).toEqual({ monthIndex: 2, date: "2025-02-28", targetAmount: 333.33 });
      expect(rows[2]).toEqual({ monthIndex: 3, date: "2025-03-31", targetAmount: 333.34 });

      const sum = rows.reduce((acc, r) => acc + r.targetAmount, 0);
      expect(Math.round(sum * 100) / 100).toBe(1000);
    });

    it("handles EMI Method B (fixed monthly EMI) calculating ceil(P / EMI) months with final remainder", () => {
      const rows = buildEmiInstallments(1000, {
        emiMethod: "fixed_emi",
        emiAmount: 400,
        startDate: "2025-01-15",
      });

      expect(rows).toHaveLength(3);
      expect(rows[0].targetAmount).toBe(400);
      expect(rows[1].targetAmount).toBe(400);
      expect(rows[2].targetAmount).toBe(200);
    });

    it("enforces interest-only payments do NOT reduce principal, while principal reduction lowers future interest", () => {
      const terms = {
        principalAmount: 10000,
        startDate: "2025-01-01",
        repaymentType: "interest" as const,
        monthlyInterestRate: 2, // 2% per month = 200 initially
      };

      // Step 1: Two interest-only payments of 200
      const afterInterestOnly = analyzeRepayment(
        terms,
        [
          { amount: 200, principalAmount: 0, interestAmount: 200, paymentKind: "interest_only", date: "2025-02-01" },
          { amount: 200, principalAmount: 0, interestAmount: 200, paymentKind: "interest_only", date: "2025-03-01" },
        ],
        "2025-03-02",
      );

      expect(afterInterestOnly.outstandingPrincipal).toBe(10000);
      expect(afterInterestOnly.principalPaid).toBe(0);
      expect(afterInterestOnly.interestPaid).toBe(400);
      expect(afterInterestOnly.monthlyInterestDue).toBe(200);

      // Step 2: Principal reduction of 4000 reduces principal to 6000 and monthly interest to 120
      const afterPrincipalReduction = analyzeRepayment(
        terms,
        [
          { amount: 200, principalAmount: 0, interestAmount: 200, paymentKind: "interest_only", date: "2025-02-01" },
          { amount: 4000, principalAmount: 4000, interestAmount: 0, paymentKind: "principal_reduction", date: "2025-03-01" },
        ],
        "2025-03-02",
      );

      expect(afterPrincipalReduction.outstandingPrincipal).toBe(6000);
      expect(afterPrincipalReduction.principalPaid).toBe(4000);
      expect(afterPrincipalReduction.interestPaid).toBe(200);
      expect(afterPrincipalReduction.monthlyInterestDue).toBe(120);
    });

    it("separates People Receivable vs Payable without inflating net balances", () => {
      const agreements: PersonAgreement[] = [
        {
          id: "ag1",
          personId: "p1",
          direction: "lent",
          principalAmount: 500,
          startDate: "2025-01-01",
          repaymentType: "one-time",
          status: "active",
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "ag2",
          personId: "p2",
          direction: "borrowed",
          principalAmount: 300,
          startDate: "2025-01-01",
          repaymentType: "one-time",
          status: "active",
          createdAt: 1,
          updatedAt: 1,
        },
      ];
      const repayments: PersonRepayment[] = [
        {
          id: "r1",
          agreementId: "ag1",
          personId: "p1",
          direction: "lent",
          amount: 100,
          principalAmount: 100,
          interestAmount: 0,
          paymentKind: "one_time",
          date: "2025-01-10",
          createdAt: 1,
          updatedAt: 1,
        },
      ];

      const summary = calculatePeopleBalances(agreements, repayments);
      expect(summary.totalReceivable).toBe(400);
      expect(summary.totalPayable).toBe(300);
      expect(summary.netPosition).toBe(100);
    });
  });

  describe("Recurring Lifecycle & Zero Double Counting", () => {
    it("transitions occurrence statuses cleanly: Upcoming -> Pending -> Overdue, keeping Paid immutable", () => {
      const occ = {
        status: "upcoming" as const,
        occurrenceDate: "2025-05-10",
        paymentDeadline: "2025-05-15",
      };
      expect(computeOccurrenceStatus(occ, "2025-05-09")).toBe("upcoming");
      expect(computeOccurrenceStatus(occ, "2025-05-10")).toBe("pending");
      expect(computeOccurrenceStatus(occ, "2025-05-15")).toBe("pending");
      expect(computeOccurrenceStatus(occ, "2025-05-16")).toBe("overdue");

      expect(
        computeOccurrenceStatus({ ...occ, status: "paid" }, "2025-05-20"),
      ).toBe("paid");
    });

    it("counts Paid Recurring Occurrences once in Cash Flow while ignoring Unpaid occurrences & Independent modules", () => {
      const transactions: Transaction[] = [
        {
          id: "t1",
          amount: 5000,
          type: "income",
          category: "Salary",
          date: "2025-05-01",
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "t2",
          amount: 200,
          type: "expense",
          category: "Food",
          date: "2025-05-05",
          createdAt: 1,
          updatedAt: 1,
        },
        // Independent legacy types must NOT affect Cash Flow
        {
          id: "t_loan",
          amount: 1000,
          type: "loan_given",
          category: "People",
          date: "2025-05-06",
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "t_inv",
          amount: 2000,
          type: "investment_buy",
          category: "Stocks",
          date: "2025-05-07",
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "t_sav",
          amount: 500,
          type: "saving",
          category: "Savings",
          date: "2025-05-08",
          createdAt: 1,
          updatedAt: 1,
        },
      ];

      const items: RecurringItem[] = [
        {
          id: "rec1",
          name: "Internet",
          type: "bill",
          amount: 50,
          frequency: "monthly",
          category: "Utilities",
          nextDueDate: "2025-06-10",
          status: "active",
          remindersEnabled: true,
          createdAt: 1,
          updatedAt: 1,
        },
      ];

      const occurrences: RecurringOccurrence[] = [
        {
          id: "rec1_2025-05-10",
          recurringId: "rec1",
          occurrenceDate: "2025-05-10",
          identity: "rec1_2025-05-10",
          status: "paid",
          amount: 50,
          actualAmount: 55,
          actualDate: "2025-05-11",
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: "rec1_2025-05-25",
          recurringId: "rec1",
          occurrenceDate: "2025-05-25",
          identity: "rec1_2025-05-25",
          status: "upcoming",
          amount: 50,
          createdAt: 1,
          updatedAt: 1,
        },
      ];

      const summary = FinancialEngine.calculateCashFlowSummary(
        transactions,
        occurrences,
        items,
        { startDate: "2025-05-01", endDate: "2025-05-31" },
      );

      expect(summary.actualIncome).toBe(5000);
      expect(summary.actualExpense).toBe(255); // 200 expense + 55 paid occurrence ONLY
      expect(summary.actualNet).toBe(4745);
      expect(summary.projectedExpense).toBe(50); // unpaid upcoming occurrence kept separate
    });
  });

  describe("Budgets Engine (Expense + Paid Recurring, Negative Remaining, Real Adherence)", () => {
    it("combines Expense tx + Paid Recurring, preserves negative remaining, and computes real adherence", () => {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const prevD = new Date(y, now.getMonth() - 1, 10);
      const pm = String(prevD.getMonth() + 1).padStart(2, "0");
      const py = prevD.getFullYear();

      const categories: Category[] = [
        { id: "c_food", name: "Food", icon: "Utensils", color: "#f97316", type: "expense", createdAt: 1, updatedAt: 1 },
      ];
      const budgets: Budget[] = [
        {
          id: "b1",
          name: "Food Budget",
          amount: 100,
          period: "monthly",
          category: "Food",
          alertsEnabled: true,
          createdAt: new Date(py, prevD.getMonth(), 1).getTime(),
          updatedAt: 1,
        },
      ];
      const transactions: Transaction[] = [
        { id: "tx1", amount: 80, type: "expense", category: "Food", date: `${y}-${m}-03`, createdAt: 1, updatedAt: 1 },
        { id: "tx_prev", amount: 75, type: "expense", category: "Food", date: `${py}-${pm}-10`, createdAt: 1, updatedAt: 1 },
      ];
      const items: RecurringItem[] = [
        { id: "r1", name: "Meal Plan", type: "subscription", amount: 40, frequency: "monthly", category: "Food", nextDueDate: `${y}-${m}-15`, status: "active", remindersEnabled: false, createdAt: 1, updatedAt: 1 },
      ];
      const occurrences: RecurringOccurrence[] = [
        { id: "o1", recurringId: "r1", occurrenceDate: `${y}-${m}-05`, identity: "o1", status: "paid", amount: 40, actualAmount: 45, actualDate: `${y}-${m}-05`, createdAt: 1, updatedAt: 1 },
        { id: "o2", recurringId: "r1", occurrenceDate: `${y}-${m}-20`, identity: "o2", status: "upcoming", amount: 40, createdAt: 1, updatedAt: 1 },
      ];

      const result = calculateBudgetAnalytics(budgets, transactions, categories, occurrences, items);
      expect(result.statuses[0].spent).toBe(125); // 80 + 45, unpaid o2 excluded
      expect(result.statuses[0].remaining).toBe(-25); // Negative remaining preserved
      expect(result.overallBudgetRemaining).toBe(-25);
      expect(result.budgetAdherence).toBe(100); // Previous month 75 <= 100 => 100% real adherence
    });
  });

  describe("Savings Goals Engine", () => {
    it("calculates equal monthly targets and dynamically recalculates remaining months after missed or partial contributions", () => {
      const goal: SavingsGoal = {
        id: "g1",
        name: "Emergency Fund",
        targetAmount: 1000,
        startDate: "2025-01-01",
        targetDate: "2025-04-30", // 4 months: Jan, Feb, Mar, Apr => 250/mo initially
        status: "active",
        createdAt: 1,
        updatedAt: 1,
      };
      const contribs: SavingsContribution[] = [
        { id: "c1", goalId: "g1", amount: 100, date: "2025-01-15", kind: "contribution", createdAt: 1, updatedAt: 1 },
      ];

      // As of 2025-03-01 (2 months remaining: Mar & Apr), 900 left => 450/mo
      const metrics = calculateSavingsGoalMetrics(goal, contribs, "2025-03-01");
      expect(metrics.totalSaved).toBe(100);
      expect(metrics.remainingAmount).toBe(900);
      expect(metrics.totalMonths).toBe(4);
      expect(metrics.initialMonthlyTarget).toBe(250);
      expect(metrics.remainingMonths).toBe(2);
      expect(metrics.dynamicMonthlyTarget).toBe(450);
    });
  });
});
