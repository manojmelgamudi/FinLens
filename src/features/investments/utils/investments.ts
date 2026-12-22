import { Investment, SimpleInvestmentType } from "@/src/features/core/types/types";
import { round2 } from "@/src/features/core/utils/FinancialEngine";

export const SIMPLE_INVESTMENT_TYPES: SimpleInvestmentType[] = [
  "Real Estate",
  "Gold",
  "Silver",
  "Mutual Funds",
  "Stocks",
  "Fixed Deposits",
  "Insurance Policies",
  "Business Investments",
  "Land",
  "Other",
];

const LEGACY_TYPE_TO_SIMPLE: Record<string, SimpleInvestmentType> = {
  real_estate: "Real Estate",
  gold: "Gold",
  silver: "Silver",
  mutual_fund: "Mutual Funds",
  stock: "Stocks",
  etf: "Stocks",
  fixed_deposit: "Fixed Deposits",
  insurance: "Insurance Policies",
  business: "Business Investments",
  land: "Land",
  crypto: "Other",
  other: "Other",
};

const SIMPLE_TO_LEGACY_TYPE: Record<SimpleInvestmentType, Investment["type"]> = {
  "Real Estate": "real_estate",
  Gold: "gold",
  Silver: "silver",
  "Mutual Funds": "mutual_fund",
  Stocks: "stock",
  "Fixed Deposits": "fixed_deposit",
  "Insurance Policies": "insurance",
  "Business Investments": "business",
  Land: "land",
  Other: "other",
};

/**
 * Simple Investment Register helpers.
 * No live valuation tracking, no return/P&L computations, no auto-transactions.
 */
export const InvestmentEngine = {
  getAmountInvested(inv: Investment): number {
    return round2(Math.max(0, inv.amountInvested ?? inv.investedAmount ?? 0));
  },

  getDisplayType(inv: Investment): SimpleInvestmentType {
    if (inv.investmentType && SIMPLE_INVESTMENT_TYPES.includes(inv.investmentType)) {
      return inv.investmentType;
    }
    return LEGACY_TYPE_TO_SIMPLE[inv.type] || "Other";
  },

  toLegacyType(simpleType: SimpleInvestmentType): Investment["type"] {
    return SIMPLE_TO_LEGACY_TYPE[simpleType] || "other";
  },

  calculateTotalInvested(investments: Investment[]): number {
    return round2(
      investments
        .filter(
          (i) =>
            !i.isDeleted &&
            !i.isArchived &&
            i.status !== "closed" &&
            i.status !== "cancelled",
        )
        .reduce((sum, i) => sum + this.getAmountInvested(i), 0),
    );
  },
};
