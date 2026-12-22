import React, { useState, useMemo } from "react";
import { Calendar as CalendarIcon, ChevronDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { AnalyticsPeriod } from "../utils/periodUtils";
import { OverviewTab } from "../components/OverviewTab";
import { SpendingTab } from "../components/SpendingTab";
import { CashFlowTab } from "../components/CashFlowTab";
import { WealthTab } from "../components/WealthTab";
import { usePageState } from "@/src/features/core/hooks/usePageState";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

const TABS = ["Overview", "Spending", "Cash Flow", "Wealth"] as const;
type TabType = typeof TABS[number];

const PERIODS: AnalyticsPeriod[] = [
  "This Month",
  "Last Month",
  "3 Months",
  "6 Months",
  "This Year",
  "Custom",
];

export function Analytics() {
  const navigate = useNavigate();
  const todayYmd = DateUtils.todayCalendarDate();
  const monthStartYmd = `${todayYmd.slice(0, 7)}-01`;

  const [{ activeTab, period, customStart, customEnd }, setPageState] = usePageState<{
    activeTab: TabType;
    period: AnalyticsPeriod;
    customStart: string;
    customEnd: string;
  }>({
    activeTab: "Overview",
    period: "This Month",
    customStart: monthStartYmd,
    customEnd: todayYmd,
  });
  const [showPeriodMenu, setShowPeriodMenu] = useState(false);

  const setActiveTab = (tab: TabType) => setPageState({ activeTab: tab });
  const setPeriod = (p: AnalyticsPeriod) => {
    setPageState({ period: p });
    setShowPeriodMenu(false);
  };

  const customRange = useMemo(() => {
    if (period !== "Custom") return undefined;
    const [sy, sm, sd] = (customStart || monthStartYmd).split("-").map(Number);
    const [ey, em, ed] = (customEnd || todayYmd).split("-").map(Number);
    const start = new Date(sy, (sm || 1) - 1, sd || 1, 0, 0, 0, 0);
    const end = new Date(ey, (em || 1) - 1, ed || 1, 23, 59, 59, 999);
    if (start > end) return { start: end, end: start };
    return { start, end };
  }, [period, customStart, customEnd, monthStartYmd, todayYmd]);

  const analytics = useAnalyticsEngine(period, customRange);

  const header = (
    <header className="relative w-full overflow-visible pt-safe-top-8 pb-16 px-5 flex flex-col space-y-4">
      <div className="absolute inset-0 bg-gradient-to-br from-blue-600 via-cyan-500 to-emerald-400 shadow-sm z-0" />

      {/* Top Row: Title & Period Selector */}
      <div className="relative z-[70] flex items-center justify-between text-white">
        <h1 className="text-[28px] font-extrabold tracking-tight">
          Analytics
        </h1>

        <div className="relative">
          <button
            type="button"
            onClick={() => setShowPeriodMenu((v) => !v)}
            className="flex items-center space-x-1.5 bg-white/20 hover:bg-white/30 backdrop-blur-md px-3.5 py-1.5 rounded-full text-[13px] font-semibold border border-white/25 transition-colors"
          >
            <CalendarIcon size={14} />
            <span>{period}</span>
            <ChevronDown size={14} />
          </button>

          {showPeriodMenu && (
            <div className="absolute right-0 mt-2 w-44 bg-surface text-text-primary rounded-2xl shadow-xl border border-border py-1.5 z-50">
              {PERIODS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`w-full text-left px-4 py-2 text-[13px] font-medium hover:bg-black/5 dark:hover:bg-white/5 ${
                    period === p ? "text-primary font-bold" : "text-text-primary"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Optional Custom Date Range Strip */}
      {period === "Custom" && (
        <div className="relative z-20 flex items-center gap-2 bg-white/15 backdrop-blur-md rounded-2xl p-2.5 border border-white/20 text-white">
          <div className="flex-1">
            <label className="block text-[10px] uppercase font-bold text-white/80 mb-0.5">
              From
            </label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setPageState({ customStart: e.target.value })}
              className="w-full bg-white/15 rounded-lg px-2 py-1 text-[12px] font-semibold text-white outline-none"
            />
          </div>
          <div className="flex-1">
            <label className="block text-[10px] uppercase font-bold text-white/80 mb-0.5">
              To
            </label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setPageState({ customEnd: e.target.value })}
              className="w-full bg-white/15 rounded-lg px-2 py-1 text-[12px] font-semibold text-white outline-none"
            />
          </div>
        </div>
      )}

      {/* Bottom Row: Tabs */}
      <div className="relative z-[60] flex items-center space-x-2 mb-1 overflow-x-auto no-scrollbar w-full rounded-full">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`relative flex items-center justify-center h-[36px] px-4 rounded-full text-[13px] tracking-wide transition-all duration-100 ease-out active:scale-[0.96] whitespace-nowrap flex-shrink-0 ${
              activeTab === tab
                ? "bg-white/30 dark:bg-white/20 text-black dark:text-white font-bold shadow-sm border-none"
                : "bg-white/20 dark:bg-black/20 text-white/90 hover:text-white hover:bg-white/30 dark:hover:bg-white/10 backdrop-blur-md font-medium border border-transparent dark:border-white/10"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>
    </header>
  );

  return (
    <AppLayout header={header} className="px-5 pt-6 no-scrollbar bg-surface rounded-t-[40px] -mt-12 relative z-40 shadow-[0_-8px_30px_rgba(0,0,0,0.08)]">
      
      {activeTab === "Overview" && analytics.spending.totalSpending === 0 && analytics.cashFlow.income === 0 && analytics.cashFlow.projectedExpenses === 0 ? (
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
          {activeTab === "Cash Flow" && <CashFlowTab cashFlow={analytics.cashFlow} />}
          {activeTab === "Wealth" && <WealthTab wealth={analytics.wealth} />}
        </>
      )}

    </AppLayout>
  );
}
