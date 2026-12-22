import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { BudgetAnalyticsResult } from "../../utils/budgetAnalytics";
import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface BudgetPaceProps {
  budget: BudgetAnalyticsResult;
}

export function BudgetPace({ budget }: BudgetPaceProps) {
  const navigate = useNavigate();

  // Show at most 2 budgets, prioritize over budget or at risk
  const budgetsToShow = [...budget.statuses]
    .sort((a, b) => b.usagePercentage - a.usagePercentage)
    .slice(0, 2);

  if (budgetsToShow.length === 0) return null;

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Budget Pace</h3>
      
      <div className="space-y-4">
        {budgetsToShow.map((b, idx) => (
          <div key={`${b.budget.id || "budget"}-${idx}`} className="w-full text-left">
            <div className="flex justify-between items-end mb-1">
              <span className="text-[14px] font-medium text-text-primary">{b.categoryName}</span>
              <span className="text-[13px] font-medium text-text-secondary">
                {formatCurrency(b.spent)} / {formatCurrency(b.budget.amount)}
              </span>
            </div>
            
            <div className="w-full h-2.5 bg-background rounded-full overflow-hidden mb-2">
              <div 
                className={`h-full rounded-full ${b.usagePercentage > 100 ? 'bg-danger' : b.usagePercentage > 85 ? 'bg-warning' : 'bg-success'}`} 
                style={{ width: `${Math.min(100, Math.max(0, b.usagePercentage))}%` }} 
              />
            </div>
            
            {b.projectedSpend !== null && (
              <div className="flex justify-between items-center text-[12px]">
                <span className="text-text-secondary">At current pace:</span>
                <span className="font-semibold text-text-primary">{formatCurrency(b.projectedSpend)} projected</span>
              </div>
            )}
          </div>
        ))}
      </div>

      <button 
        onClick={() => navigate('/budgets')}
        className="w-full mt-4 pt-3 border-t border-border/50 flex items-center justify-center text-[13px] font-semibold text-primary space-x-1 active:scale-95 transition-transform"
      >
        <span>View Budgets</span>
        <ChevronRight size={14} />
      </button>
    </section>
  );
}
