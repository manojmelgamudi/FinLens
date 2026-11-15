import React from "react";
import { WealthAnalyticsResult } from "../utils/wealthAnalytics";
import { NetWorthSummary } from "./wealth/NetWorthSummary";
import { NetWorthTrend } from "./wealth/NetWorthTrend";
import { AssetAllocation } from "./wealth/AssetAllocation";
import { LiquiditySummary } from "./wealth/LiquiditySummary";
import { InvestmentSummary } from "./wealth/InvestmentSummary";
import { UpcomingMaturities } from "./wealth/UpcomingMaturities";
import { PeopleWealthSummary } from "./wealth/PeopleWealthSummary";
import { LiabilitySummary } from "./wealth/LiabilitySummary";
import { useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";


interface WealthTabProps {
  wealth: WealthAnalyticsResult;
}

export function WealthTab({ wealth }: WealthTabProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      {/* 1. Net Worth Summary */}
      <NetWorthSummary wealth={wealth} />

      {/* 2. Net Worth Trend (Placeholder for Phase 6) */}
      <NetWorthTrend />

      {/* 3. Asset Allocation */}
      <AssetAllocation 
        wealth={wealth} 
      />

      {/* 4. Liquidity */}
      <LiquiditySummary wealth={wealth} />
      


      {/* 5. Investments */}
      <InvestmentSummary 
        wealth={wealth} 
        onViewInvestments={() => navigate("/investments")} 
      />

      {/* 6. Upcoming Maturities */}
      <UpcomingMaturities wealth={wealth} />

      {/* 7. People (Receivables/Payables) */}
      <PeopleWealthSummary wealth={wealth} />

      {/* 8. Liabilities */}
      <LiabilitySummary 
        wealth={wealth} 
        onViewAll={() => navigate("/loans")} 
      />
    </div>
  );
}
