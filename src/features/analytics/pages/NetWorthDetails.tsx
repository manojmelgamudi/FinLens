import React from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Landmark } from "lucide-react";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { AnalyticsPeriod } from "../utils/periodUtils";
import { formatCurrency, cn } from "@/src/features/core/utils/utils";

export function NetWorthDetails() {
  const navigate = useNavigate();
  const period = (sessionStorage.getItem("analytics_period") as AnalyticsPeriod) || "This Month";
  const analytics = useAnalyticsEngine(period);

  const { current, trend } = analytics.wealth.netWorth;
  const isPositive = trend >= 0;

  const header = (
 <header className="px-5 pb-4 pt-safe-top-32 glass-header sticky top-0 z-20 flex flex-col space-y-4">
      <div className="flex items-center space-x-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 -ml-2 rounded-full hover:bg-surface text-text-secondary transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
        <div className="flex items-center space-x-2 truncate">
          <Landmark size={20} className="text-text-secondary shrink-0" />
          <h1 className="text-[28px] font-bold text-text-primary tracking-tight truncate">
            Net Worth
          </h1>
        </div>
      </div>
    </header>
  );

  return (
    <AppLayout header={header} hideBottomNav className="px-5 py-6">
      <div className="space-y-8">
        
        {/* Header Block */}
        <div className="flex flex-col items-center justify-center space-y-2 py-4">
          <p className="text-[15px] font-bold text-text-secondary uppercase tracking-widest">
            Total Net Worth
          </p>
          <h2 className="text-[40px] font-extrabold text-text-primary tracking-tight">
            {formatCurrency(current)}
          </h2>
          <div className={cn(
            "flex items-center space-x-1.5 px-3 py-1 rounded-full border",
            isPositive ? "bg-financial-income/10 border-financial-income/20 text-financial-income" : "bg-financial-expense/10 border-financial-expense/20 text-financial-expense"
          )}>
            {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            <span className="text-[13px] font-bold">
              {isPositive ? "+" : ""}{trend.toFixed(1)}%
            </span>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4">
          <div className="glass-card rounded-[24px] p-5 flex flex-col items-center text-center space-y-1">
             <span className="text-[13px] font-bold text-text-secondary uppercase tracking-wider">Total Assets</span>
             <span className="text-[24px] font-bold text-text-primary">{formatCurrency(analytics.wealth.totalAssets)}</span>
          </div>
          <div className="glass-card rounded-[24px] p-5 flex flex-col items-center text-center space-y-1">
             <span className="text-[13px] font-bold text-text-secondary uppercase tracking-wider">Total Debts</span>
             <span className="text-[24px] font-bold text-text-primary">{formatCurrency(analytics.wealth.totalLiabilities)}</span>
          </div>
        </div>

        {/* Asset Breakdown */}
        {analytics.wealth.assetAllocation.length > 0 && (
          <section className="space-y-4">
            <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest ml-2">
              Assets Breakdown
            </h3>
            <div className="glass-card rounded-[24px] p-2 space-y-1">
              {analytics.wealth.assetAllocation.map((asset, idx) => (
                <div
                  key={`${asset.category}-${idx}`}
                  className="w-full flex items-center justify-between p-4 rounded-2xl bg-surface/50 text-left"
                >
                  <div className="flex-1 mr-3">
                    <p className="font-semibold text-text-primary text-[15px]">
                      {asset.category}
                    </p>
                    <p className="text-[13px] text-text-secondary mt-0.5">
                      {asset.percentage.toFixed(1)}% of assets
                    </p>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="font-bold text-text-primary">
                      {formatCurrency(asset.value)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        
        {/* Debts Breakdown */}
        {analytics.wealth.debts.length > 0 && (
          <section className="space-y-4">
            <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest ml-2">
              Liabilities
            </h3>
            <div className="glass-card rounded-[24px] p-2 space-y-1">
              {analytics.wealth.debts.map((debt, idx) => (
                <div
                  key={`${debt.name}-${idx}`}
                  className="w-full flex items-center justify-between p-4 rounded-2xl bg-surface/50 text-left"
                >
                  <div className="flex-1 mr-3">
                    <p className="font-semibold text-text-primary text-[15px]">
                      {debt.name}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="font-bold text-text-primary">
                      {formatCurrency(debt.amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      </div>
    </AppLayout>
  );
}
