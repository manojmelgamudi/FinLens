import { 
  Transaction, 
  RecurringItem, 
  RecurringOccurrence, 
  Account, 
  Person, 
  Budget, 
  Loan 
} from "@/src/features/core/types/types";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { calculateNextDueDate } from "@/src/features/recurring/services/RecurringOccurrenceService";

export interface ForecastEvent {
  id: string;
  name: string;
  dateStr: string;
  amount: number; // positive for income, negative for expense
  type: "scheduled" | "projected"; // scheduled = known from occurrence, projected = algorithmic
  sourceId?: string;
  sourceType: "recurring" | "person_receivable" | "person_payable" | "loan_payable" | "variable_spend";
  isPaid?: boolean;
}

export interface HorizonForecast {
  days: number;
  totalIncome: number;
  totalScheduledExpenses: number; // Known upcoming bills/subs
  totalProjectedVariable: number; // Estimated variable spend
  totalProjectedNet: number; 
  events: ForecastEvent[];
  lowestBalance: number | null; // Tracks the minimum cash balance during this horizon
  hasShortfallRisk: boolean;
}

export interface MonthEndForecast {
  projectedSpending: number;
  projectedSavings: number;
  projectedSavingsRate: number;
}

export interface BudgetForecast {
  budgetId: string;
  name: string;
  budgetAmount: number;
  currentSpend: number;
  projectedMonthEndSpend: number;
  isProjectedToOverspend: boolean;
}

export interface ForecastAnalyticsResult {
  monthEnd: MonthEndForecast | null;
  outlook30: HorizonForecast;
  outlook60: HorizonForecast;
  outlook90: HorizonForecast;
  budgetForecasts: BudgetForecast[];
  confidence: "High" | "Medium" | "Low";
}

/**
 * Deterministically projects future cash flow and spending based on history and scheduled items.
 */
export function calculateForecastAnalytics(
  transactions: Transaction[],
  recurringItems: RecurringItem[],
  occurrences: RecurringOccurrence[],
  accounts: Account[],
  people: Person[],
  budgets: Budget[],
  loans: Loan[]
): ForecastAnalyticsResult {
  const now = new Date();
  const todayIso = now.toISOString().split("T")[0];
  
  // 1. Calculate base liquid cash to track shortfalls
  const liquidAccounts = accounts.filter(a => ["cash", "bank", "wallet", "upi"].includes(a.type));
  const startingLiquidBalance = liquidAccounts.reduce((sum, a) => sum + a.balance, 0);

  // 2. Identify all known scheduled events
  const scheduledEvents: ForecastEvent[] = [];
  
  // 2a. Recurring Items & Occurrences
  const activeItems = recurringItems.filter(i => i.status === "active" && !i.isDeleted);
  
  // Add upcoming/overdue occurrences
  occurrences.filter(o => !o.isDeleted && (o.status === "upcoming" || o.status === "overdue")).forEach(occ => {
    const item = activeItems.find(i => i.id === occ.recurringId);
    if (!item) return;
    
    // We already know it's not paid. 
    // Double check if there's an actual transaction linked just in case.
    if (occ.transactionId) return;

    const amount = item.type === "recurring_income" ? occ.amount : -occ.amount;
    
    scheduledEvents.push({
      id: occ.id,
      name: item.name,
      dateStr: occ.occurrenceDate.split("T")[0],
      amount,
      type: "scheduled",
      sourceId: item.id,
      sourceType: "recurring"
    });
  });
  
  // Extrapolate recurring items out to 90 days if their occurrences haven't been generated that far
  const day90 = new Date(now);
  day90.setDate(day90.getDate() + 90);
  const day90Iso = day90.toISOString().split("T")[0];

  activeItems.forEach(item => {
    // Find the latest occurrence for this item
    const itemOccurrences = occurrences.filter(o => o.recurringId === item.id && !o.isDeleted);
    let lastDate = item.nextDueDate;
    if (itemOccurrences.length > 0) {
      const dates = itemOccurrences.map(o => o.occurrenceDate).sort();
      lastDate = dates[dates.length - 1];
    }
    
    let nextExtrapolated = calculateNextDueDate(lastDate, item.frequency, item.customIntervalDays);
    while (nextExtrapolated.split("T")[0] <= day90Iso) {
      const amount = item.type === "recurring_income" ? item.amount : -item.amount;
      scheduledEvents.push({
        id: `${item.id}_extrapolated_${nextExtrapolated.split("T")[0]}`,
        name: item.name,
        dateStr: nextExtrapolated.split("T")[0],
        amount,
        type: "scheduled",
        sourceId: item.id,
        sourceType: "recurring"
      });
      nextExtrapolated = calculateNextDueDate(nextExtrapolated, item.frequency, item.customIntervalDays);
    }
  });

  // 2b. Loan Repayments (simple projection if end date is set)
  // For simplicity, we just look at active loans with an emiAmount and standard-emi
  loans.filter(l => !l.isDeleted && l.status === "active" && l.emiAmount).forEach(loan => {
      // Find the last payment for this loan
      const loanTx = transactions.filter(t => !t.isDeleted && t.loanId === loan.id && t.type === "loan_payment");
      let nextPaymentDateStr = todayIso;
      if (loanTx.length > 0) {
          const sorted = loanTx.sort((a,b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          const lastTx = sorted[sorted.length - 1];
          const lastD = new Date(lastTx.date);
          lastD.setMonth(lastD.getMonth() + 1);
          nextPaymentDateStr = lastD.toISOString().split("T")[0];
      }
      
      let nextPaymentDate = new Date(nextPaymentDateStr);
      while(nextPaymentDate <= day90) {
          scheduledEvents.push({
              id: `loan_${loan.id}_${nextPaymentDate.toISOString().split("T")[0]}`,
              name: loan.name + " EMI",
              dateStr: nextPaymentDate.toISOString().split("T")[0],
              amount: loan.type === "given" ? loan.emiAmount! : -loan.emiAmount!,
              type: "scheduled",
              sourceId: loan.id,
              sourceType: "loan_payable" 
          });
          nextPaymentDate.setMonth(nextPaymentDate.getMonth() + 1);
      }
  });

  // 3. Project Variable Spending 
  // Get last 90 days of variable spending
  const past90 = new Date(now);
  past90.setDate(past90.getDate() - 90);
  
  const variableTx = transactions.filter(t => 
    !t.isDeleted && 
    FinancialEngine.getRecognizedExpense(t) > 0 && 
    !t.recurringItemId && 
    !t.loanId &&
    new Date(t.date) >= past90
  );
  
  let totalVariable90 = variableTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
  // Optional: could exclude large outliers here if we want to be more accurate
  
  const dailyVariablePace = totalVariable90 / 90;

  // Distribute the daily pace evenly over the next 90 days as projected events
  for (let i = 1; i <= 90; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    scheduledEvents.push({
      id: `projected_var_${i}`,
      name: "Projected Daily Variable Spend",
      dateStr: d.toISOString().split("T")[0],
      amount: -dailyVariablePace,
      type: "projected",
      sourceType: "variable_spend"
    });
  }

  // 4. Sort all events chronologically
  scheduledEvents.sort((a, b) => a.dateStr.localeCompare(b.dateStr));

  // 5. Build Horizons
  const buildHorizon = (days: number): HorizonForecast => {
    const targetDate = new Date(now);
    targetDate.setDate(targetDate.getDate() + days);
    const targetIso = targetDate.toISOString().split("T")[0];
    
    // Only include events strictly in the future up to the target date
    const events = scheduledEvents.filter(e => e.dateStr > todayIso && e.dateStr <= targetIso);
    
    let totalIncome = 0;
    let totalScheduledExpenses = 0;
    let totalProjectedVariable = 0;
    
    let currentBalance = startingLiquidBalance;
    let lowestBalance: number | null = startingLiquidBalance;
    
    events.forEach(e => {
      if (e.amount > 0) {
        totalIncome += e.amount;
      } else {
        if (e.type === "scheduled") {
          totalScheduledExpenses += Math.abs(e.amount);
        } else {
          totalProjectedVariable += Math.abs(e.amount);
        }
      }
      
      currentBalance += e.amount;
      if (currentBalance < lowestBalance!) {
        lowestBalance = currentBalance;
      }
    });

    return {
      days,
      totalIncome,
      totalScheduledExpenses,
      totalProjectedVariable,
      totalProjectedNet: totalIncome - totalScheduledExpenses - totalProjectedVariable,
      events,
      lowestBalance,
      hasShortfallRisk: lowestBalance !== null && lowestBalance < 0
    };
  };

  const outlook30 = buildHorizon(30);
  const outlook60 = buildHorizon(60);
  const outlook90 = buildHorizon(90);

  // 6. Project Month End
  let projectedSpending = 0;
  let projectedSavings = 0;
  let projectedSavingsRate = 0;
  let monthEndForecast: MonthEndForecast | null = null;
  
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const currentMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  
  const currentMonthTx = transactions.filter(t => !t.isDeleted && new Date(t.date) >= currentMonthStart && new Date(t.date) <= currentMonthEnd);
  const currentMonthSpend = currentMonthTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
  const currentMonthIncome = currentMonthTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedIncome(t), 0);
  
  // Find remaining scheduled events for this month
  const currentMonthIsoEnd = currentMonthEnd.toISOString().split("T")[0];
  const remainingMonthEvents = scheduledEvents.filter(e => e.dateStr > todayIso && e.dateStr <= currentMonthIsoEnd);
  
  const remainingScheduledSpend = remainingMonthEvents.filter(e => e.type === "scheduled" && e.amount < 0).reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const remainingProjectedVarSpend = remainingMonthEvents.filter(e => e.type === "projected" && e.amount < 0).reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const remainingIncome = remainingMonthEvents.filter(e => e.amount > 0).reduce((sum, e) => sum + e.amount, 0);
  
  projectedSpending = currentMonthSpend + remainingScheduledSpend + remainingProjectedVarSpend;
  const projectedTotalIncome = currentMonthIncome + remainingIncome;
  
  projectedSavings = projectedTotalIncome - projectedSpending;
  if (projectedTotalIncome > 0) {
    projectedSavingsRate = (projectedSavings / projectedTotalIncome) * 100;
  }
  
  monthEndForecast = {
    projectedSpending,
    projectedSavings,
    projectedSavingsRate
  };

  // 7. Budget Forecasts
  const activeBudgets = budgets.filter(b => !b.isDeleted);
  const budgetForecasts: BudgetForecast[] = activeBudgets.map(b => {
    // Current spend
    const budgetTx = currentMonthTx.filter(t => FinancialEngine.getRecognizedExpense(t) > 0 && (b.category === "all" || t.category === b.category));
    const currentSpend = budgetTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
    
    // Remaining scheduled for this category
    const remainingCatScheduled = remainingMonthEvents
        .filter(e => e.type === "scheduled" && e.amount < 0 && e.sourceType === "recurring")
        .reduce((sum, e) => {
            const item = recurringItems.find(i => i.id === e.sourceId);
            if (item && (b.category === "all" || item.category === b.category)) {
                return sum + Math.abs(e.amount);
            }
            return sum;
        }, 0);
        
    // For variable, we take the daily pace for this category
    let dailyCatPace = 0;
    if (b.category === "all") {
        dailyCatPace = dailyVariablePace;
    } else {
        const catVarTx = variableTx.filter(t => t.category === b.category);
        const catVar90 = catVarTx.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
        dailyCatPace = catVar90 / 90;
    }
    
    const daysRemaining = Math.max(0, currentMonthEnd.getDate() - now.getDate());
    const remainingCatProjected = dailyCatPace * daysRemaining;
    
    const projectedMonthEndSpend = currentSpend + remainingCatScheduled + remainingCatProjected;
    
    return {
        budgetId: b.id,
        name: b.name,
        budgetAmount: b.amount,
        currentSpend,
        projectedMonthEndSpend,
        isProjectedToOverspend: projectedMonthEndSpend > b.amount
    };
  });

  return {
    monthEnd: monthEndForecast,
    outlook30,
    outlook60,
    outlook90,
    budgetForecasts,
    confidence: "Medium"
  };
}
