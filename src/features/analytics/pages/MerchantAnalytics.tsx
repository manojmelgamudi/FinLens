import React, { useMemo } from "react";
import { FinancialEngine } from "@/src/features/core/utils/FinancialEngine";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Store } from "lucide-react";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { AnalyticsPeriod } from "../utils/periodUtils";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction } from "@/src/features/core/types/types";
import { resolveTransactionDisplay } from "@/src/features/timeline/utils/transactionDisplay";
import { useTransactionDisplayContext } from "@/src/features/timeline/utils/useTransactionDisplayContext";

export function MerchantAnalytics() {
  const { merchantId } = useParams<{ merchantId: string }>();
  const navigate = useNavigate();
  const displayContext = useTransactionDisplayContext();
  
  const period = (sessionStorage.getItem("analytics_period") as AnalyticsPeriod) || "This Month";
  const analytics = useAnalyticsEngine(period);
  const { transactions } = analytics;
  
  const { amount, count, average, largestExpenses } = useMemo(() => {
    if (!merchantId) return { amount: 0, count: 0, average: 0, largestExpenses: [] };
    
    // Get valid expenses for this merchant
    const catTxs = transactions.filter(t => 
      !t.isDeleted && 
      t.merchantName?.toLowerCase() === merchantId.toLowerCase() &&
      FinancialEngine.getRecognizedExpense(t) !== 0
    );
    
    const total = catTxs.reduce((sum, t) => sum + FinancialEngine.getRecognizedExpense(t), 0);
    const count = catTxs.length;
    const avg = count > 0 ? total / count : 0;
    
    // Sort for largest
    const largest = [...catTxs].sort((a, b) => b.amount - a.amount).slice(0, 5);
      
    return { amount: total, count, average: avg, largestExpenses: largest };
  }, [analytics.transactions, merchantId]);

  const handleViewAll = () => {
    navigate("/transactions", {
      state: {
        filterMerchant: merchantId,
        filterPeriod: period,
        filterType: "Expense"
      }
    });
  };

  const handleTransactionClick = (t: Transaction) => {
    navigate("/transactions", {
      state: {
        filterMerchant: merchantId,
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
        <div className="flex items-center space-x-2 truncate">
          <Store size={20} className="text-text-secondary shrink-0" />
          <h1 className="text-[28px] font-bold text-text-primary tracking-tight truncate">
            {merchantId}
          </h1>
        </div>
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

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-4">
          <div className="glass-card rounded-[24px] p-5 flex flex-col items-center text-center space-y-1">
             <span className="text-[13px] font-bold text-text-secondary uppercase tracking-wider">Transactions</span>
             <span className="text-[24px] font-bold text-text-primary">{count}</span>
          </div>
          <div className="glass-card rounded-[24px] p-5 flex flex-col items-center text-center space-y-1">
             <span className="text-[13px] font-bold text-text-secondary uppercase tracking-wider">Average</span>
             <span className="text-[24px] font-bold text-text-primary">{formatCurrency(average)}</span>
          </div>
        </div>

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
