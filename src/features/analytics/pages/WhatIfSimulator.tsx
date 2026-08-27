import React, { useState, useMemo } from "react";
import { ChevronLeft, RefreshCcw, TrendingUp, TrendingDown, ArrowRight, ShoppingCart, Briefcase, PlusCircle, CalendarDays, Calculator, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AppLayout } from "@/src/features/core/components/AppLayout";
import { formatCurrency, getCurrencyConfig } from "@/src/features/core/utils/utils";
import { useAnalyticsEngine } from "../utils/useAnalyticsEngine";
import { simulateScenario, ScenarioConfig } from "../utils/scenarioEngine";

// Minimal local hook for What-If
function useScenarioState() {
  const analytics = useAnalyticsEngine("This Month");
  const [config, setConfig] = useState<ScenarioConfig | null>(null);

  const result = useMemo(() => {
    if (!config || !analytics.forecast) return null;
    
    // We pass the raw data from IndexedDB into the simulator
    // In a real app, useAnalyticsEngine might expose the raw arrays, but we can reconstruct them from dexie or context.
    // For now, since useAnalyticsEngine abstracts this, we'll need to fetch the raw data or have it provided.
    // Let's assume we have access to it or we can fetch it. To avoid making this component async-heavy, we will 
    // fetch the base data.
    return null; // Set via effect
  }, [config, analytics]);

  return { config, setConfig, result };
}

export function WhatIfSimulator() {
  const navigate = useNavigate();
  // Fetch raw data for simulation
  const [baseData, setBaseData] = React.useState<any>(null);
  const [config, setConfig] = useState<ScenarioConfig | null>(null);
  
  React.useEffect(() => {
    import("@/src/features/core/db/db").then(({ db }) => {
      Promise.all([
        db.transactions.toArray(),
        db.recurringItems.toArray(),
        db.recurringOccurrences.toArray(),
        db.accounts.toArray(),
        db.loans.toArray(),
        db.budgets.toArray(),
        db.savingsGoals.toArray()
      ]).then(([transactions, recurringItems, occurrences, accounts, loans, budgets, goals]) => {
        setBaseData({ transactions, recurringItems, occurrences, accounts, loans, budgets, goals });
      });
    });
  }, []);

  const result = useMemo(() => {
    if (!config || !baseData) return null;
    return simulateScenario(config, baseData);
  }, [config, baseData]);

  // UI State for Forms
  const [activeForm, setActiveForm] = useState<"PURCHASE" | "INCOME" | "EXPENSE" | "GOAL" | null>(null);
  
  // Purchase Form
  const [purchaseAmount, setPurchaseAmount] = useState("");
  const [purchaseName, setPurchaseName] = useState("");

  const handleRunPurchase = () => {
    setConfig({
      type: "PURCHASE",
      name: "Make a Purchase",
      horizonDays: 30,
      changes: {
        incomeChanges: [],
        expenseChanges: [],
        oneTimePurchases: [{ amount: Number(purchaseAmount), name: purchaseName || "Purchase", date: new Date().toISOString() }],
        oneTimeIncomes: [],
        extraDebtPayments: [],
        newInvestments: [],
        recurringContributions: []
      }
    });
    setActiveForm(null);
  };

  const header = (
 <header className="px-5 pb-4 pt-safe-top-32 glass-header sticky top-0 z-20 flex justify-between items-center">
      <div className="flex items-center space-x-3">
        <button
          onClick={() => {
            if (result || activeForm) {
              setConfig(null);
              setActiveForm(null);
            } else {
              navigate(-1);
            }
          }}
          className="p-2 -ml-2 rounded-full hover:bg-surface text-text-secondary transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-[28px] font-bold text-text-primary tracking-tight">
          What If?
        </h1>
      </div>
      {result && (
        <button 
          onClick={() => setConfig(null)}
          className="text-[13px] font-bold text-primary flex items-center space-x-1"
        >
          <RefreshCcw size={14} /> <span>Reset</span>
        </button>
      )}
    </header>
  );

  if (result && config) {
    return (
      <AppLayout header={header} hideBottomNav className="px-5 py-6 space-y-6 no-scrollbar">
        
        <div className="bg-surface border border-border rounded-3xl p-5 mb-4">
          <h2 className="text-[14px] font-bold text-text-secondary uppercase tracking-wider mb-1">Scenario Result</h2>
          <h3 className="text-[22px] font-bold text-text-primary leading-tight">{config.name}</h3>
        </div>

        {/* Cash Impact */}
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4">
          <h3 className="text-[15px] font-semibold text-text-primary">Available Cash</h3>
          
          <div className="flex justify-between items-center text-[14px]">
            <span className="font-medium text-text-secondary">Current</span>
            <span className="font-bold text-text-primary">
              {formatCurrency(result.baselineForecast.outlook30.totalProjectedNet)}
            </span>
          </div>
          
          <div className="flex justify-between items-center text-[14px]">
            <span className="font-medium text-text-secondary">Scenario</span>
            <span className="font-bold text-text-primary">
              {formatCurrency(result.simulatedForecast.outlook30.totalProjectedNet)}
            </span>
          </div>
          
          <div className="w-full h-px bg-border/50 my-2"></div>
          
          <div className="flex justify-between items-center">
            <span className="text-[14px] font-semibold text-text-primary">Difference</span>
            <span className={`text-[16px] font-bold ${result.impact.cashDifference >= 0 ? 'text-success' : 'text-danger'}`}>
              {result.impact.cashDifference > 0 ? "+" : ""}{formatCurrency(result.impact.cashDifference)}
            </span>
          </div>
        </section>

        {/* Runway Impact */}
        <section className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-4">
          <h3 className="text-[15px] font-semibold text-text-primary">Cash Runway</h3>
          <div className="flex justify-between items-center">
            <span className="text-[14px] font-medium text-text-secondary">Change in runway</span>
            <span className={`text-[15px] font-bold ${result.impact.runwayDifference >= 0 ? 'text-success' : 'text-danger'}`}>
              {result.impact.runwayDifference > 0 ? "+" : ""}{result.impact.runwayDifference.toFixed(1)} months
            </span>
          </div>
        </section>

        {/* Summary Points */}
        <section className="space-y-3">
          <h3 className="text-[15px] font-semibold text-text-primary px-1">Impact Summary</h3>
          <div className="bg-surface rounded-3xl p-5 border border-border shadow-sm space-y-3">
            {result.impact.summaryPoints.map((pt, i) => (
              <div key={i} className="flex items-start space-x-2 text-[14px] text-text-secondary font-medium">
                <span className="w-1.5 h-1.5 bg-primary rounded-full mt-2 shrink-0"></span>
                <span>{pt}</span>
              </div>
            ))}
          </div>
        </section>
        
      </AppLayout>
    );
  }

  return (
    <AppLayout header={header} hideBottomNav className="px-5 py-6 space-y-6 no-scrollbar">
      
      {!activeForm ? (
        <>
          <div className="text-center py-6">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-primary/20">
              <Calculator size={28} className="text-primary" />
            </div>
            <h2 className="text-[20px] font-bold text-text-primary mb-2">Explore Scenarios</h2>
            <p className="text-[14px] text-text-secondary max-w-[260px] mx-auto leading-relaxed">
              See how changes could affect your finances without modifying real records.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-[14px] font-bold text-text-secondary uppercase tracking-wider ml-1 mb-2">Suggested</h3>
            
            <button 
              onClick={() => setActiveForm("PURCHASE")}
              className="w-full flex items-center justify-between bg-surface p-4 rounded-3xl border border-border hover:border-primary/50 transition-colors group"
            >
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                  <ShoppingCart size={22} />
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[16px] font-bold text-text-primary">Make a Purchase</span>
                  <span className="text-[13px] text-text-secondary mt-0.5">Test affordability of a big expense</span>
                </div>
              </div>
              <ChevronRight size={20} className="text-text-tertiary" />
            </button>

            <button className="w-full flex items-center justify-between bg-surface p-4 rounded-3xl border border-border hover:border-primary/50 transition-colors opacity-70">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-success/10 text-success flex items-center justify-center">
                  <Briefcase size={22} />
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[16px] font-bold text-text-primary">Income Change</span>
                  <span className="text-[13px] text-text-secondary mt-0.5">Salary bump or income loss</span>
                </div>
              </div>
              <ChevronRight size={20} className="text-text-tertiary" />
            </button>
            
            <button className="w-full flex items-center justify-between bg-surface p-4 rounded-3xl border border-border hover:border-primary/50 transition-colors opacity-70">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-danger/10 text-danger flex items-center justify-center">
                  <TrendingDown size={22} />
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[16px] font-bold text-text-primary">Expense Change</span>
                  <span className="text-[13px] text-text-secondary mt-0.5">Rent increase, saving cuts</span>
                </div>
              </div>
              <ChevronRight size={20} className="text-text-tertiary" />
            </button>
          </div>
        </>
      ) : activeForm === "PURCHASE" ? (
        <div className="animate-in fade-in slide-in-from-right-4 space-y-6">
          <div className="space-y-1">
            <h2 className="text-[22px] font-bold text-text-primary">Make a Purchase</h2>
            <p className="text-[14px] text-text-secondary">Simulate a one-time expense to check affordability.</p>
          </div>

          <div className="space-y-4 bg-surface p-5 rounded-3xl border border-border">
            <div className="relative">
              <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">Amount</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-secondary font-medium text-[17px]">
                  {getCurrencyConfig().symbol}
                </span>
                <input
                  type="number"
                  value={purchaseAmount}
                  onChange={e => setPurchaseAmount(e.target.value)}
                  placeholder={`${getCurrencyConfig().symbol}0.00`}
                  className="w-full bg-background border border-border rounded-2xl pl-10 pr-4 py-3.5 text-[17px] text-text-primary focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                />
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-bold text-text-secondary uppercase tracking-wider mb-2 ml-1">What is it?</label>
              <input
                type="text"
                value={purchaseName}
                onChange={e => setPurchaseName(e.target.value)}
                placeholder="e.g. New Laptop"
                className="w-full min-w-0 bg-background border border-border rounded-2xl px-4 py-3.5 text-[17px] text-text-primary focus:border-primary focus:ring-1 focus:ring-primary transition-all"
              />
            </div>
          </div>

          <button 
            onClick={handleRunPurchase}
            disabled={!purchaseAmount}
            className="w-full bg-brand-gradient text-black font-bold text-[16px] py-4 rounded-2xl disabled:opacity-50 transition-transform active:scale-95"
          >
            Run Scenario
          </button>
        </div>
      ) : null}

    </AppLayout>
  );
}
