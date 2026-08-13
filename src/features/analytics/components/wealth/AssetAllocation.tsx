import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { ChevronRight } from "lucide-react";

interface AssetAllocationProps {
  wealth: WealthAnalyticsResult;
  onViewAll?: () => void;
}

const ALLOCATION_COLORS = [
  "bg-primary",
  "bg-blue-500",
  "bg-purple-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-rose-500",
  "bg-text-tertiary",
];

export function AssetAllocation({ wealth, onViewAll }: AssetAllocationProps) {
  if (wealth.totalAssets === 0) return null;

  // Build complete asset allocation
  const allocation = [...wealth.investmentAllocation];
  
  const accountAssets = wealth.totalAssets - wealth.investmentPortfolioValue - wealth.people.youAreOwed;
  if (accountAssets > 0) {
    allocation.push({
      category: "Cash & Bank",
      amount: accountAssets,
      percentage: (accountAssets / wealth.totalAssets) * 100
    });
  }

  if (wealth.people.youAreOwed > 0) {
    allocation.push({
      category: "Receivables",
      amount: wealth.people.youAreOwed,
      percentage: (wealth.people.youAreOwed / wealth.totalAssets) * 100
    });
  }

  // Re-sort to get the correct order
  allocation.sort((a, b) => b.amount - a.amount);
  
  // Recalculate true percentage based on totalAssets (instead of just investmentPortfolioValue)
  const fullAllocation = allocation.map(a => ({
    ...a,
    percentage: (a.amount / wealth.totalAssets) * 100
  }));

  const topCategories = fullAllocation.slice(0, 5);

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Where Your Wealth Is</h3>
      
      {/* Proportional Bar */}
      <div className="flex h-3 w-full rounded-full overflow-hidden mb-6 bg-background">
        {fullAllocation.map((item, i) => (
          <div 
            key={item.category}
            style={{ width: `${item.percentage}%` }}
            className={`${ALLOCATION_COLORS[i % ALLOCATION_COLORS.length]}`}
          />
        ))}
      </div>

      <div className="space-y-4 mb-4">
        {topCategories.map((item, i) => (
          <div key={item.category} className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className={`w-3 h-3 rounded-full ${ALLOCATION_COLORS[i % ALLOCATION_COLORS.length]}`} />
              <span className="text-[14px] font-medium text-text-primary">{item.category}</span>
            </div>
            <div className="flex items-center space-x-3">
              <span className="text-[14px] font-medium text-text-secondary">{formatCurrency(item.amount)}</span>
              <span className="text-[13px] font-bold text-text-primary w-10 text-right">{Math.round(item.percentage)}%</span>
            </div>
          </div>
        ))}
      </div>
      
      {onViewAll && (
        <button 
          onClick={onViewAll}
          className="w-full mt-2 flex items-center justify-center space-x-1 text-[14px] font-semibold text-primary py-2 active:scale-95 transition-transform"
        >
          <span>View All</span>
          <ChevronRight size={16} />
        </button>
      )}
    </section>
  );
}
