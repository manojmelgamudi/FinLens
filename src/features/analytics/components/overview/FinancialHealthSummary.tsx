import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { CashFlowAnalyticsResult } from "../../utils/cashFlowAnalytics";
import { BudgetAnalyticsResult } from "../../utils/budgetAnalytics";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { ChevronRight } from "lucide-react";

interface FinancialHealthSummaryProps {
  cashFlow: CashFlowAnalyticsResult;
  budget: BudgetAnalyticsResult;
  wealth: WealthAnalyticsResult;
  onViewDetails: () => void;
}

export function FinancialHealthSummary({ cashFlow, budget, wealth, onViewDetails }: FinancialHealthSummaryProps) {
  // Determine Cash Flow Health
  let cashFlowLabel = "Neutral";
  let cashFlowColor = "text-text-primary";
  if (cashFlow.netCashFlow > 0) {
    cashFlowLabel = "Positive";
    cashFlowColor = "text-success";
  } else if (cashFlow.netCashFlow < 0) {
    cashFlowLabel = "Negative";
    cashFlowColor = "text-danger";
  }

  // Calculate Budget Adherence
  const trackedBudgets = budget.statuses.length;
  const underLimitBudgets = budget.statuses.filter(b => b.usagePercentage <= 100).length;
  const budgetAdherence = trackedBudgets > 0 ? (underLimitBudgets / trackedBudgets) * 100 : null;

  // Render a compact row for a metric
  const renderRow = (label: string, value: string | React.ReactNode, valueClass: string = "text-text-primary") => (
    <div className="flex justify-between items-center py-2 border-b border-border/50 last:border-0">
      <span className="text-[14px] font-medium text-text-secondary">{label}</span>
      <span className={`text-[14px] font-bold ${valueClass}`}>{value}</span>
    </div>
  );

  const hasAnyData = 
    cashFlow.netCashFlow !== 0 || 
    cashFlow.savingsRate !== null || 
    cashFlow.cashRunwayMonths !== null || 
    budgetAdherence !== null || 
    cashFlow.committedIncomeRatio !== null;

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-3">Financial Health</h3>
      
      {!hasAnyData ? (
        <p className="text-[13px] text-text-secondary py-2">Add more financial activity to build your financial picture.</p>
      ) : (
        <div className="space-y-1">
          {renderRow("Cash Flow", cashFlowLabel, cashFlowColor)}
          
          {cashFlow.savingsRate !== null && 
            renderRow("Savings Rate", `${cashFlow.savingsRate.toFixed(1)}%`)}
            
          {cashFlow.cashRunwayMonths !== null && 
            renderRow("Cash Runway", `${cashFlow.cashRunwayMonths.toFixed(1)} mo`)}
            
          {budgetAdherence !== null && 
            renderRow("Budget Adherence", `${budgetAdherence.toFixed(0)}%`)}
            
          {cashFlow.committedIncomeRatio !== null && 
            renderRow("Committed Income", `${cashFlow.committedIncomeRatio.toFixed(0)}%`)}
        </div>
      )}

      {hasAnyData && (
        <button 
          onClick={onViewDetails}
          className="w-full mt-3 pt-3 flex items-center justify-center space-x-1 text-[13px] font-semibold text-primary active:scale-95 transition-transform"
        >
          <span>View Details</span>
          <ChevronRight size={14} />
        </button>
      )}
    </section>
  );
}
