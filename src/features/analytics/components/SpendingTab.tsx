import React, { useState } from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { SpendingAnalyticsResult } from "../utils/spendingAnalytics";
import { BudgetAnalyticsResult } from "../utils/budgetAnalytics";
import { Transaction } from "@/src/features/core/types/types";
import { TrendingUp, TrendingDown, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Insight } from "../utils/insightRules";
import { ContextualInsights } from "./ContextualInsights";

// Sub-components
import { SpendingTrend } from "./spending/SpendingTrend";
import { CategoryBreakdown } from "./spending/CategoryBreakdown";
import { SpendingChange } from "./spending/SpendingChange";
import { TopMerchants } from "./spending/TopMerchants";
import { LargestExpenses } from "./spending/LargestExpenses";
import { BudgetPace } from "./spending/BudgetPace";

interface SpendingTabProps {
  spending: SpendingAnalyticsResult;
  budget: BudgetAnalyticsResult;
  transactions: Transaction[];
  insights: Insight[];
}

export function SpendingTab({ spending, budget, transactions, insights }: SpendingTabProps) {
  const navigate = useNavigate();

  const handleTotalClick = () => {
    navigate("/transactions", {
      state: {
        filterType: "Expense",
      },
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Total Spending */}
      <section 
        onClick={handleTotalClick}
        className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4 active:scale-[0.98] transition-transform cursor-pointer"
      >
        <div className="flex flex-col">
          <div className="flex items-center justify-between mb-1">
             <span className="text-[14px] font-semibold text-text-secondary uppercase tracking-wider">Total Spending</span>
             <ChevronRight size={16} className="text-text-secondary opacity-50" />
          </div>
          <div className="flex items-end space-x-3">
            <span className="text-[32px] font-bold text-text-primary tracking-tight">
              {formatCurrency(spending.totalSpending)}
            </span>
            {spending.percentageChange && (
              <span className={`text-[15px] font-bold flex items-center pb-1.5 ${spending.percentageChange.value > 0 ? 'text-danger' : spending.percentageChange.value < 0 ? 'text-success' : 'text-text-secondary'}`}>
                {spending.percentageChange.value > 0 ? <TrendingUp size={16} className="mr-1" /> : spending.percentageChange.value < 0 ? <TrendingDown size={16} className="mr-1" /> : null}
                {spending.percentageChange.formatted}
              </span>
            )}
          </div>
        </div>

        {spending.projectedMonthEndSpend !== null && (
          <div className="bg-primary/5 rounded-2xl p-3 border border-primary/10 flex justify-between items-center">
            <span className="text-[13px] font-medium text-text-secondary">Projected Month-End</span>
            <span className="text-[14px] font-bold text-primary">{formatCurrency(spending.projectedMonthEndSpend)}</span>
          </div>
        )}
      </section>

      <ContextualInsights 
        insights={insights} 
        categories={["SPENDING", "BUDGET"]} 
        title="Spending Insights" 
      />

      {/* Progressive Disclosure Components */}
      <SpendingTrend trendData={spending.trendData} />
      
      <CategoryBreakdown 
        categories={spending.categories} 
        totalSpending={spending.totalSpending} 
        onSelectCategory={(id) => navigate(`/analytics/category/${id}`)}
      />
      
      <SpendingChange 
        categories={spending.categories}
        onSelectCategory={(id) => navigate(`/analytics/category/${id}`)}
      />
      
      <TopMerchants 
        merchants={spending.merchants}
        onSelectMerchant={(name) => navigate(`/analytics/merchant/${name}`)}
      />
      
      <BudgetPace budget={budget} />
      
      <LargestExpenses 
        transactions={spending.largestExpenses}
        onViewAll={() => navigate('/transactions?type=expense')}
        onSelectTransaction={(tx) => navigate("/transactions", { state: { filterType: "Expense", openEntityId: tx.id } })}
      />

    </div>
  );
}
