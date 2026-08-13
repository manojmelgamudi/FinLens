import { describe, it, expect } from "vitest";
import { simulateScenario, ScenarioConfig } from "./scenarioEngine";

// Mock baseline data
const baseData: any = {
  transactions: [
    { id: "1", amount: -1000, type: "expense", date: new Date().toISOString() }
  ],
  recurringItems: [],
  occurrences: [],
  accounts: [{ id: "acc1", balance: 5000, type: "checking" }],
  loans: [],
  budgets: [],
  goals: []
};

describe("Scenario Engine", () => {
  it("should accurately simulate a zero-change scenario", () => {
    const config: ScenarioConfig = {
      type: "CUSTOM",
      name: "Zero Change",
      horizonDays: 30,
      changes: {
        incomeChanges: [],
        expenseChanges: [],
        oneTimePurchases: [],
        oneTimeIncomes: [],
        extraDebtPayments: [],
        newInvestments: [],
        recurringContributions: []
      }
    };

    const result = simulateScenario(config, baseData);
    expect(result.impact.cashDifference).toBe(0);
    expect(result.impact.shortfallCreated).toBe(false);
  });

  it("should calculate cash impact for a one-time purchase", () => {
    const config: ScenarioConfig = {
      type: "PURCHASE",
      name: "Buy Phone",
      horizonDays: 30,
      changes: {
        incomeChanges: [],
        expenseChanges: [],
        oneTimePurchases: [{ amount: 1500, name: "Phone", date: new Date().toISOString() }],
        oneTimeIncomes: [],
        extraDebtPayments: [],
        newInvestments: [],
        recurringContributions: []
      }
    };

    const result = simulateScenario(config, baseData);
    
    // Total cash projection should drop by 1500
    expect(result.impact.cashDifference).toBe(-1500);
    expect(result.impact.summaryPoints[0]).toContain("Available cash decreases by");
  });

  it("should calculate impact for an income change", () => {
    const config: ScenarioConfig = {
      type: "INCOME_CHANGE",
      name: "Salary Raise",
      horizonDays: 30,
      changes: {
        incomeChanges: [{ amount: 500, name: "Raise" }],
        expenseChanges: [],
        oneTimePurchases: [],
        oneTimeIncomes: [],
        extraDebtPayments: [],
        newInvestments: [],
        recurringContributions: []
      }
    };

    const result = simulateScenario(config, baseData);
    
    // We added a $500 monthly recurring income. So over 30 days, we expect +$500 in net cash flow
    expect(result.impact.cashDifference).toBe(500);
    expect(result.impact.summaryPoints[0]).toContain("Projected net cash flow improves");
  });
});
