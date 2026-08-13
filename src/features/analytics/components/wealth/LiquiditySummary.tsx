import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";

interface LiquiditySummaryProps {
  wealth: WealthAnalyticsResult;
}

export function LiquiditySummary({ wealth }: LiquiditySummaryProps) {
  if (wealth.totalAssets === 0) return null;

  const total = wealth.liquidity.highlyLiquid + wealth.liquidity.moderatelyLiquid + wealth.liquidity.illiquid;
  if (total === 0) return null;

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Liquidity</h3>
      
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-primary">Liquid</span>
          <span className="text-[14px] font-bold text-text-primary">{formatCurrency(wealth.liquidity.highlyLiquid)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-primary">Moderately Liquid</span>
          <span className="text-[14px] font-bold text-text-primary">{formatCurrency(wealth.liquidity.moderatelyLiquid)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-primary">Illiquid</span>
          <span className="text-[14px] font-bold text-text-primary">{formatCurrency(wealth.liquidity.illiquid)}</span>
        </div>
      </div>
    </section>
  );
}
