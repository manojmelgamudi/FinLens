import { AskFinLensResponse } from "../../ai/services/askFinLensService";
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
  // To fully support natural language, spelling mistakes, and complex queries,
  // we now return all domains to provide the LLM with a comprehensive context.
  // Modern LLMs have large context windows and can easily extract exactly what they need
  // from a unified financial snapshot of the current period.
  return [
    "SPENDING",
    "CASH_FLOW", 
    "WEALTH", 
    "PEOPLE", 
    "INVESTMENTS", 
    "UPCOMING", 
    "BUDGET", 
    "RECURRING", 
    "FORECAST", 
    "SUMMARY", 
    "REVIEW"
  ];
}
