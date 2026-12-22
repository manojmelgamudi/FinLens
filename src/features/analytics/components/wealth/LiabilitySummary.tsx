import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { ChevronRight } from "lucide-react";

interface LiabilitySummaryProps {
  wealth: WealthAnalyticsResult;
  onViewAll?: () => void;
}

export function LiabilitySummary({ wealth, onViewAll }: LiabilitySummaryProps) {
  if (wealth.liabilitiesBreakdown.length === 0) return null;

  const topLiabilities = wealth.liabilitiesBreakdown.slice(0, 3);

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-[15px] font-semibold text-text-primary">Liabilities</h3>
        <span className="text-[16px] font-bold text-text-primary">{formatCurrency(wealth.totalLiabilities)}</span>
      </div>
      
      <div className="space-y-4">
        {topLiabilities.map((liability, idx) => (
          <div key={`${liability.id || "liability"}-${idx}`} className="flex items-center justify-between">
            <span className="text-[14px] font-medium text-text-secondary">{liability.name}</span>
            <span className="text-[14px] font-medium text-text-primary">{formatCurrency(liability.amount)}</span>
          </div>
        ))}
      </div>
      
      {wealth.liabilitiesBreakdown.length > 3 && onViewAll && (
        <button 
          onClick={onViewAll}
          className="w-full mt-4 flex items-center justify-center space-x-1 text-[14px] font-semibold text-primary py-2 active:scale-95 transition-transform"
        >
          <span>View All</span>
          <ChevronRight size={16} />
        </button>
      )}
    </section>
  );
}
