import React from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, Tooltip } from "recharts";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Insight } from "../utils/insightRules";
import { CashFlowAnalyticsResult } from "../utils/cashFlowAnalytics";
import { BudgetAnalyticsResult } from "../utils/budgetAnalytics";
import { SpendingAnalyticsResult } from "../utils/spendingAnalytics";
import { WealthAnalyticsResult } from "../utils/wealthAnalytics";
import { ForecastAnalyticsResult } from "../utils/forecastEngine";
import { AlertCircle, CheckCircle, Info, ChevronRight, TrendingUp, TrendingDown, ArrowRight, CalendarDays, Sparkles } from "lucide-react";
import { FinancialHealthSummary } from "./overview/FinancialHealthSummary";
import { FinancialHealthSheet } from "./overview/FinancialHealthSheet";
import { useNavigate } from "react-router-dom";

interface OverviewTabProps {
  analytics: {
    spending: SpendingAnalyticsResult;
    cashFlow: CashFlowAnalyticsResult;
    budget: BudgetAnalyticsResult;
    wealth: WealthAnalyticsResult;
    forecast: ForecastAnalyticsResult;
    insights: Insight[];
  };
}

export function OverviewTab({ analytics }: OverviewTabProps) {
  const { cashFlow, spending, budget, wealth, forecast, insights } = analytics;
  const navigate = useNavigate();
  const [isHealthSheetOpen, setIsHealthSheetOpen] = React.useState(false);
  
  // Safe values
  const hasHistory = cashFlow.netCashFlowChange !== null;
  const isPositiveChange = hasHistory && cashFlow.netCashFlowChange!.value >= 0;

  return (
    <div className="space-y-6">
      {/* 1. Primary Snapshot */}
      <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-5">
        <div className="flex flex-col items-center text-center">
          <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Net Cash Flow</span>
          <span className={`text-[36px] font-bold tracking-tight ${cashFlow.netCashFlow >= 0 ? 'text-success' : 'text-danger'}`}>
            {cashFlow.netCashFlow > 0 ? "+" : ""}{formatCurrency(cashFlow.netCashFlow)}
          </span>
          
          <div className="mt-2 h-6 flex items-center justify-center">
            {hasHistory ? (
              <span className={`text-[14px] font-bold flex items-center ${isPositiveChange ? 'text-success' : 'text-danger'}`}>
                {isPositiveChange ? <TrendingUp size={16} className="mr-1" /> : <TrendingDown size={16} className="mr-1" />}
                {cashFlow.netCashFlowChange?.formatted} <span className="text-text-secondary font-medium ml-1">vs previous period</span>
              </span>
            ) : (
              <span className="text-[14px] font-medium text-text-secondary">Not enough history</span>
            )}
          </div>
        </div>

        <div className="w-full h-px bg-border/50"></div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <span className="text-[12px] font-medium text-text-secondary block mb-1">Income</span>
            <span className="text-[15px] font-bold text-text-primary">{formatCurrency(cashFlow.income)}</span>
          </div>
          <div>
            <span className="text-[12px] font-medium text-text-secondary block mb-1">Spent</span>
            <span className="text-[15px] font-bold text-text-primary">{formatCurrency(cashFlow.expenses)}</span>
          </div>
          <div>
            <span className="text-[12px] font-medium text-text-secondary block mb-1">Saved</span>
            <span className="text-[15px] font-bold text-success">{formatCurrency(cashFlow.saved)}</span>
          </div>
        </div>

        <div className="bg-background rounded-2xl p-4 border border-border flex items-center justify-between">
          <span className="text-[13px] font-semibold text-text-secondary">Savings Rate</span>
          <span className="text-[16px] font-bold text-primary">
            {cashFlow.savingsRate !== null ? `${cashFlow.savingsRate.toFixed(1)}%` : 'Not available'}
          </span>
        </div>
      </section>

      {/* 2. Cash Flow Trend */}
      {spending.trendData.length > 0 && (
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
          <h3 className="text-[15px] font-semibold text-text-primary mb-4">Cash Flow Trend</h3>
          <div className="h-[180px] -ml-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={spending.trendData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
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
                  contentStyle={{ backgroundColor: 'var(--color-surface)', borderRadius: '12px', border: '1px solid var(--color-border)', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', padding: '8px 12px' }}
                  itemStyle={{ color: 'var(--color-text-primary)', fontWeight: 'bold', fontSize: '13px' }}
                  labelStyle={{ color: 'var(--color-text-secondary)', marginBottom: '4px', fontSize: '11px', fontWeight: '500' }}
                  formatter={(value: number) => formatCurrency(value)}
                />
                <Area 
                  type="monotone" 
                  dataKey="amount" 
                  name="Spent"
                  stroke="#ef4444" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorSpend)" 
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* 3. Financial Health */}
      <FinancialHealthSummary 
        cashFlow={cashFlow}
        budget={budget}
        wealth={wealth}
        onViewDetails={() => setIsHealthSheetOpen(true)}
      />

      <FinancialHealthSheet 
        isOpen={isHealthSheetOpen}
        onClose={() => setIsHealthSheetOpen(false)}
        cashFlow={cashFlow}
        budget={budget}
        wealth={wealth}
      />

      {/* 4. Insights */}
      {insights.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-text-primary px-1">Insights</h3>
          {insights.slice(0, 3).map(insight => (
            <button 
              key={insight.id} 
              onClick={() => insight.action && navigate(insight.action)}
              className="w-full text-left bg-surface rounded-2xl p-4 border border-border shadow-sm flex items-center active:scale-[0.98] transition-transform"
            >
              <div className="flex-1 flex items-start space-x-3">
                <div className="mt-0.5 flex-shrink-0">
                  {insight.type === 'positive' && <CheckCircle className="text-success" size={18} />}
                  {insight.type === 'negative' && <AlertCircle className="text-danger" size={18} />}
                  {insight.type === 'warning' && <AlertCircle className="text-warning" size={18} />}
                  {insight.type === 'neutral' && <Info className="text-primary" size={18} />}
                </div>
                <div className="pr-2">
                  <h4 className="text-[14px] font-bold text-text-primary">{insight.title}</h4>
                  <p className="text-[13px] text-text-secondary mt-0.5 leading-relaxed">{insight.description}</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-text-tertiary flex-shrink-0" />
            </button>
          ))}
        </section>
      )}

      {/* 4. Next 7 Days */}
      <section className="space-y-3">
        <h3 className="text-[15px] font-semibold text-text-primary px-1">Next 7 Days</h3>
        <div className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4">
          <div className="flex justify-between items-center text-[14px]">
            <span className="font-medium text-text-secondary">Incoming</span>
            <span className="font-bold text-success">+{formatCurrency(cashFlow.upcoming7Days.incoming)}</span>
          </div>
          <div className="flex justify-between items-center text-[14px]">
            <span className="font-medium text-text-secondary">Payments</span>
            <span className="font-bold text-danger">-{formatCurrency(cashFlow.upcoming7Days.payments)}</span>
          </div>
          
          <div className="w-full h-px bg-border/50"></div>
          
          <div className="flex justify-between items-center">
            <span className="text-[14px] font-semibold text-text-primary">Expected Net</span>
            <span className={`text-[16px] font-bold ${cashFlow.upcoming7Days.net >= 0 ? 'text-success' : 'text-danger'}`}>
              {cashFlow.upcoming7Days.net > 0 ? "+" : ""}{formatCurrency(cashFlow.upcoming7Days.net)}
            </span>
          </div>

          {/* Quick list of items */}
          {cashFlow.upcoming7Days.events.length > 0 && (
            <div className="pt-3 mt-3 border-t border-border/50 space-y-3">
              {cashFlow.upcoming7Days.events.slice(0, 3).map(payment => (
                <div key={payment.id} className="flex justify-between items-center text-[13px]">
                  <div className="flex flex-col">
                    <span className="font-medium text-text-primary">{payment.name}</span>
                    <span className="text-[11px] text-text-secondary">{new Date(payment.dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  </div>
                  <span className={`font-semibold ${payment.amount >= 0 ? 'text-success' : 'text-danger'}`}>
                     {payment.amount > 0 ? '+' : ''}{formatCurrency(payment.amount)}
                  </span>
                </div>
              ))}
              <button 
                onClick={() => navigate('/calendar')}
                className="w-full pt-2 flex items-center justify-center text-[13px] font-semibold text-primary space-x-1"
              >
                <span>View All in Calendar</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 5. Financial Outlook (Next 30 Days Forecast) */}
      {forecast && (
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-text-primary px-1">Financial Outlook (30 Days)</h3>
          <div className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4">
            <div className="flex justify-between items-center text-[14px]">
              <span className="font-medium text-text-secondary">Expected Income</span>
              <span className="font-bold text-success">+{formatCurrency(forecast.outlook30.totalIncome)}</span>
            </div>
            <div className="flex justify-between items-center text-[14px]">
              <span className="font-medium text-text-secondary">Scheduled Bills</span>
              <span className="font-bold text-danger">-{formatCurrency(forecast.outlook30.totalScheduledExpenses)}</span>
            </div>
            <div className="flex justify-between items-center text-[14px]">
              <span className="font-medium text-text-secondary">Projected Variable</span>
              <span className="font-bold text-danger">-{formatCurrency(forecast.outlook30.totalProjectedVariable)}</span>
            </div>
            
            <div className="w-full h-px bg-border/50"></div>
            
            <div className="flex justify-between items-center">
              <span className="text-[14px] font-semibold text-text-primary">Projected Net</span>
              <span className={`text-[16px] font-bold ${forecast.outlook30.totalProjectedNet >= 0 ? 'text-success' : 'text-danger'}`}>
                {forecast.outlook30.totalProjectedNet > 0 ? "+" : ""}{formatCurrency(forecast.outlook30.totalProjectedNet)}
              </span>
            </div>

            <button 
              onClick={() => navigate('/analytics/outlook')}
              className="w-full mt-2 bg-text-primary text-background px-6 py-2.5 rounded-2xl font-bold text-[14px] active:scale-[0.98] transition-transform flex items-center justify-center space-x-1"
            >
              <CalendarDays size={16} />
              <span>View Full Forecast</span>
            </button>
          </div>
        </section>
      )}

      {/* 6. Financial Review Link */}
      <section className="pt-2">
        <button 
          onClick={() => navigate('/analytics/review')}
          className="w-full bg-[#1A1A24] border border-[#2A2A35] rounded-3xl p-5 flex items-center justify-between group hover:bg-[#20202A] transition-colors"
        >
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Sparkles size={20} />
            </div>
            <div className="text-left">
              <h3 className="text-[15px] font-semibold text-white">Financial Review</h3>
              <p className="text-[13px] text-white/70">Explore advanced trends & reports</p>
            </div>
          </div>
          <ChevronRight size={20} className="text-white/50 group-hover:translate-x-1 transition-transform" />
        </button>
      </section>

    </div>
  );
}
