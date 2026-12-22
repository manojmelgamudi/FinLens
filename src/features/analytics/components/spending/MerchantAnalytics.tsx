import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { Transaction } from "@/src/features/core/types/types";
import { MerchantSpend } from "../../utils/spendingAnalytics";
import { useNavigate } from "react-router-dom";

interface MerchantAnalyticsProps {
  merchantName: string;
  transactions: Transaction[]; // pre-filtered to just expense/refunds
  merchantSpend: MerchantSpend;
  onBack: () => void;
}

export function MerchantAnalytics({ merchantName, transactions, merchantSpend, onBack }: MerchantAnalyticsProps) {
  const navigate = useNavigate();

  // Filter transactions specifically to this merchant (basic note matching)
  const merchantTransactions = useMemo(() => {
    return transactions.filter(t => {
      const labelSource = t.title || (t as any).merchantName || "";
      if (!labelSource) return false;
      const m = labelSource.split(" ")[0].trim();
      return m === merchantName;
    }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, merchantName]);

  const txCount = merchantTransactions.length;
  const avgSpend = txCount > 0 ? merchantSpend.amount / txCount : 0;

  // Recent expenses
  const recentExpenses = merchantTransactions.slice(0, 5);

  return (
    <div className="space-y-6 animate-in slide-in-from-right-8 duration-300">
      <header className="flex items-center space-x-3 mb-2 -ml-2">
        <button onClick={onBack} className="p-2 rounded-full hover:bg-surface text-text-secondary transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h2 className="text-[20px] font-bold text-text-primary tracking-tight truncate">{merchantName}</h2>
      </header>

      {/* Primary Snapshot */}
      <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm flex flex-col items-center text-center">
        <span className="text-[13px] font-semibold text-text-secondary uppercase tracking-wider mb-2">Total Spent</span>
        <span className="text-[36px] font-bold tracking-tight text-text-primary">
          {formatCurrency(merchantSpend.amount)}
        </span>
        
        <div className="w-full h-px bg-border/50 my-4"></div>

        <div className="grid grid-cols-2 gap-4 w-full">
          <div>
            <span className="text-[12px] font-medium text-text-secondary block mb-1">Transactions</span>
            <span className="text-[15px] font-bold text-text-primary">{txCount}</span>
          </div>
          <div>
            <span className="text-[12px] font-medium text-text-secondary block mb-1">Average</span>
            <span className="text-[15px] font-bold text-text-primary">{formatCurrency(avgSpend)}</span>
          </div>
        </div>
      </section>

      {recentExpenses.length > 0 && (
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
          <h3 className="text-[15px] font-semibold text-text-primary mb-4">Recent Transactions</h3>
          <div className="space-y-4">
            {recentExpenses.map((t, idx) => (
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
        </section>
      )}

    </div>
  );
}
