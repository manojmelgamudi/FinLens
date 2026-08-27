import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, TrendingUp, TrendingDown, Clock, CalendarDays, Wallet, Calendar } from "lucide-react";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip } from "recharts";

type Horizon = "30" | "60" | "90";

export function FinancialOutlook() {
  const navigate = useNavigate();
  const [horizon, setHorizon] = useState<Horizon>("30");
  
  // Use "This Month" just to drive the base analytics, forecast uses its own horizons
  const analytics = useAnalyticsEngine("This Month");
  const { forecast } = analytics;
  
  if (!forecast) return null;

  const currentHorizonData = 
    horizon === "30" ? forecast.outlook30 :
    horizon === "60" ? forecast.outlook60 :
    forecast.outlook90;

  const {
    totalIncome,
    totalScheduledExpenses,
    totalProjectedVariable,
    totalProjectedNet,
    events,
    lowestBalance,
    hasShortfallRisk
  } = currentHorizonData;

  // Build chart data
  let currentBal = 0; // We chart the net change over the horizon
  const chartData = events.map(e => {
    currentBal += e.amount;
    return {
      dateStr: e.dateStr,
      label: new Date(e.dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      balanceChange: currentBal
    };
  });
  
  // Group events by type for summary
  const groupedEvents = events.reduce((acc, curr) => {
    const key = curr.amount > 0 ? 'income' : 'expense';
    if (!acc[key]) acc[key] = [];
    acc[key].push(curr);
    return acc;
  }, {} as Record<string, typeof events>);

  const header = (
 <header className="px-5 pb-4 pt-safe-top-32 glass-header sticky top-0 z-20 space-y-4">
      <div className="flex justify-between items-center w-full">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 -ml-2 rounded-full hover:bg-surface text-text-secondary transition-colors"
          >
            <ChevronLeft size={24} />
          </button>
          <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
            Outlook
          </h1>
        </div>
        <div className="flex space-x-2">
          <button 
            onClick={() => navigate('/calendar')}
            className="p-2 bg-surface hover:bg-surface-hover text-text-secondary rounded-xl transition-colors border border-border"
          >
            <Calendar size={20} />
          </button>
          <button 
            onClick={() => navigate('/analytics/what-if')}
            className="px-4 py-2 bg-primary/10 text-primary font-bold text-[14px] rounded-xl flex items-center space-x-1"
          >
            <span>What If?</span>
          </button>
        </div>
      </div>
      
      {/* Horizon Toggles */}
      <div className="flex bg-surface p-1 rounded-2xl border border-border">
        {(["30", "60", "90"] as Horizon[]).map(h => (
          <button
            key={h}
            onClick={() => setHorizon(h)}
            className={`flex-1 py-2 text-[14px] font-bold rounded-xl transition-colors ${horizon === h ? 'bg-background text-primary shadow-sm' : 'text-text-secondary'}`}
          >
            {h} Days
          </button>
        ))}
      </div>
    </header>
  );

  return (
    <AppLayout header={header} hideBottomNav className="px-5 py-6 space-y-6 no-scrollbar">
      
      {/* 1. Top Summary */}
      <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm flex flex-col items-center">
        <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Projected Net ({horizon}d)</span>
        <span className={`text-[36px] font-bold tracking-tight ${totalProjectedNet >= 0 ? 'text-success' : 'text-danger'}`}>
          {totalProjectedNet > 0 ? "+" : ""}{formatCurrency(totalProjectedNet)}
        </span>
        
        {hasShortfallRisk && (
          <div className="mt-3 bg-danger/10 text-danger px-3 py-1.5 rounded-full text-[13px] font-bold flex items-center space-x-1.5">
            <TrendingDown size={14} />
            <span>Shortfall risk detected in this period</span>
          </div>
        )}
      </section>

      {/* 2. Mini Chart (Net Flow trajectory) */}
      {chartData.length > 0 && (
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
          <h3 className="text-[15px] font-semibold text-text-primary mb-4">Cash Flow Trajectory</h3>
          <div className="h-[140px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorTrajectory" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={totalProjectedNet >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0.2}/>
                    <stop offset="95%" stopColor={totalProjectedNet >= 0 ? "#10b981" : "#ef4444"} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis 
                  dataKey="label" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 11, fill: '#9ca3af' }} 
                  dy={10} 
                  minTickGap={20}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'var(--color-surface)', borderRadius: '12px', border: '1px solid var(--color-border)' }}
                  itemStyle={{ color: 'var(--color-text-primary)', fontWeight: 'bold' }}
                  labelStyle={{ color: 'var(--color-text-secondary)', marginBottom: '4px' }}
                  formatter={(value: number) => formatCurrency(value)}
                />
                <Area 
                  type="monotone" 
                  dataKey="balanceChange" 
                  stroke={totalProjectedNet >= 0 ? "#10b981" : "#ef4444"} 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorTrajectory)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* 3. Expected Income & Expenses Summary */}
      <section className="grid grid-cols-2 gap-3">
        <div className="bg-success/5 border border-success/20 rounded-3xl p-4">
          <span className="text-[13px] font-semibold text-success block mb-1">Money In</span>
          <span className="text-[20px] font-bold text-success">+{formatCurrency(totalIncome)}</span>
        </div>
        <div className="bg-danger/5 border border-danger/20 rounded-3xl p-4">
          <span className="text-[13px] font-semibold text-danger block mb-1">Money Out</span>
          <span className="text-[20px] font-bold text-danger">-{formatCurrency(totalScheduledExpenses + totalProjectedVariable)}</span>
        </div>
      </section>

      {/* 4. Month-End Budgets */}
      {forecast.budgetForecasts.length > 0 && horizon === "30" && (
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4">
          <h3 className="text-[15px] font-semibold text-text-primary">End of Month Budgets</h3>
          <div className="space-y-3">
            {forecast.budgetForecasts.map(b => (
              <div key={b.budgetId} className="flex flex-col space-y-1">
                <div className="flex justify-between items-center text-[13px]">
                  <span className="font-medium text-text-primary">{b.name}</span>
                  <span className={`font-bold ${b.isProjectedToOverspend ? 'text-danger' : 'text-text-primary'}`}>
                    {formatCurrency(b.projectedMonthEndSpend)} / {formatCurrency(b.budgetAmount)}
                  </span>
                </div>
                {/* Progress bar */}
                <div className="w-full h-1.5 bg-background rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full ${b.isProjectedToOverspend ? 'bg-danger' : 'bg-primary'}`} 
                    style={{ width: `${Math.min(100, (b.projectedMonthEndSpend / b.budgetAmount) * 100)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Chronological Ledger */}
      <section className="space-y-3">
        <h3 className="text-[15px] font-semibold text-text-primary px-1 flex items-center space-x-1.5">
          <CalendarDays size={16} className="text-text-secondary" />
          <span>Chronological Ledger</span>
        </h3>
        
        <div className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4">
          {events.length === 0 ? (
            <div className="text-center text-[14px] text-text-secondary py-4">No events projected for this period.</div>
          ) : (
            <div className="space-y-3">
              {events.map((e, idx) => (
                <div key={e.id + idx} className="flex justify-between items-center group">
                  <div className="flex flex-col">
                    <span className="text-[13px] font-semibold text-text-primary flex items-center">
                      {e.name}
                      {e.type === 'projected' && <Clock size={12} className="ml-1.5 text-text-secondary" />}
                    </span>
                    <span className="text-[11px] text-text-secondary font-medium">
                      {new Date(e.dateStr).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <span className={`text-[14px] font-bold ${e.amount >= 0 ? 'text-success' : 'text-text-primary'}`}>
                    {e.amount > 0 ? '+' : ''}{formatCurrency(e.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

    </AppLayout>
  );
}
