import React, { useMemo } from "react";
import { ChevronLeft, TrendingUp, TrendingDown, ChevronRight } from "lucide-react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction } from "@/src/features/core/types/types";
import { CategorySpend, MerchantSpend } from "../../utils/spendingAnalytics";
import { calculatePercentageChange } from "../../utils/periodUtils";
import { useNavigate } from "react-router-dom";

interface CategoryAnalyticsProps {
  categoryId: string;
  categoryName: string;
  transactions: Transaction[]; // pre-filtered to just expense/refunds
  categorySpend: CategorySpend;
  onBack: () => void;
}

export function CategoryAnalytics({ categoryId, categoryName, transactions, categorySpend, onBack }: CategoryAnalyticsProps) {
  const navigate = useNavigate();

  // Filter transactions specifically to this category
  const categoryTransactions = useMemo(() => {
    return transactions.filter(t => t.category === categoryId).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, categoryId]);

  // Derive Merchants for this category
  const topMerchants = useMemo(() => {
    const mMap = new Map<string, number>();
    categoryTransactions.forEach(t => {
      const labelSource = t.title || (t as any).merchantName || "";
      if (labelSource) {
        const merchant = labelSource.split(" ")[0].trim();
        if (merchant) {
          const amount = t.type === 'refund' ? -Math.abs(t.amount) : Math.abs(t.amount);
          mMap.set(merchant, (mMap.get(merchant) || 0) + amount);
        }
      }
    });
    return Array.from(mMap.entries())
      .map(([name, amount]) => ({ name, amount } as MerchantSpend))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
  }, [categoryTransactions]);

  // Largest expenses
  const largestExpenses = useMemo(() => {
    return [...categoryTransactions]
      .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
      .slice(0, 3);
  }, [categoryTransactions]);

  const pctChange = calculatePercentageChange(categorySpend.amount, categorySpend.previousAmount);
  const isIncrease = categorySpend.amount - categorySpend.previousAmount > 0;

  return (
    <div className="space-y-6 animate-in slide-in-from-right-8 duration-300">
      <header className="flex items-center space-x-3 mb-2 -ml-2">
        <button onClick={onBack} className="p-2 rounded-full hover:bg-surface text-text-secondary transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h2 className="text-[20px] font-bold text-text-primary tracking-tight">{categoryName}</h2>
      </header>

      {/* Primary Snapshot */}
      <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm flex flex-col items-center text-center">
        <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Total Spent</span>
        <span className="text-[36px] font-bold tracking-tight text-text-primary">
          {formatCurrency(categorySpend.amount)}
        </span>
        
        {pctChange && (
          <div className="mt-2 h-6 flex items-center justify-center">
            <span className={`text-[14px] font-bold flex items-center ${isIncrease ? 'text-danger' : 'text-success'}`}>
              {isIncrease ? <TrendingUp size={16} className="mr-1" /> : <TrendingDown size={16} className="mr-1" />}
              {pctChange.formatted} <span className="text-text-secondary font-medium ml-1">vs previous period</span>
            </span>
          </div>
        )}
      </section>

      {topMerchants.length > 0 && (
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
          <h3 className="text-[15px] font-semibold text-text-primary mb-4">Top Merchants</h3>
          <div className="space-y-4">
            {topMerchants.map((merchant, idx) => (
              <div key={`${merchant.name || "merchant"}-${idx}`} className="flex justify-between items-center text-[14px]">
                <span className="font-medium text-text-primary truncate">{merchant.name}</span>
                <span className="font-bold text-text-primary">{formatCurrency(merchant.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {largestExpenses.length > 0 && (
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
          <h3 className="text-[15px] font-semibold text-text-primary mb-4">Largest Transactions</h3>
          <div className="space-y-4">
            {largestExpenses.map((t, idx) => (
              <div 
                key={`${t.id || "exp"}-${idx}`}
                onClick={() => navigate(`/transactions?id=${t.id}`)}
                className="w-full flex flex-col active:scale-[0.98] transition-transform text-left cursor-pointer"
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
          <button 
            onClick={() => navigate(`/transactions?categoryId=${categoryId}`)}
            className="w-full mt-4 pt-3 border-t border-border/50 flex items-center justify-center text-[13px] font-semibold text-primary space-x-1 active:scale-95 transition-transform"
          >
            <span>View All Transactions</span>
            <ChevronRight size={14} />
          </button>
        </section>
      )}

    </div>
  );
}
