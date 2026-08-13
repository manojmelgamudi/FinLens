import React, { useState } from "react";
import { SafeSheetLayout } from "@/src/features/core/components/SafeSheetLayout";
import { ChevronRight, TrendingUp, Coins, Activity, Home, Briefcase, ChevronLeft } from "lucide-react";
import { InvestmentCategory, InvestmentType, Investment } from "@/src/features/core/types/types";
import { v4 as uuidv4 } from "uuid";
import { db } from "@/src/features/core/db/db";

export const CATEGORIES: { id: InvestmentCategory; label: string; icon: any; description: string }[] = [
  { id: "Market Investments", label: "Stocks & Funds", icon: TrendingUp, description: "Stocks, Mutual Funds, ETFs" },
  { id: "Fixed Income", label: "Fixed Income", icon: Activity, description: "FD, RD, Bonds" },
  { id: "Precious Metals", label: "Precious Metals", icon: Coins, description: "Physical or Digital Gold/Silver" },
  { id: "Real Estate", label: "Real Estate", icon: Home, description: "Property, Land, Commercial" },
  { id: "Retirement", label: "Retirement", icon: Briefcase, description: "EPF, PPF, NPS" },
  { id: "Other", label: "Other Assets", icon: Briefcase, description: "Any other investments" },
];

interface AddInvestmentFlowProps {
  onClose: () => void;
  editingInvestment?: Investment | null;
}

import { FixedIncomeForm } from "./FixedIncomeForm";
import { GoldForm } from "./GoldForm";
import { RealEstateForm } from "./RealEstateForm";
import { RetirementForm } from "./RetirementForm";
import { MarketInvestmentForm } from "./MarketInvestmentForm";

export function AddInvestmentFlow({ onClose, editingInvestment }: AddInvestmentFlowProps) {
  // Determine category if editing an existing investment without category set
  const getInitialCategory = (): InvestmentCategory | null => {
    if (!editingInvestment) return null;
    if (editingInvestment.category) return editingInvestment.category;
    if (editingInvestment.type === "fixed_deposit") return "Fixed Income";
    if (editingInvestment.type === "gold") return "Precious Metals";
    if (editingInvestment.type === "real_estate") return "Real Estate";
    return "Market Investments";
  };

  const [category, setCategory] = useState<InvestmentCategory | null>(getInitialCategory());

  // If no category is selected and not editing, show Category selector
  if (!category && !editingInvestment) {
    return (
      <SafeSheetLayout title="What are you adding?" onClose={onClose}>
        <div className="space-y-3">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            return (
              <div 
                key={c.id} 
                onClick={() => setCategory(c.id)}
                className="bg-surface rounded-2xl border border-border p-4 flex items-center justify-between cursor-pointer active:scale-95 transition-transform"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                    <Icon size={24} strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className="text-[17px] font-bold text-text-primary">{c.label}</h3>
                    <p className="text-[13px] text-text-secondary mt-0.5">{c.description}</p>
                  </div>
                </div>
                <ChevronRight size={20} className="text-text-secondary" />
              </div>
            );
          })}
        </div>
      </SafeSheetLayout>
    );
  }

  // Render specific forms based on Category
  if (category === "Fixed Income") {
    return <FixedIncomeForm onClose={onClose} onBack={() => setCategory(null)} editingInvestment={editingInvestment} />;
  }
  if (category === "Precious Metals") {
    return <GoldForm onClose={onClose} onBack={() => setCategory(null)} editingInvestment={editingInvestment} />;
  }
  if (category === "Real Estate") {
    return <RealEstateForm onClose={onClose} onBack={() => setCategory(null)} editingInvestment={editingInvestment} />;
  }
  if (category === "Retirement") {
    return <RetirementForm onClose={onClose} onBack={() => setCategory(null)} editingInvestment={editingInvestment} />;
  }

  // Market Investments and Other default to full-featured MarketInvestmentForm
  return (
    <MarketInvestmentForm
      onClose={onClose}
      onBack={() => setCategory(null)}
      category={category || "Market Investments"}
      editingInvestment={editingInvestment}
    />
  );
}
