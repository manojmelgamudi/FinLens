import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { CashFlowAnalyticsResult } from "../utils/cashFlowAnalytics";
import { ArrowRight, Activity, CalendarDays } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { MetricExplanationSheet } from "./MetricExplanationSheet";

interface CashFlowTabProps {
  cashFlow: CashFlowAnalyticsResult;
}

export function CashFlowTab({ cashFlow }: CashFlowTabProps) {
  const navigate = useNavigate();
  const [showSavingsInfo, setShowSavingsInfo] = React.useState(false);

  return (
    <div className="space-y-6">
      {/* Actual Cash Flow Snapshot */}
      <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[14px] font-semibold text-text-secondary uppercase tracking-wider">Actual Net Cash Flow</span>
          <span className="text-[11px] font-medium text-text-tertiary">Transactions + Paid Recurring</span>
        </div>
        <div className="flex items-end space-x-3 mb-6">
          <span className={`text-[32px] font-bold ${cashFlow.netCashFlow > 0 ? 'text-success' : cashFlow.netCashFlow < 0 ? 'text-danger' : 'text-text-primary'}`}>
            {cashFlow.netCashFlow > 0 ? "+" : ""}{formatCurrency(cashFlow.netCashFlow)}
          </span>
          {cashFlow.netCashFlowChange && (
            <span className="text-[15px] font-bold text-text-secondary pb-1.5">
              {cashFlow.netCashFlowChange.formatted} vs prior
            </span>
          )}
        </div>

        <div className="flex items-center space-x-2 w-full h-3 rounded-full overflow-hidden mb-3">
          <div className="h-full bg-success" style={{ width: `${(cashFlow.income / (cashFlow.income + cashFlow.expenses || 1)) * 100}%` }}></div>
          <div className="h-full bg-danger" style={{ width: `${(cashFlow.expenses / (cashFlow.income + cashFlow.expenses || 1)) * 100}%` }}></div>
        </div>
        
        <div className="flex justify-between text-[13px] font-semibold">
          <button onClick={() => navigate("/transactions", { state: { filterType: "Income" } })} className="text-success hover:opacity-80 active:scale-95 transition-all p-1 -ml-1">
            In: {formatCurrency(cashFlow.income)}
          </button>
          <button onClick={() => navigate("/transactions", { state: { filterType: "Expense" } })} className="text-danger hover:opacity-80 active:scale-95 transition-all p-1 -mr-1">
            Out: {formatCurrency(cashFlow.expenses)}
          </button>
        </div>
      </section>

      {/* Projected Recurring Obligations (Separate from Actual Cash Flow) & Savings Rate */}
      <div className="grid grid-cols-2 gap-4">
        <section
          onClick={() => navigate("/recurring")}
          className="bg-surface rounded-3xl p-4 border border-border shadow-sm flex flex-col justify-between cursor-pointer active:scale-[0.98] transition-transform"
        >
          <span className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-2 block">Projected Bills</span>
          <span className="text-[20px] font-bold text-text-primary">
            {formatCurrency(cashFlow.projectedExpenses)}
          </span>
          <span className="text-[11px] text-text-secondary mt-1">
            {cashFlow.overdueExpenses > 0
              ? `${formatCurrency(cashFlow.overdueExpenses)} overdue`
              : "Unpaid recurring in period"}
          </span>
        </section>

        <section 
          onClick={() => cashFlow.savingsRate !== null && setShowSavingsInfo(true)}
          className={`bg-surface rounded-3xl p-4 border border-border shadow-sm flex flex-col justify-between ${cashFlow.savingsRate !== null ? 'cursor-pointer active:scale-[0.98] transition-transform hover:bg-surface/80' : ''}`}
        >
          <span className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-2 block">Savings Rate</span>
          <span className="text-[20px] font-bold text-text-primary">
            {cashFlow.savingsRate !== null ? `${cashFlow.savingsRate.toFixed(1)}%` : "N/A"}
          </span>
          <span className="text-[11px] text-text-secondary mt-1">Actual net / income</span>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Income Analytics */}
        <section className="bg-surface rounded-3xl p-4 border border-border shadow-sm">
          <span className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-3 block">Income Avg</span>
          <span className="text-[16px] font-bold text-text-primary">
            {cashFlow.averageMonthlyIncome ? formatCurrency(cashFlow.averageMonthlyIncome) : "N/A"}
          </span>
          <span className="text-[11px] text-text-secondary block mt-1">6-month average</span>
        </section>

        {/* Subscriptions */}
        <section 
          onClick={() => navigate("/recurring")}
          className="bg-surface rounded-3xl p-4 border border-border shadow-sm cursor-pointer active:scale-[0.98] transition-transform hover:bg-surface/80"
        >
          <span className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-3 block">Subscriptions</span>
          <span className="text-[16px] font-bold text-text-primary">
            {formatCurrency(cashFlow.monthlySubscriptionCost)}/mo
          </span>
          <div className="flex items-center justify-between mt-1">
             <span className="text-[11px] text-text-secondary block">{cashFlow.activeSubscriptionsCount} active</span>
             <ArrowRight size={14} className="text-text-secondary opacity-50" />
          </div>
        </section>
      </div>

      {/* Income Sources Breakdown */}
      {cashFlow.incomeSources.length > 0 && (
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
          <h3 className="text-[15px] font-semibold text-text-primary mb-3">Income Sources</h3>
          <div className="space-y-2.5">
            {cashFlow.incomeSources.slice(0, 5).map((src, idx) => (
              <div key={`${src.name}-${idx}`} className="flex justify-between items-center text-[14px]">
                <span className="text-text-secondary font-medium">{src.name}</span>
                <span className="font-bold text-success">+{formatCurrency(src.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recurring Commitments */}
      <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
        <h3 className="text-[15px] font-semibold text-text-primary mb-3">Fixed Commitments</h3>
        <div className="flex justify-between items-center mb-2">
          <span className="text-[14px] text-text-secondary">Monthly Committed</span>
          <span className="text-[15px] font-bold text-text-primary">{formatCurrency(cashFlow.monthlyRecurringCommitments)}</span>
        </div>
        {cashFlow.committedIncomeRatio !== null && (
          <div className="bg-background rounded-2xl p-3 border border-border mt-3 flex items-center">
            <Activity className="text-primary mr-3" size={18} />
            <p className="text-[13px] text-text-secondary">
              <strong className="text-text-primary">{cashFlow.committedIncomeRatio.toFixed(0)}%</strong> of expected income is committed to recurring payments.
            </p>
          </div>
        )}
      </section>

      {/* Future Forecast */}
      <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
        <h3 className="text-[15px] font-semibold text-text-primary mb-4 flex items-center">
          <CalendarDays size={16} className="mr-2 text-primary" />
          Next 7 Days Forecast
        </h3>
        
        <div className="space-y-3 mb-5">
          <div className="flex justify-between items-center text-[14px]">
            <span className="text-text-secondary">Expected Income</span>
            <span className="font-bold text-success">+{formatCurrency(cashFlow.upcoming7Days.incoming)}</span>
          </div>
          <div className="flex justify-between items-center text-[14px]">
            <span className="text-text-secondary">Upcoming Payments</span>
            <span className="font-bold text-danger">-{formatCurrency(cashFlow.upcoming7Days.payments)}</span>
          </div>
          <div className="pt-2 border-t border-border/50 flex justify-between items-center text-[15px]">
            <span className="font-semibold text-text-primary">Expected Net</span>
            <span className={`font-bold ${cashFlow.upcoming7Days.net >= 0 ? 'text-success' : 'text-danger'}`}>
              {cashFlow.upcoming7Days.net > 0 ? "+" : ""}{formatCurrency(cashFlow.upcoming7Days.net)}
            </span>
          </div>
        </div>

        {cashFlow.upcoming7Days.events.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-[12px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Nearest Scheduled</h4>
            {cashFlow.upcoming7Days.events.map((payment, idx) => (
              <div key={`${payment.id || "pay"}-${idx}`} className="flex justify-between items-center bg-background rounded-2xl p-3 border border-border">
                <div>
                  <span className="text-[13px] font-medium text-text-primary block">{payment.name}</span>
                  <span className="text-[11px] text-text-secondary block">
                    {new Date(payment.dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <span className={`text-[14px] font-bold ${payment.amount >= 0 ? 'text-success' : 'text-danger'}`}>
                   {payment.amount > 0 ? '+' : ''}{formatCurrency(payment.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <MetricExplanationSheet 
        isOpen={showSavingsInfo}
        onClose={() => setShowSavingsInfo(false)}
        title="Savings Rate"
        value={cashFlow.savingsRate !== null ? `${cashFlow.savingsRate.toFixed(1)}%` : "N/A"}
        rows={[
          { label: "Actual Net Cash Flow", value: formatCurrency(cashFlow.netCashFlow), color: cashFlow.netCashFlow >= 0 ? "text-success" : "text-danger" },
          { label: "Total Income", value: formatCurrency(cashFlow.income) }
        ]}
        calculation="(Actual Net Cash Flow ÷ Total Income) × 100"
      />

    </div>
  );
}
