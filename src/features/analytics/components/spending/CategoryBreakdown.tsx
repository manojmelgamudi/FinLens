import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { ChevronRight } from "lucide-react";
import { CategorySpend } from "../../utils/spendingAnalytics";

interface CategoryBreakdownProps {
  categories: CategorySpend[];
  totalSpending: number;
  onSelectCategory: (categoryId: string) => void;
}

export function CategoryBreakdown({ categories, totalSpending, onSelectCategory }: CategoryBreakdownProps) {
  if (categories.length === 0) return null;

  // Show top 4
  const topCategories = categories.slice(0, 4);

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Categories</h3>
      
      <div className="space-y-4">
        {topCategories.map(cat => {
          const percent = totalSpending > 0 ? (cat.amount / totalSpending) * 100 : 0;
          return (
            <button 
              key={cat.categoryId}
              onClick={() => onSelectCategory(cat.categoryId)}
              className="w-full text-left group active:scale-[0.98] transition-transform"
            >
              <div className="flex justify-between items-end mb-1.5">
                <span className="text-[14px] font-medium text-text-primary group-hover:text-primary transition-colors">{cat.name}</span>
                <div className="flex items-center space-x-2">
                  <span className="text-[14px] font-bold text-text-primary">{formatCurrency(cat.amount)}</span>
                  <span className="text-[12px] font-medium text-text-secondary w-8 text-right">{percent.toFixed(0)}%</span>
                </div>
              </div>
              <div className="w-full h-2.5 bg-background rounded-full overflow-hidden">
                <div className="h-full bg-primary rounded-full" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {categories.length > 4 && (
        <button className="w-full mt-4 pt-3 border-t border-border/50 flex items-center justify-center text-[13px] font-semibold text-primary space-x-1 active:scale-95 transition-transform">
          <span>View All Categories</span>
          <ChevronRight size={14} />
        </button>
      )}
    </section>
  );
}
