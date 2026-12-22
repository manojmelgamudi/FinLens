import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { ChevronRight } from "lucide-react";

interface InvestmentSummaryProps {
  wealth: WealthAnalyticsResult;
  onViewInvestments?: () => void;
}

export function InvestmentSummary({ wealth, onViewInvestments }: InvestmentSummaryProps) {
  if (wealth.totalInvested === 0 && wealth.investmentAllocation.length === 0) return null;

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[15px] font-semibold text-text-primary">Simple Investments</h3>
        <span className="text-[16px] font-bold text-text-primary">{formatCurrency(wealth.totalInvested)}</span>
      </div>
      
      {wealth.investmentAllocation.length > 0 && (
        <div className="space-y-3">
          {wealth.investmentAllocation.slice(0, 4).map((alloc, idx) => (
            <div key={`${alloc.category || "alloc"}-${idx}`} className="flex items-center justify-between">
              <span className="text-[14px] font-medium text-text-secondary">{alloc.category}</span>
              <span className="text-[14px] font-semibold text-text-primary">{formatCurrency(alloc.amount)}</span>
            </div>
          ))}
        </div>
      )}
      
      {onViewInvestments && (
        <button 
          onClick={onViewInvestments}
          className="w-full mt-4 flex items-center justify-center space-x-1 text-[14px] font-semibold text-primary py-2 active:scale-95 transition-transform"
        >
          <span>View Investment Register</span>
          <ChevronRight size={16} />
        </button>
      )}
    </section>
  );
}
