import { AskFinLensResponse } from "../services/aiService";
import { formatCurrency } from "@/src/features/core/utils/utils";

// If a deterministic answer is found, return it instead of calling Gemini.
export function resolveDeterministicAnswer(question: string, analytics: any): AskFinLensResponse | null {
  const q = question.toLowerCase().trim();
  
  if (q === "how much did i spend this month?" || q === "how much did i spend?") {
    return {
      summary: `You spent ${formatCurrency(analytics.spending.totalSpending)} this period.`,
      points: [],
      referencedMetrics: ["Total Spending"],
      suggestedAction: { type: "OPEN_SPENDING" }
    };
  }

  if (q === "how much did i earn?" || q === "how much income did i have?") {
    return {
      summary: `You received ${formatCurrency(analytics.cashFlow.income)} in income this period.`,
      points: [],
      referencedMetrics: ["Total Income"],
      suggestedAction: { type: "OPEN_CASH_FLOW" }
    };
  }
  
  if (q === "what is my net worth?") {
    return {
      summary: `Your current net worth is ${formatCurrency(analytics.wealth.netWorth)}.`,
      points: [
        { label: "Assets", explanation: formatCurrency(analytics.wealth.totalAssets) },
        { label: "Liabilities", explanation: formatCurrency(analytics.wealth.totalLiabilities) }
      ],
      referencedMetrics: ["Net Worth"],
      suggestedAction: { type: "OPEN_WEALTH" }
    };
  }

  if (q === "what is my projected spending?" || q === "what is my expected spending?") {
    if (analytics.forecast?.monthEnd?.projectedSpending) {
      return {
        summary: `Your projected month-end spending is ${formatCurrency(analytics.forecast.monthEnd.projectedSpending)}.`,
        points: [],
        referencedMetrics: ["Projected Spending"],
        suggestedAction: { type: "OPEN_SPENDING" } // Could also be OPEN_OUTLOOK if added
      };
    }
  }

  return null; // Let Gemini handle it
}

export type FinancialDomain = "SPENDING" | "CASH_FLOW" | "WEALTH" | "PEOPLE" | "INVESTMENTS" | "UPCOMING" | "BUDGET" | "RECURRING" | "FORECAST" | "SUMMARY" | "REVIEW";

export function resolveRequiredDomains(question: string): FinancialDomain[] {
  const q = question.toLowerCase();
  const domains: Set<FinancialDomain> = new Set();
  
  if (q.includes("spend") || q.includes("expense") || q.includes("buy") || q.includes("cost") || q.includes("where did my money go")) {
    domains.add("SPENDING");
  }
  
  if (q.includes("income") || q.includes("earn") || q.includes("salary") || q.includes("cash flow") || q.includes("save") || q.includes("savings")) {
    domains.add("CASH_FLOW");
  }
  
  if (q.includes("wealth") || q.includes("net worth") || q.includes("assets") || q.includes("liability") || q.includes("owe") || q.includes("debt")) {
    domains.add("WEALTH");
  }
  
  if (q.includes("people") || q.includes("owe") || q.includes("friend") || q.includes("borrow") || q.includes("lend")) {
    domains.add("PEOPLE");
  }
  
  if (q.includes("invest") || q.includes("stock") || q.includes("portfolio") || q.includes("market") || q.includes("gold") || q.includes("real estate")) {
    domains.add("INVESTMENTS");
  }
  
  if (q.includes("upcoming") || q.includes("next") || q.includes("future") || q.includes("scheduled") || q.includes("due") || q.includes("happen") || q.includes("calendar")) {
    domains.add("UPCOMING");
  }
  
  if (q.includes("forecast") || q.includes("project") || q.includes("likely") || q.includes("expect") || q.includes("shortfall") || q.includes("what if") || q.includes("scenario") || q.includes("simulate") || q.includes("afford")) {
    domains.add("FORECAST");
  }
  
  if (q.includes("budget") || q.includes("limit") || q.includes("overspend")) {
    domains.add("BUDGET");
  }

  if (q.includes("recurring") || q.includes("subscription") || q.includes("bill")) {
    domains.add("RECURRING");
  }
  
  if (q.includes("summar") || q.includes("overview") || q.includes("how am i doing") || q.includes("attention")) {
    domains.add("SUMMARY");
  }

  if (q.includes("review") || q.includes("report") || q.includes("compare") || q.includes("how did i do")) {
    domains.add("REVIEW");
  }

  if (domains.size === 0) {
    // Fallback: send summary data
    domains.add("SUMMARY");
  }
  
  return Array.from(domains);
}
