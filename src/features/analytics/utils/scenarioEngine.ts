import { Transaction, Account, RecurringItem, RecurringOccurrence, Loan, Budget, SavingsGoal } from "@/src/features/core/types/types";
import { calculateForecastAnalytics, ForecastAnalyticsResult } from "./forecastEngine";
import { v4 as uuidv4 } from "uuid";

export type ScenarioType = 
  | "PURCHASE" 
  | "SAVE_MORE" 
  | "INCOME_CHANGE" 
  | "EXPENSE_CHANGE" 
  | "INCREASE_DEBT_PAYMENT" 
  | "ADD_INVESTMENT"
  | "CUSTOM";

export interface ScenarioConfig {
  type: ScenarioType;
  name: string;
  horizonDays: 30 | 60 | 90 | 180 | 365;
  changes: {
    incomeChanges: { amount: number; name: string }[];
    expenseChanges: { amount: number; name: string }[]; // e.g. amount=5000 means spend 5000 MORE
    oneTimePurchases: { amount: number; name: string; date: string }[];
    oneTimeIncomes: { amount: number; name: string; date: string }[];
    extraDebtPayments: { loanId: string; amount: number; date: string }[];
    newInvestments: { amount: number; name: string; date: string }[];
    recurringContributions: { goalId?: string; name: string; amount: number }[]; // Monthly
  };
}

export interface ScenarioImpact {
  cashDifference: number;
  runwayDifference: number;
  monthlySavingsDifference: number;
  shortfallCreated: boolean;
  shortfallResolved: boolean;
  goalImpacts: { goalId: string; name: string; description: string }[];
  summaryPoints: string[];
}

export interface ScenarioResult {
  baselineForecast: ForecastAnalyticsResult;
  simulatedForecast: ForecastAnalyticsResult;
  impact: ScenarioImpact;
}

/**
 * Runs a deterministic simulation of a financial scenario.
 * It modifies the inputs IN MEMORY ONLY and passes them to the forecast engine.
 */
export function simulateScenario(
  scenario: ScenarioConfig,
  baseData: {
    transactions: Transaction[];
    recurringItems: RecurringItem[];
    occurrences: RecurringOccurrence[];
    accounts: Account[];
    loans: Loan[];
    budgets: Budget[];
    goals: SavingsGoal[];
  }
): ScenarioResult {
  
  // Clone everything to ensure strict isolation
  const simTxs = [...baseData.transactions];
  const simRecurring = [...baseData.recurringItems];
  const simOccurrences = [...baseData.occurrences];
  let simAccounts = JSON.parse(JSON.stringify(baseData.accounts)) as Account[];

  const now = new Date();
  const currentMonthStr = now.toISOString().slice(0, 7);

  // Apply Expense / Income Changes (Treat as variable spending/income shifts)
  // We simulate this by injecting dummy historical transactions so the 90-day average picks it up.
  // Alternatively, the forecast engine takes historical transactions. 
  // For a cleaner simulation, we can add a persistent 'adjustment' recurring item.
  
  scenario.changes.expenseChanges.forEach(change => {
    // Treat as a new monthly bill for the difference
    simRecurring.push({
      id: uuidv4(),
      name: `[Simulated] ${change.name}`,
      type: "bill",
      amount: change.amount, // positive amount means an expense increase
      frequency: "monthly",
      category: "simulation",
      nextDueDate: now.toISOString(),
      status: "active",
      remindersEnabled: false,
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
  });

  scenario.changes.incomeChanges.forEach(change => {
    simRecurring.push({
      id: uuidv4(),
      name: `[Simulated] ${change.name}`,
      type: "recurring_income",
      amount: change.amount,
      frequency: "monthly",
      category: "simulation",
      nextDueDate: now.toISOString(),
      status: "active",
      remindersEnabled: false,
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
  });

  // Apply One-Time Purchases / Incomes
  scenario.changes.oneTimePurchases.forEach(p => {
    // Apply immediately to the default account (index 0) or create a dummy occurence
    simOccurrences.push({
      id: uuidv4(),
      recurringId: "sim_purchase",
      occurrenceDate: p.date,
      identity: uuidv4(),
      status: "upcoming",
      amount: -Math.abs(p.amount), // expense
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
    // Add to dummy recurring so it gets picked up
    simRecurring.push({
      id: "sim_purchase",
      name: p.name,
      type: "bill",
      amount: Math.abs(p.amount),
      frequency: "one-time" as any,
      category: "simulation",
      nextDueDate: p.date,
      status: "active",
      remindersEnabled: false,
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
  });

  scenario.changes.oneTimeIncomes.forEach(i => {
    simOccurrences.push({
      id: uuidv4(),
      recurringId: "sim_income",
      occurrenceDate: i.date,
      identity: uuidv4(),
      status: "upcoming",
      amount: Math.abs(i.amount),
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
    simRecurring.push({
      id: "sim_income",
      name: i.name,
      type: "recurring_income",
      amount: Math.abs(i.amount),
      frequency: "one-time" as any,
      category: "simulation",
      nextDueDate: i.date,
      status: "active",
      remindersEnabled: false,
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
  });

  scenario.changes.newInvestments.forEach(inv => {
     simOccurrences.push({
      id: uuidv4(),
      recurringId: "sim_inv",
      occurrenceDate: inv.date,
      identity: uuidv4(),
      status: "upcoming",
      amount: -Math.abs(inv.amount), // treats cash leaving as an expense in cash flow
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
    simRecurring.push({
      id: "sim_inv",
      name: inv.name,
      type: "bill",
      amount: Math.abs(inv.amount),
      frequency: "one-time" as any,
      category: "simulation",
      nextDueDate: inv.date,
      status: "active",
      remindersEnabled: false,
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
  });

  scenario.changes.recurringContributions.forEach(c => {
    simRecurring.push({
      id: uuidv4(),
      name: `[Simulated Goal] ${c.name}`,
      type: "bill", // Saving acts as a bill for cash flow reduction
      amount: c.amount,
      frequency: "monthly",
      category: "simulation",
      nextDueDate: now.toISOString(),
      status: "active",
      remindersEnabled: false,
      createdAt: now.getTime(),
      updatedAt: now.getTime()
    });
  });

  // Calculate outputs
  const baselineForecast = calculateForecastAnalytics(
    baseData.transactions,
    baseData.recurringItems,
    baseData.occurrences,
    baseData.accounts,
    [], // people
    baseData.budgets,
    baseData.loans
  );

  const simulatedForecast = calculateForecastAnalytics(
    simTxs,
    simRecurring,
    simOccurrences,
    simAccounts,
    [], // people
    baseData.budgets,
    baseData.loans
  );

  // Determine the selected horizon output
  let baseOutlook, simOutlook;
  if (scenario.horizonDays === 30) {
    baseOutlook = baselineForecast.outlook30;
    simOutlook = simulatedForecast.outlook30;
  } else if (scenario.horizonDays === 60) {
    baseOutlook = baselineForecast.outlook60;
    simOutlook = simulatedForecast.outlook60;
  } else {
    baseOutlook = baselineForecast.outlook90;
    simOutlook = simulatedForecast.outlook90;
  }

  // Calculate Impacts
  const cashDifference = simOutlook.totalProjectedNet - baseOutlook.totalProjectedNet;
  
  // Note: True runway calculation relies on total liquid cash / monthly spend.
  // We can approximate runway difference by finding the difference in Net Cash Flow divided by historical monthly spend.
  const baseMonthlySpend = baseOutlook.totalScheduledExpenses + baseOutlook.totalProjectedVariable;
  const simMonthlySpend = simOutlook.totalScheduledExpenses + simOutlook.totalProjectedVariable;
  
  let baseRunway = 0, simRunway = 0;
  const liquidCash = simAccounts.reduce((acc, a) => acc + a.balance, 0);
  
  if (baseMonthlySpend > 0) {
    baseRunway = liquidCash / (baseMonthlySpend / (scenario.horizonDays / 30));
  }
  if (simMonthlySpend > 0) {
    // If there's an immediate purchase, we subtract it from liquid cash for runway.
    const oneTimePurchases = scenario.changes.oneTimePurchases.reduce((acc, p) => acc + p.amount, 0);
    const postPurchaseCash = liquidCash - oneTimePurchases;
    simRunway = Math.max(0, postPurchaseCash / (simMonthlySpend / (scenario.horizonDays / 30)));
  }
  const runwayDifference = simRunway - baseRunway;

  const shortfallCreated = !baseOutlook.hasShortfallRisk && simOutlook.hasShortfallRisk;
  const shortfallResolved = baseOutlook.hasShortfallRisk && !simOutlook.hasShortfallRisk;

  // Formulate textual summary points
  const summaryPoints: string[] = [];
  if (scenario.changes.oneTimePurchases.length > 0) {
    summaryPoints.push(`Available cash decreases by ${formatCurrency(scenario.changes.oneTimePurchases.reduce((a,b) => a + b.amount, 0))}.`);
  }
  if (runwayDifference < -0.1) {
    summaryPoints.push(`Cash runway decreases by ${Math.abs(runwayDifference).toFixed(1)} months.`);
  } else if (runwayDifference > 0.1) {
    summaryPoints.push(`Cash runway increases by ${runwayDifference.toFixed(1)} months.`);
  }

  if (shortfallCreated) {
    summaryPoints.push(`Warning: This creates a temporary cash shortfall risk in the next ${scenario.horizonDays} days.`);
  }

  if (cashDifference > 0) {
    summaryPoints.push(`Projected net cash flow improves by ${formatCurrency(cashDifference)} over ${scenario.horizonDays} days.`);
  } else if (cashDifference < 0) {
    summaryPoints.push(`Projected net cash flow decreases by ${formatCurrency(Math.abs(cashDifference))} over ${scenario.horizonDays} days.`);
  }

  return {
    baselineForecast,
    simulatedForecast,
    impact: {
      cashDifference,
      runwayDifference,
      monthlySavingsDifference: cashDifference / (scenario.horizonDays / 30),
      shortfallCreated,
      shortfallResolved,
      goalImpacts: [],
      summaryPoints
    }
  };
}

function formatCurrency(val: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);
}
