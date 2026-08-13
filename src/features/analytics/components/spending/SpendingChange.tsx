import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { CategorySpend } from "../../utils/spendingAnalytics";
import { TrendingUp, TrendingDown } from "lucide-react";
import { calculatePercentageChange } from "../../utils/periodUtils";

interface SpendingChangeProps {
  categories: CategorySpend[];
  onSelectCategory: (categoryId: string) => void;
}

export function SpendingChange({ categories, onSelectCategory }: SpendingChangeProps) {
  // Find categories with the biggest absolute difference in spending
  const categoriesWithDiff = categories.map(cat => ({
    ...cat,
    diff: cat.amount - cat.previousAmount,
    absDiff: Math.abs(cat.amount - cat.previousAmount)
  })).filter(cat => cat.absDiff > 0);

  if (categoriesWithDiff.length === 0) return null;

  categoriesWithDiff.sort((a, b) => b.absDiff - a.absDiff);
  const topChanges = categoriesWithDiff.slice(0, 3);

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">What's Changed</h3>
      
      <div className="space-y-4">
        {topChanges.map(cat => {
          const isIncrease = cat.diff > 0;
          const pct = calculatePercentageChange(cat.amount, cat.previousAmount);
          
          return (
            <button 
              key={cat.categoryId}
              onClick={() => onSelectCategory(cat.categoryId)}
              className="w-full flex items-center justify-between active:scale-[0.98] transition-transform text-left"
            >
              <div className="flex items-center space-x-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isIncrease ? 'bg-danger/10 text-danger' : 'bg-success/10 text-success'}`}>
                  {isIncrease ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
                </div>
                <span className="text-[14px] font-medium text-text-primary">{cat.name}</span>
              </div>
              <div className="text-right">
                <span className={`block text-[14px] font-bold ${isIncrease ? 'text-danger' : 'text-success'}`}>
                  {isIncrease ? "+" : ""}{formatCurrency(cat.diff)}
                </span>
                {pct && (
                  <span className="text-[12px] font-medium text-text-secondary">
                    {pct.formatted}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
