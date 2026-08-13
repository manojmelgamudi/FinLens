import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { MerchantSpend } from "../../utils/spendingAnalytics";
import { ChevronRight } from "lucide-react";

interface TopMerchantsProps {
  merchants: MerchantSpend[];
  onSelectMerchant: (merchantName: string) => void;
}

export function TopMerchants({ merchants, onSelectMerchant }: TopMerchantsProps) {
  if (merchants.length === 0) return null;

  const topMerchants = merchants.slice(0, 3);

  return (
    <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Top Merchants</h3>
      
      <div className="space-y-4">
        {topMerchants.map(merchant => (
          <button 
            key={merchant.name}
            onClick={() => onSelectMerchant(merchant.name)}
            className="w-full flex items-center justify-between active:scale-[0.98] transition-transform text-left"
          >
            <span className="text-[14px] font-medium text-text-primary truncate pr-4">{merchant.name}</span>
            <span className="text-[14px] font-bold text-text-primary whitespace-nowrap">{formatCurrency(merchant.amount)}</span>
          </button>
        ))}
      </div>

      {merchants.length > 3 && (
        <button className="w-full mt-4 pt-3 border-t border-border/50 flex items-center justify-center text-[13px] font-semibold text-primary space-x-1 active:scale-95 transition-transform">
          <span>View All Merchants</span>
          <ChevronRight size={14} />
        </button>
      )}
    </section>
  );
}
