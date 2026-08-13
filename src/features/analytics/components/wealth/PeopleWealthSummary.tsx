import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";

interface PeopleWealthSummaryProps {
  wealth: WealthAnalyticsResult;
}

export function PeopleWealthSummary({ wealth }: PeopleWealthSummaryProps) {
  if (wealth.people.youAreOwed === 0 && wealth.people.youOwe === 0) return null;

  const isNetPositive = wealth.people.netPosition >= 0;

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">People</h3>
      
      <div className="space-y-4 mb-4">
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-secondary">You are owed</span>
          <span className="text-[14px] font-medium text-text-primary">{formatCurrency(wealth.people.youAreOwed)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium text-text-secondary">You owe</span>
          <span className="text-[14px] font-medium text-text-primary">{formatCurrency(wealth.people.youOwe)}</span>
        </div>
      </div>
      
      <div className="pt-4 border-t border-border flex items-center justify-between">
         <span className="text-[14px] font-semibold text-text-primary">Net</span>
         <span className={`text-[14px] font-bold ${isNetPositive ? 'text-success' : 'text-danger'}`}>
            {isNetPositive ? '+' : ''}{formatCurrency(wealth.people.netPosition)}
         </span>
      </div>
    </section>
  );
}
