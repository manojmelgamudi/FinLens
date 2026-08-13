import { describe, it, expect } from "vitest";
import { generateFinancialReview } from "./reviewEngine";
import { SavingsGoal, Person } from "@/src/features/core/types/types";

describe("Review Engine", () => {
  it("should generate a valid financial review report", () => {
    const mockAnalytics = {
      period: "This Month",
      currentRange: { start: new Date(), end: new Date() },
      spending: {
        totalSpending: 50000,
        previousTotal: 40000,
        percentageChange: { value: 25, formatted: "+25%" },
        categories: [
          { name: "Food", categoryId: "c1", amount: 15000, previousAmount: 10000, percentage: 30, color: "#f00", icon: "pizza" },
          { name: "Rent", categoryId: "c2", amount: 20000, previousAmount: 20000, percentage: 40, color: "#0f0", icon: "home" },
          { name: "Travel", categoryId: "c3", amount: 5000, previousAmount: 10000, percentage: 10, color: "#00f", icon: "plane" }
        ],
        trendData: [
          { label: "Mar", amount: 40000 },
          { label: "Apr", amount: 45000 },
          { label: "May", amount: 42000 }
        ]
      },
      cashFlow: {
        income: 80000,
        incomeChange: { value: 5, formatted: "+5%" },
        expenses: 50000,
        netCashFlow: 30000,
        previousNetCashFlow: 20000,
        netCashFlowChange: { value: 50, formatted: "+50%" },
        savingsRate: 37.5,
        monthlyRecurringCommitments: 10000
      },
      budget: {
        totalBudgets: 2,
        items: [
          { categoryName: "Food", actualAmount: 15000, budgetAmount: 10000 },
          { categoryName: "Travel", actualAmount: 5000, budgetAmount: 8000 }
        ]
      },
      wealth: {
        netWorth: 100000,
        totalAssets: 150000,
        totalLiabilities: 50000
      },
      transactions: []
    };

    const mockGoals: SavingsGoal[] = [
      { id: "g1", name: "Emergency Fund", targetAmount: 100000, currentAmount: 50000, plannedContribution: 10000, status: 'active', createdAt: '', updatedAt: '' }
    ];

    const mockPeople: Person[] = [
      { id: "p1", name: "Alice", balance: 5000, isDeleted: false, createdAt: '', updatedAt: '' }
    ];

    const report = generateFinancialReview(mockAnalytics, mockGoals, mockPeople);

    // Assert Overview
    expect(report.overview.income).toBe(80000);
    expect(report.overview.spending).toBe(50000);
    expect(report.overview.savings).toBe(30000);

    // Assert Top Changes
    // Food went from 10k to 15k (+5k)
    // Travel went from 10k to 5k (-5k)
    expect(report.biggestChanges.length).toBe(2);
    expect(report.biggestChanges[0].changeAmount).toBe(5000); 
    // It's absolute sorted. Food or Travel could be first.
    
    // Assert Key Changes
    expect(report.keyChanges.length).toBeGreaterThan(0);
    expect(report.keyChanges.some(k => k.includes("Savings increased"))).toBe(true);
    expect(report.keyChanges.some(k => k.includes("Income increased"))).toBe(true);

    // Assert Budgets
    expect(report.budgets.overBudgetItems.length).toBe(1);
    expect(report.budgets.overBudgetItems[0].categoryName).toBe("Food");
  });
});
