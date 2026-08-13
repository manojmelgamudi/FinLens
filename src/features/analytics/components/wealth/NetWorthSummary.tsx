import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { useNavigate } from "react-router-dom";
import { ChevronRight } from "lucide-react";

interface NetWorthSummaryProps {
  wealth: WealthAnalyticsResult;
  previousNetWorth?: number; // Optional if no history
}

export function NetWorthSummary({ wealth, previousNetWorth }: NetWorthSummaryProps) {
  const navigate = useNavigate();
  let diff = 0;
  let pct = 0;
  
  if (previousNetWorth && previousNetWorth !== 0) {
    diff = wealth.netWorth - previousNetWorth;
    pct = (diff / previousNetWorth) * 100;
  }

  const isPositive = diff >= 0;

  return (
    <section 
      onClick={() => navigate("/analytics/net-worth")}
      className="bg-surface rounded-3xl p-6 border border-border shadow-sm text-center cursor-pointer active:scale-[0.98] transition-transform hover:bg-surface/80"
    >
      <div className="flex items-center justify-center space-x-1 mb-1">
        <h2 className="text-[14px] font-semibold text-text-secondary">Net Worth</h2>
        <ChevronRight size={14} className="text-text-secondary opacity-50" />
      </div>
      <div className="text-[32px] font-extrabold tracking-tight text-text-primary mb-2">
        {formatCurrency(wealth.netWorth)}
      </div>

      {previousNetWorth !== undefined && previousNetWorth !== 0 && (
        <div className={`text-[14px] font-medium flex items-center justify-center space-x-1 ${isPositive ? 'text-success' : 'text-danger'} mb-6`}>
          <span>{isPositive ? '↑' : '↓'} {formatCurrency(Math.abs(diff))}</span>
          <span className="text-text-tertiary">·</span>
          <span>{isPositive ? '+' : ''}{pct.toFixed(1)}%</span>
        </div>
      )}

      {(!previousNetWorth || previousNetWorth === 0) && (
         <div className="h-6 mb-6"></div> // spacer
      )}

      <div className="border-t border-border pt-5 flex justify-between">
        <div className="flex-1 text-left">
          <div className="text-[13px] font-medium text-text-secondary mb-1">Assets</div>
          <div className="text-[16px] font-bold text-text-primary">{formatCurrency(wealth.totalAssets)}</div>
        </div>
        
        <div className="w-[1px] bg-border mx-4"></div>

        <div className="flex-1 text-right">
          <div className="text-[13px] font-medium text-text-secondary mb-1">Liabilities</div>
          <div className="text-[16px] font-bold text-text-primary">{formatCurrency(wealth.totalLiabilities)}</div>
        </div>
      </div>
    </section>
  );
}
