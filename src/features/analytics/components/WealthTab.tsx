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
import { Insight } from "../utils/insightRules";
import { ContextualInsights } from "./ContextualInsights";

interface WealthTabProps {
  wealth: WealthAnalyticsResult;
  insights: Insight[];
}

export function WealthTab({ wealth, insights }: WealthTabProps) {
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
        onViewAll={() => navigate("/investments")} 
      />

      {/* 4. Liquidity */}
      <LiquiditySummary wealth={wealth} />
      
      {/* Contextual Insights */}
      <ContextualInsights 
        insights={insights} 
        categories={["WEALTH", "INVESTMENT", "PEOPLE", "DEBT"]} 
        title="Wealth Insights" 
      />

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
