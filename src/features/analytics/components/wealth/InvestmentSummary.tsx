import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { ChevronRight } from "lucide-react";

interface InvestmentSummaryProps {
  wealth: WealthAnalyticsResult;
  onViewInvestments?: () => void;
}

export function InvestmentSummary({ wealth, onViewInvestments }: InvestmentSummaryProps) {
  if (wealth.investmentPortfolioValue === 0 && wealth.totalInvested === 0) return null;

  const gain = wealth.investmentPortfolioValue - wealth.totalInvested;
  const returnPct = wealth.totalInvested > 0 ? (gain / wealth.totalInvested) * 100 : 0;
  const isPositive = gain >= 0;

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[15px] font-semibold text-text-primary">Investments</h3>
        <span className="text-[16px] font-bold text-text-primary">{formatCurrency(wealth.investmentPortfolioValue)}</span>
      </div>
      
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-secondary">Invested</span>
          <span className="text-[14px] font-medium text-text-primary">{formatCurrency(wealth.totalInvested)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-secondary">Gain</span>
          <div className="text-right">
             <span className={`block text-[14px] font-bold ${isPositive ? 'text-success' : 'text-danger'}`}>
                {isPositive ? '+' : ''}{formatCurrency(gain)}
             </span>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-secondary">Return</span>
          <span className={`text-[14px] font-medium ${isPositive ? 'text-success' : 'text-danger'}`}>
             {isPositive ? '+' : ''}{returnPct.toFixed(1)}%
          </span>
        </div>
      </div>
      
      {onViewInvestments && (
        <button 
          onClick={onViewInvestments}
          className="w-full mt-4 flex items-center justify-center space-x-1 text-[14px] font-semibold text-primary py-2 active:scale-95 transition-transform"
        >
          <span>View Investments</span>
          <ChevronRight size={16} />
        </button>
      )}
    </section>
  );
}
