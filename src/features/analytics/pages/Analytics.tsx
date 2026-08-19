import React, { useState, useEffect } from "react";
import { ChevronLeft, Calendar as CalendarIcon, Sparkles, ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { AnalyticsPeriod } from "../utils/periodUtils";
import { OverviewTab } from "../components/OverviewTab";
import { SpendingTab } from "../components/SpendingTab";
import { CashFlowTab } from "../components/CashFlowTab";
import { WealthTab } from "../components/WealthTab";

import { usePageState } from "@/src/features/core/hooks/usePageState";

const TABS = ["Overview", "Spending", "Cash Flow", "Wealth"] as const;
type TabType = typeof TABS[number];

const PERIODS: AnalyticsPeriod[] = [
  "This Month",
  "Last Month",
  "3 Months",
  "6 Months",
  "This Year"
];

export function Analytics() {
  const navigate = useNavigate();
  const [{ activeTab, period }, setPageState] = usePageState<{
    activeTab: TabType;
    period: AnalyticsPeriod;
  }>({
    activeTab: "Overview",
    period: "This Month",
  });
  const [showPeriodMenu, setShowPeriodMenu] = useState(false);

  const setActiveTab = (tab: TabType) => setPageState({ activeTab: tab });
  const setPeriod = (p: AnalyticsPeriod) => setPageState({ period: p });

  // Use the new deterministic engine
  const analytics = useAnalyticsEngine(period);

  const header = (
    <header className="relative w-full overflow-visible pt-safe-top-16 pb-16 px-5 flex flex-col space-y-4">
      {/* Background Layer */}
      <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 shadow-sm z-0" />

      {/* Top Row: Title */}
      <div className="relative z-10 flex items-center justify-between text-white">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 rounded-full hover:bg-surface/10 transition-colors"
          >
            <ChevronLeft size={26} strokeWidth={2.5} />
          </button>
          <h1 className="text-[28px] font-extrabold tracking-tight">
            Analytics
          </h1>
        </div>
      </div>

      {/* Middle Row: Ask FinLens & Period Selector */}
      <div className="relative z-[60] flex items-center space-x-3 w-full">
        <button
          onClick={() => navigate("/search")}
          className="flex-1 flex items-center justify-center space-x-1.5 bg-surface text-blue-600 px-4 py-2 rounded-full text-[13.5px] font-bold shadow-sm active:scale-95 transition-transform"
        >
          <Sparkles size={16} />
          <span className="whitespace-nowrap">Ask FinLens</span>
        </button>

        {/* Period Selector */}
        <div className="relative flex-1">
          <button 
            onClick={() => setShowPeriodMenu(!showPeriodMenu)}
            className="flex items-center justify-center w-full space-x-2 bg-surface/20 hover:bg-surface/30 backdrop-blur-md px-4 py-2 rounded-2xl text-[14px] font-bold text-white active:scale-[0.98] transition-all border border-white/20"
          >
            <CalendarIcon size={16} strokeWidth={2.5} />
            <span className="whitespace-nowrap">{period}</span>
            <ChevronDown size={14} strokeWidth={3} className="opacity-70 ml-1" />
          </button>

          {showPeriodMenu && (
            <>
              <div 
                className="fixed inset-0 z-40" 
                onClick={() => setShowPeriodMenu(false)}
              />
              <div className="absolute left-0 mt-2 w-full min-w-[12rem] bg-surface border border-border rounded-2xl shadow-xl z-50 overflow-hidden py-2 text-text-primary">
                {PERIODS.map(p => (
                  <button
                    key={p}
                    onClick={() => {
                      setPeriod(p);
                      setShowPeriodMenu(false);
                    }}
                    className={`w-full text-left px-4 py-2 text-[14px] ${period === p ? 'text-blue-600 font-bold bg-blue-50 dark:bg-blue-500/15' : 'text-text-secondary font-medium hover:bg-background'}`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Bottom Row: Tabs */}
      <div className="relative z-50 flex items-center space-x-2 pb-1">
        <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar flex-1 min-w-0 rounded-2xl">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-5 py-2 rounded-2xl text-[14px] font-bold whitespace-nowrap transition-colors flex-shrink-0 ${
                activeTab === tab
                  ? "bg-surface text-blue-600 shadow-md border-0"
                  : "bg-surface/10 text-white/90 border border-white/20 hover:bg-surface/20 backdrop-blur-sm"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>
    </header>
  );

  return (
    <AppLayout header={header} className="px-5 pt-6 no-scrollbar bg-surface rounded-t-[40px] -mt-12 relative z-40 shadow-[0_-8px_30px_rgba(0,0,0,0.08)]">
      
      {activeTab === "Overview" && analytics.spending.totalSpending === 0 && analytics.cashFlow.income === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4 px-4">
          <div className="space-y-1">
            <h3 className="text-[17px] font-bold text-text-primary">Your financial picture will appear here</h3>
            <p className="text-[14px] text-text-secondary">as you add transactions.</p>
          </div>
          <button onClick={() => navigate("/add")} className="mt-2 bg-text-primary text-background px-6 py-2.5 rounded-2xl font-bold text-[14px] active:scale-[0.98] transition-transform">
            Add Transaction
          </button>
        </div>
      ) : (
        <>
          {activeTab === "Overview" && <OverviewTab analytics={analytics} />}
          {activeTab === "Spending" && <SpendingTab spending={analytics.spending} budget={analytics.budget} transactions={analytics.transactions} insights={analytics.insights} />}
          {activeTab === "Cash Flow" && <CashFlowTab cashFlow={analytics.cashFlow} insights={analytics.insights} />}
          {activeTab === "Wealth" && <WealthTab wealth={analytics.wealth} insights={analytics.insights} />}
        </>
      )}

    </AppLayout>
  );
}
