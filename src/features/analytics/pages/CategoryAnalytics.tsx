import React, { useMemo } from "react";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp, AlertCircle } from "lucide-react";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { AnalyticsPeriod } from "../utils/periodUtils";
import { formatCurrency, cn } from "@/src/features/core/utils/utils";
import { ResponsiveContainer, BarChart, Bar, Cell, Tooltip } from "recharts";
import { Transaction } from "@/src/features/core/types/types";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";

export function CategoryAnalytics() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();
  const displayContext = useTransactionDisplayContext();
  
  const period = (sessionStorage.getItem("analytics_period") as AnalyticsPeriod) || "This Month";
  const analytics = useAnalyticsEngine(period);
  
  // Find category data
  const categoryData = useMemo(() => {
    return analytics.spending.categories.find(c => c.name.toLowerCase() === categoryId?.toLowerCase());
  }, [analytics.spending.categories, categoryId]);

  // If not found (e.g. 0 spending in this period), we still might want to show basic info,
  // but for now we can show a placeholder or just zeroed state.
  const hasData = !!categoryData;
  const amount = categoryData?.amount || 0;
  
  // The backend engine doesn't explicitly return category trend vs previous in the array yet,
  // but we can compute it if we want. For now, keep it simple.
  
  // Find top merchants for this category from the raw transactions in analytics
  const { merchants, largestExpenses } = useMemo(() => {
    if (!categoryId) return { merchants: [], largestExpenses: [] };
    
    // Get valid expenses for this category
    const catTxs = analytics.transactions.filter(t => 
      !t.isDeleted && 
      FinancialEngine.getRecognizedExpense(t) !== 0 &&
      t.category.toLowerCase() === categoryId.toLowerCase()
    );
    
    // Sort for largest
    const largest = [...catTxs].sort((a, b) => b.amount - a.amount).slice(0, 3);
    
    // Group by merchant
    const mtx = new Map<string, number>();
    catTxs.forEach(t => {
      const name = t.merchantName || "Unknown";
      mtx.set(name, (mtx.get(name) || 0) + FinancialEngine.getRecognizedExpense(t));
    });
    
    const topMerchants = Array.from(mtx.entries())
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 3);
      
    return { merchants: topMerchants, largestExpenses: largest };
  }, [analytics.transactions, categoryId]);

  const handleViewAll = () => {
    navigate("/transactions", {
      state: {
        filterCategory: categoryId,
        filterPeriod: period,
        filterType: "Expense"
      }
    });
  };

  const handleTransactionClick = (t: Transaction) => {
    // Navigate to Timeline and auto-open this transaction's sheet
    navigate("/transactions", {
      state: {
        filterCategory: categoryId,
        filterPeriod: period,
        filterType: "Expense",
        openEntityId: t.id
      }
    });
  };

  const header = (
 <header className="px-5 pb-4 pt-safe-top-32 glass-header sticky top-0 z-20 flex flex-col space-y-4">
      <div className="flex items-center space-x-3">
        <button
          onClick={() => navigate(-1)}
          className="p-2 -ml-2 rounded-full hover:bg-surface text-text-secondary transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-[28px] font-bold text-text-primary tracking-tight truncate">
          {categoryId}
        </h1>
      </div>
    </header>
  );

  return (
    <AppLayout header={header} hideBottomNav className="px-5 py-6">
      <div className="space-y-8">
        
        {/* Header Block */}
        <div className="flex flex-col items-center justify-center space-y-2 py-4">
          <p className="text-[15px] font-bold text-text-secondary uppercase tracking-widest">
            Total Spent
          </p>
          <h2 className="text-[40px] font-extrabold text-text-primary tracking-tight">
            {formatCurrency(amount)}
          </h2>
          {period && (
            <div className="bg-surface px-3 py-1 rounded-full border border-border">
              <p className="text-[12px] font-medium text-text-secondary">
                {period}
              </p>
            </div>
          )}
        </div>

        {/* Top Merchants */}
        {merchants.length > 0 && (
          <section className="space-y-4">
            <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest ml-2">
              Top Merchants
            </h3>
            <div className="glass-card rounded-[24px] p-2 space-y-1">
              {merchants.map((m, idx) => (
                <button
                  key={`${m.name || "merchant"}-${idx}`}
                  onClick={() => navigate(`/analytics/merchant/${m.name}`)}
                  className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-surface active:bg-border/50 transition-colors"
                >
                  <span className="font-semibold text-text-primary text-[15px] truncate mr-2">
                    {m.name}
                  </span>
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="font-bold text-text-primary">
                      {formatCurrency(m.amount)}
                    </span>
                    <ChevronRight size={16} className="text-text-secondary" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Largest Expenses */}
        {largestExpenses.length > 0 && (
          <section className="space-y-4">
            <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-widest ml-2">
              Largest Expenses
            </h3>
            <div className="glass-card rounded-[24px] p-2 space-y-1">
              {largestExpenses.map((t, idx) => (
                <button
                  key={`${t.id || "exp"}-${idx}`}
                  onClick={() => handleTransactionClick(t)}
                  className="w-full flex items-center justify-between p-4 rounded-2xl hover:bg-surface active:bg-border/50 transition-colors text-left"
                >
                  <div className="flex-1 truncate mr-3">
                    <p className="font-semibold text-text-primary text-[15px] truncate">
                      {resolveTransactionDisplay(t, displayContext).primaryLabel}
                    </p>
                    <p className="text-[13px] text-text-secondary truncate mt-0.5">
                      {resolveTransactionDisplay(t, displayContext).secondaryLabel || new Date(t.date).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center space-x-2 shrink-0">
                    <span className="font-bold text-text-primary">
                      {formatCurrency(FinancialEngine.getRecognizedExpense(t))}
                    </span>
                    <ChevronRight size={16} className="text-text-secondary" />
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Action */}
        <div className="pt-2">
          <button
            onClick={handleViewAll}
            className="w-full py-4 glass-card rounded-[24px] font-bold text-text-primary text-[15px] hover:bg-surface active:scale-[0.98] transition-all flex items-center justify-center space-x-2"
          >
            <span>View All Transactions</span>
            <ChevronRight size={18} />
          </button>
        </div>

      </div>
    </AppLayout>
  );
}
