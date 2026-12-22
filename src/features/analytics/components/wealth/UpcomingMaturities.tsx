import React from "react";
import { formatCurrency } from "@/src/features/core/utils/utils";
import { WealthAnalyticsResult } from "../../utils/wealthAnalytics";
import { ChevronRight } from "lucide-react";

interface UpcomingMaturitiesProps {
  wealth: WealthAnalyticsResult;
  onViewAll?: () => void;
}

export function UpcomingMaturities({ wealth, onViewAll }: UpcomingMaturitiesProps) {
  if (wealth.upcomingMaturities.length === 0) return null;

  const topMaturities = wealth.upcomingMaturities.slice(0, 3);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  return (
    <section className="bg-surface rounded-3xl p-6 border border-border shadow-sm">
      <h3 className="text-[15px] font-semibold text-text-primary mb-4">Upcoming Maturities</h3>
      
      <div className="space-y-4">
        {topMaturities.map((mat, idx) => (
          <div key={`${mat.id || "mat"}-${idx}`} className="flex flex-col mb-4 last:mb-0">
             <span className="text-[14px] font-medium text-text-primary">{mat.name}</span>
             <span className="text-[14px] font-bold text-text-primary mt-1">
               {formatCurrency(mat.amount)} <span className="text-text-tertiary font-normal">·</span> <span className="text-[13px] font-medium text-text-secondary">{formatDate(mat.maturityDate)}</span>
             </span>
          </div>
        ))}
      </div>
      
      {wealth.upcomingMaturities.length > 3 && onViewAll && (
        <button 
          onClick={onViewAll}
          className="w-full mt-4 flex items-center justify-center space-x-1 text-[14px] font-semibold text-primary py-2 active:scale-95 transition-transform"
        >
          <span>View All</span>
          <ChevronRight size={16} />
        </button>
      )}
    </section>
  );
}
