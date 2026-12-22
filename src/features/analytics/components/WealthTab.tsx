import React from "react";
import { WealthAnalyticsResult } from "../utils/wealthAnalytics";
import { NetWorthSummary } from "./wealth/NetWorthSummary";
import { AssetAllocation } from "./wealth/AssetAllocation";
import { InvestmentSummary } from "./wealth/InvestmentSummary";
import { PeopleWealthSummary } from "./wealth/PeopleWealthSummary";
import { LiabilitySummary } from "./wealth/LiabilitySummary";
import { useNavigate } from "react-router-dom";

interface WealthTabProps {
  wealth: WealthAnalyticsResult;
}

export function WealthTab({ wealth }: WealthTabProps) {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      {/* 1. Net Worth Summary */}
      <NetWorthSummary wealth={wealth} />

      {/* 2. Asset Allocation */}
      <AssetAllocation wealth={wealth} />

      {/* 3. Simple Investments */}
      <InvestmentSummary 
        wealth={wealth} 
        onViewInvestments={() => navigate("/investments")} 
      />

      {/* 4. People (Receivables/Payables) */}
      <PeopleWealthSummary wealth={wealth} />

      {/* 5. Debts / Liabilities */}
      <LiabilitySummary 
        wealth={wealth} 
        onViewAll={() => navigate("/loans")} 
      />
    </div>
  );
}
