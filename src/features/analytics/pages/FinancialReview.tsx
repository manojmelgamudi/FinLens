import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, TrendingUp, TrendingDown, Target, ShieldAlert, Sparkles, ArrowRight, User } from "lucide-react";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { AnalyticsPeriod, getDateRangeForPeriod } from "../utils/periodUtils";
import { generateFinancialReview } from "../utils/reviewEngine";
import { getCurrencyConfig } from "@/src/features/core/utils/utils";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/src/features/core/db/db";

export function FinancialReview() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState<AnalyticsPeriod>("This Month");

  const analytics = useAnalyticsEngine(period);
  const goals = useLiveQuery(() => db.savingsGoals.toArray()) || [];
  const people = useLiveQuery(() => db.people.toArray()) || [];
  
  const report = generateFinancialReview(analytics, goals, people);

  const cyclePeriod = (direction: 'prev' | 'next') => {
    // Basic navigation cycle for demo purposes
    if (period === "This Month" && direction === 'prev') setPeriod("Last Month");
    if (period === "Last Month" && direction === 'next') setPeriod("This Month");
  };

  const renderChangeAmount = (change: { value: number; formatted: string } | null, isExpense = false) => {
    if (!change) return <span className="text-text-secondary">0%</span>;
    
    // For expenses, a negative percentage means spending decreased (which is good)
    let isPositive = change.value > 0;
    if (isExpense) isPositive = change.value < 0;

    return (
      <span className={`text-sm font-medium flex items-center ${isPositive ? 'text-success' : 'text-danger'}`}>
        {isPositive ? <TrendingUp size={14} className="mr-1"/> : <TrendingDown size={14} className="mr-1"/>}
        {change.formatted.replace('+', '').replace('-', '').replace('₹', getCurrencyConfig().symbol)}
      </span>
    );
  };

  const maxTrend = Math.max(...report.trend.months.map(m => m.amount), 1);

  return (
    <AppLayout title="Financial Review" showBackButton>
      
      {/* Sticky Period Header */}
      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur-md border-b border-border pb-3 pt-[calc(env(safe-area-inset-top,0px)+8px)] px-4 mb-4 flex items-center justify-between">
        <button onClick={() => cyclePeriod('prev')} className="p-2 text-text-secondary hover:text-text-primary transition-colors" disabled={period !== 'This Month'}>
          <ChevronLeft size={20} />
        </button>
        <div className="text-center">
          <h2 className="text-lg font-bold text-text-primary uppercase tracking-wider">{report.periodLabel} {report.isPartial && <span className="text-xs text-yellow-600 dark:text-yellow-500 ml-2 bg-yellow-500/10 px-2 py-0.5 rounded-full">MTD</span>}</h2>
        </div>
        <button onClick={() => cyclePeriod('next')} className="p-2 text-text-secondary hover:text-text-primary transition-colors" disabled={period !== 'Last Month'}>
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 fill-mode-forwards px-4">
        
        {/* Overview */}
        <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm">
          <h3 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wider">Overview</h3>
          
          <div className="space-y-5">
            <div className="flex justify-between items-center">
              <span className="text-text-secondary font-medium">Income</span>
              <div className="text-right">
                <span className="text-text-primary font-bold block">{getCurrencyConfig().symbol}{report.overview.income.toLocaleString()}</span>
                {renderChangeAmount(report.overview.incomeChange)}
              </div>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-text-secondary font-medium">Spending</span>
              <div className="text-right">
                <span className="text-text-primary font-bold block">{getCurrencyConfig().symbol}{report.overview.spending.toLocaleString()}</span>
                {renderChangeAmount(report.overview.spendingChange, true)}
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t border-border">
              <span className="text-text-secondary font-medium">Savings</span>
              <div className="text-right">
                <span className="text-success font-bold block">{getCurrencyConfig().symbol}{report.overview.savings.toLocaleString()}</span>
                {renderChangeAmount(report.overview.savingsChange)}
              </div>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-text-secondary font-medium text-sm">Savings Rate</span>
              <span className="text-text-primary font-medium">{report.overview.savingsRate !== null ? report.overview.savingsRate.toFixed(1) : 0}%</span>
            </div>
          </div>
        </section>

        {/* 6-Month Trend */}
        <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm">
          <h3 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wider">6-Month Spending Trend</h3>
          <div className="flex items-end justify-between h-32 mt-4 space-x-2">
            {report.trend.months.map((point, index) => (
              <div key={index} className="flex flex-col items-center flex-1 group">
                <div 
                  className={`w-full max-w-[24px] rounded-t-md transition-all duration-300 ${index === report.trend.months.length - 1 ? 'bg-primary' : 'bg-border group-hover:bg-primary/40'}`}
                  style={{ height: `${(point.amount / maxTrend) * 100}%`, minHeight: '4px' }}
                />
                <span className="text-[10px] text-text-secondary mt-2">{point.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Top Spending */}
        <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm">
          <h3 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wider">Where Your Money Went</h3>
          <div className="space-y-4">
            {report.spendingBreakdown.categories.map((cat, i) => (
              <div key={i} className="flex items-center justify-between cursor-pointer active:opacity-70" onClick={() => navigate('/transactions')}>
                <div className="flex items-center">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center mr-3" style={{ backgroundColor: cat.color + '20', color: cat.color }}>
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                  </div>
                  <div>
                    <h4 className="text-text-primary font-medium">{cat.name}</h4>
                    <p className="text-xs text-text-secondary">{Math.round(cat.percentage)}%</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-text-primary font-medium block">{getCurrencyConfig().symbol}{cat.amount.toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
          <button onClick={() => navigate('/transactions')} className="mt-5 w-full py-3 rounded-xl bg-background border border-border text-text-primary font-medium hover:border-primary/50 transition-colors flex items-center justify-center active:scale-[0.98]">
            View Spending <ArrowRight size={16} className="ml-2" />
          </button>
        </section>

        {/* What Changed */}
        {report.biggestChanges.length > 0 && (
          <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm">
            <h3 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wider">What Changed</h3>
            <div className="space-y-4">
              {report.biggestChanges.map((change, i) => (
                <div key={i} className="flex items-center justify-between">
                  <h4 className="text-text-primary font-medium">{change.name}</h4>
                  <div className="text-right">
                    <span className={`font-medium block ${change.isIncrease ? 'text-danger' : 'text-success'}`}>
                      {change.isIncrease ? '+' : '-'}{getCurrencyConfig().symbol}{change.changeAmount.toLocaleString()}
                    </span>
                    <span className="text-xs text-text-secondary">{change.isIncrease ? '+' : '-'}{Math.round(change.changePercentage)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Budgets & Goals Grid */}
        <div className="grid grid-cols-2 gap-4">
          <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm cursor-pointer active:scale-[0.98] transition-transform" onClick={() => navigate('/budgets')}>
            <h3 className="text-xs font-semibold text-text-secondary mb-2 uppercase tracking-wider">Budgets</h3>
            {report.budgets.overBudgetItems.length > 0 ? (
              <div>
                <span className="text-danger font-bold text-xl block">{report.budgets.overBudgetItems.length} Over</span>
                <p className="text-xs text-text-secondary mt-1">Tap to review</p>
              </div>
            ) : (
              <div>
                <span className="text-success font-bold text-xl block">All On Track</span>
                <p className="text-xs text-text-secondary mt-1">{report.budgets.totalBudgets} active</p>
              </div>
            )}
          </section>

          <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm cursor-pointer active:scale-[0.98] transition-transform" onClick={() => navigate('/analytics/net-worth')}>
            <h3 className="text-xs font-semibold text-text-secondary mb-2 uppercase tracking-wider">Net Worth</h3>
            <span className="text-text-primary font-bold text-xl block">{getCurrencyConfig().symbol}{(report.wealth.netWorth / 100000).toFixed(1)}L</span>
            <span className={`text-xs mt-1 font-medium ${report.wealth.change >= 0 ? 'text-success' : 'text-danger'}`}>
              {report.wealth.change >= 0 ? '+' : ''}{getCurrencyConfig().symbol}{(report.wealth.change / 1000).toFixed(1)}K this month
            </span>
          </section>
        </div>
        
        {/* Goals */}
        {report.goals.length > 0 && (
          <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm">
            <h3 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wider">Goals Progress</h3>
            <div className="space-y-4">
              {report.goals.map((goal, i) => (
                <div key={i}>
                  <div className="flex justify-between items-end mb-2">
                    <span className="text-text-primary font-medium">{goal.name}</span>
                    <span className="text-xs font-medium text-success">+{Math.round(goal.percentage)}%</span>
                  </div>
                  <div className="w-full bg-background border border-border rounded-full h-2 mb-1 overflow-hidden">
                    <div className="bg-success h-2 rounded-full" style={{ width: `${Math.min(goal.percentage, 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Key Changes */}
        {report.keyChanges.length > 0 && (
          <section className="bg-surface p-5 rounded-3xl border border-border shadow-sm">
            <h3 className="text-sm font-semibold text-text-secondary mb-4 uppercase tracking-wider flex items-center">
              <Sparkles size={16} className="text-yellow-600 dark:text-yellow-500 mr-2" /> Key Changes
            </h3>
            <ul className="space-y-3">
              {report.keyChanges.map((change, i) => (
                <li key={i} className="flex items-start">
                  <div className="w-1.5 h-1.5 rounded-full bg-primary mt-2 mr-3 flex-shrink-0" />
                  <span className="text-text-secondary text-sm leading-relaxed">{change}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* AI Call to Action */}
        <button 
          onClick={() => navigate('/ask')}
          className="w-full p-4 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-between group hover:bg-primary/20 transition-all active:scale-[0.98]"
        >
          <div className="flex items-center">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center mr-4">
              <Sparkles className="text-primary" size={20} />
            </div>
            <div className="text-left">
              <h4 className="text-text-primary font-medium">Ask FinLens</h4>
              <p className="text-xs text-text-secondary">Summarize this month</p>
            </div>
          </div>
          <ChevronRight size={20} className="text-primary group-hover:translate-x-1 transition-transform" />
        </button>

      </div>
    </AppLayout>
  );
}
