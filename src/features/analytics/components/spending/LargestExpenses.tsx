import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction } from "@/src/features/core/types/types";

interface LargestExpensesProps {
  transactions: Transaction[];
}

export function LargestExpenses({ transactions }: LargestExpensesProps) {
  if (transactions.length === 0) return null;

  const topExpenses = transactions.slice(0, 3);

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Largest Expenses</h3>
      
      <div className="space-y-4">
        {topExpenses.map((t, idx) => (
          <div 
            key={`${t.id || "exp"}-${idx}`}
            className="w-full flex flex-col text-left"
          >
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-medium text-text-primary truncate pr-4">{t.title || (t as any).merchantName || t.category || "Unknown"}</span>
              <span className="text-[14px] font-bold text-text-primary whitespace-nowrap">{formatCurrency(Math.abs(t.amount))}</span>
            </div>
            <span className="text-[12px] text-text-secondary mt-0.5">
              {new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>
        ))}
      </div>

    </section>
  );
}
