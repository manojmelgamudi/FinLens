import { AskFinLensResponse } from "../../ai/services/askFinLensService";
import { formatCurrency } from "@/src/features/core/utils/utils";

export function generateFallbackResponse(context: any, originalPrompt: string): AskFinLensResponse {
  const points: { label: string; explanation: string }[] = [];
  const referencedMetrics: string[] = [];
  let summary = "FinLens successfully analyzed your data, but the AI explanation service is currently unavailable. Here are the calculated facts:";
  
  if (context.spending) {
    points.push({ label: "Total Spending", explanation: formatCurrency(context.spending.total) });
    referencedMetrics.push("Total Spending");
    if (context.spending.topMerchants && context.spending.topMerchants.length > 0) {
      points.push({ 
        label: "Top Merchant", 
        explanation: `${context.spending.topMerchants[0].name} (${formatCurrency(context.spending.topMerchants[0].amount)})`
      });
    }
  }

  if (context.cashFlow) {
    points.push({ label: "Total Income", explanation: formatCurrency(context.cashFlow.income) });
    points.push({ label: "Net Cash Flow", explanation: formatCurrency(context.cashFlow.netCashFlow) });
    referencedMetrics.push("Net Cash Flow");
  }

  if (context.wealth) {
    points.push({ label: "Net Worth", explanation: formatCurrency(context.wealth.netWorth) });
    referencedMetrics.push("Net Worth");
  }

  if (context.upcoming && context.upcoming.events && context.upcoming.events.length > 0) {
    points.push({ label: "Upcoming Events", explanation: `${context.upcoming.events.length} scheduled within 30 days` });
    referencedMetrics.push("Upcoming Cash Flow");
  }

  if (context.budget) {
    points.push({ label: "Total Budgeted", explanation: formatCurrency(context.budget.totalBudgeted) });
    referencedMetrics.push("Budgets");
  }

  if (context.review && context.review.biggestChanges) {
    points.push({ label: "Key Review", explanation: "Data available in Review tab" });
    referencedMetrics.push("Financial Review");
  }

  if (points.length === 0) {
    summary = "FinLens could not extract any specific local facts for this query, and the explanation service is unavailable.";
  }

  return {
    summary,
    points: points.slice(0, 4), // Limit to 4 points for UI neatness
    referencedMetrics,
  };
}
