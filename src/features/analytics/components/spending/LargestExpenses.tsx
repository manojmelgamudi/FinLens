import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction } from "@/src/features/core/types/types";
import { ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface LargestExpensesProps {
  transactions: Transaction[];
  onViewAll: () => void;
  onSelectTransaction?: (tx: Transaction) => void;
}

export function LargestExpenses({ transactions, onViewAll, onSelectTransaction }: LargestExpensesProps) {
  const navigate = useNavigate();
  if (transactions.length === 0) return null;

  const topExpenses = transactions.slice(0, 3);

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Largest Expenses</h3>
      
      <div className="space-y-4">
        {topExpenses.map(t => (
          <div 
            key={t.id}
            onClick={() => onSelectTransaction ? onSelectTransaction(t) : navigate(`/transactions?id=${t.id}`)}
            className="w-full flex flex-col active:scale-[0.98] transition-transform text-left cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-medium text-text-primary truncate pr-4">{t.note || t.category || "Unknown"}</span>
              <span className="text-[14px] font-bold text-text-primary whitespace-nowrap">{formatCurrency(Math.abs(t.amount))}</span>
            </div>
            <span className="text-[12px] text-text-secondary mt-0.5">
              {new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          </div>
        ))}
      </div>

      {transactions.length > 3 && (
        <button 
          onClick={onViewAll}
          className="w-full mt-4 pt-3 border-t border-border/50 flex items-center justify-center text-[13px] font-semibold text-primary space-x-1 active:scale-95 transition-transform"
        >
          <span>View All Expenses</span>
          <ChevronRight size={14} />
        </button>
      )}
    </section>
  );
}
