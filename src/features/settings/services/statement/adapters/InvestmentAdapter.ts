import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class InvestmentAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("investments") || this.filters.investmentIds.length === 0) {
      return null;
    }

    const allInvestments = await db.investments.filter(i => !i.isDeleted).toArray();
    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    
    let invested = 0;
    let currentValue = 0;

    // Investment metrics are current-state metrics for the selected entities.
    const selectedInvestments = allInvestments.filter(i => this.filters.investmentIds.includes(i.id));
    selectedInvestments.forEach(i => {
      invested += (i.investedAmount || 0);
      currentValue += (i.currentValue || 0);
    });

    for (const t of transactions) {
      if (t.type.startsWith("investment_")) {
        const invId = (t as any).investmentId;
        // If it belongs to a selected investment, OR it's a global investment transaction and we are asked to include all (if investmentIds was empty, though we early return if empty)
        if (invId && this.filters.investmentIds.includes(invId) && this.isTransactionInPeriod(t)) {
          const dir = t.type === "investment_sell" ? "in" : "out";
          const amount = this.getSafeAmount(t);

          normalized.push({
            id: t.id,
            date: t.date,
            createdAt: t.createdAt,
            amount,
            currency: this.currencyCode,
            title: t.note || t.category || t.type.replace("_", " "),
            description: t.note,
            type: "investment",
            subtype: t.type,
            direction: dir,
            investmentId: invId,
          });
        }
      }
    }

    return {
      sourceType: "investments",
      transactions: normalized,
      summary: {
        invested,
        currentValue,
        gain: currentValue - invested
      }
    };
  }
}
