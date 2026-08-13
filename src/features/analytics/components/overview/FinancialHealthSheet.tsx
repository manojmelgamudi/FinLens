import React from "react";
import { X, Info } from "lucide-react";
import { createPortal } from "react-dom";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { CashFlowAnalyticsResult } from "../../utils/cashFlowAnalytics";
import { BudgetAnalyticsResult } from "../../utils/budgetAnalytics";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { formatCurrency } from "@/src/features/core/utils/utils";

interface FinancialHealthSheetProps {
  isOpen: boolean;
  onClose: () => void;
  cashFlow: CashFlowAnalyticsResult;
  budget: BudgetAnalyticsResult;
  wealth: WealthAnalyticsResult;
}

export function FinancialHealthSheet({
  isOpen,
  onClose,
  cashFlow,
  budget,
  wealth
}: FinancialHealthSheetProps) {
  if (!isOpen) return null;

  // Calculate some derived values
  const trackedBudgets = budget.statuses.length;
  const underLimitBudgets = budget.statuses.filter(b => b.usagePercentage <= 100).length;
  const budgetAdherence = trackedBudgets > 0 ? (underLimitBudgets / trackedBudgets) * 100 : null;

  return (
    <SafeSheetLayout title="Financial Health" onClose={onClose}>
      <div className="flex flex-col h-full bg-background rounded-t-[32px] overflow-hidden -mx-4 -mt-5">
        {/* Content */}
        <div className="flex-1 p-6 space-y-6">
          <p className="text-[14px] text-text-secondary mb-2">
            A transparent breakdown of your core financial metrics based on your actual data.
          </p>

          {/* Cash Flow Section */}
          <div className="bg-surface rounded-3xl p-5 border border-border">
            <div className="flex items-center mb-3">
              <Info size={16} className="text-primary mr-2" />
              <h3 className="text-[15px] font-semibold text-text-primary">Cash Flow</h3>
            </div>
            <p className="text-[13px] text-text-secondary mb-4">
              Measures if you are spending less than you earn. Calculated as Income - Expenses over the selected period.
            </p>
            <div className="bg-background rounded-2xl p-4 border border-border">
              <div className="flex justify-between items-center text-[13px] mb-2">
                <span className="text-text-secondary">Income</span>
                <span className="font-medium text-text-primary">{formatCurrency(cashFlow.income)}</span>
              </div>
              <div className="flex justify-between items-center text-[13px] mb-2">
                <span className="text-text-secondary">Expenses</span>
                <span className="font-medium text-text-primary">{formatCurrency(cashFlow.expenses)}</span>
              </div>
              <div className="w-full h-px bg-border/50 my-2"></div>
              <div className="flex justify-between items-center">
                <span className="text-[14px] font-semibold text-text-primary">Net Cash Flow</span>
                <span className={`text-[15px] font-bold ${cashFlow.netCashFlow >= 0 ? 'text-success' : 'text-danger'}`}>
                  {cashFlow.netCashFlow > 0 ? '+' : ''}{formatCurrency(cashFlow.netCashFlow)}
                </span>
              </div>
            </div>
          </div>

          {/* Savings Rate Section */}
          {cashFlow.savingsRate !== null && (
            <div className="bg-surface rounded-3xl p-5 border border-border">
              <div className="flex items-center mb-3">
                <Info size={16} className="text-primary mr-2" />
                <h3 className="text-[15px] font-semibold text-text-primary">Savings Rate</h3>
              </div>
              <p className="text-[13px] text-text-secondary mb-4">
                The percentage of your income that you keep. Calculated as (Income - Expenses) / Income.
              </p>
              <div className="bg-background rounded-2xl p-4 border border-border flex items-center justify-between">
                <span className="text-[14px] font-semibold text-text-primary">Current Savings Rate</span>
                <span className="text-[18px] font-bold text-text-primary">{cashFlow.savingsRate.toFixed(1)}%</span>
              </div>
            </div>
          )}

          {/* Cash Runway Section */}
          {cashFlow.cashRunwayMonths !== null && (
            <div className="bg-surface rounded-3xl p-5 border border-border">
              <div className="flex items-center mb-3">
                <Info size={16} className="text-primary mr-2" />
                <h3 className="text-[15px] font-semibold text-text-primary">Cash Runway</h3>
              </div>
              <p className="text-[13px] text-text-secondary mb-4">
                How many months your highly liquid assets (like bank accounts) can cover your average monthly expenses.
              </p>
              <div className="bg-background rounded-2xl p-4 border border-border">
                <div className="flex justify-between items-center text-[13px] mb-2">
                  <span className="text-text-secondary">Highly Liquid Assets</span>
                  <span className="font-medium text-text-primary">{formatCurrency(wealth.liquidity.highlyLiquid)}</span>
                </div>
                <div className="flex justify-between items-center text-[13px] mb-2">
                  <span className="text-text-secondary">Average Monthly Expenses</span>
                  <span className="font-medium text-text-primary">
                    {formatCurrency(cashFlow.cashRunwayMonths !== null && cashFlow.cashRunwayMonths > 0 ? wealth.liquidity.highlyLiquid / cashFlow.cashRunwayMonths : 0)}
                  </span>
                </div>
                <div className="w-full h-px bg-border/50 my-2"></div>
                <div className="flex justify-between items-center">
                  <span className="text-[14px] font-semibold text-text-primary">Estimated Runway</span>
                  <span className="text-[15px] font-bold text-text-primary">{cashFlow.cashRunwayMonths.toFixed(1)} months</span>
                </div>
              </div>
            </div>
          )}

          {/* Budget Adherence Section */}
          {budgetAdherence !== null && (
            <div className="bg-surface rounded-3xl p-5 border border-border">
              <div className="flex items-center mb-3">
                <Info size={16} className="text-primary mr-2" />
                <h3 className="text-[15px] font-semibold text-text-primary">Budget Adherence</h3>
              </div>
              <p className="text-[13px] text-text-secondary mb-4">
                The percentage of your active budgets that are currently within their planned limit.
              </p>
              <div className="bg-background rounded-2xl p-4 border border-border flex items-center justify-between">
                <span className="text-[13px] text-text-secondary">
                  <strong className="text-text-primary">{underLimitBudgets}</strong> of {trackedBudgets} tracked budgets within plan
                </span>
                <span className="text-[16px] font-bold text-text-primary">{budgetAdherence.toFixed(0)}%</span>
              </div>
            </div>
          )}

          {/* Committed Income Section */}
          {cashFlow.committedIncomeRatio !== null && (
            <div className="bg-surface rounded-3xl p-5 border border-border">
              <div className="flex items-center mb-3">
                <Info size={16} className="text-primary mr-2" />
                <h3 className="text-[15px] font-semibold text-text-primary">Committed Income</h3>
              </div>
              <p className="text-[13px] text-text-secondary mb-4">
                How much of your expected monthly income is already committed to fixed recurring payments and subscriptions.
              </p>
              <div className="bg-background rounded-2xl p-4 border border-border flex items-center justify-between">
                <span className="text-[14px] font-semibold text-text-primary">Committed Ratio</span>
                <span className="text-[18px] font-bold text-text-primary">{cashFlow.committedIncomeRatio.toFixed(0)}%</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </SafeSheetLayout>
  );
}
