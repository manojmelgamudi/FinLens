import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class InvestmentAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("investments") || this.filters.investmentIds.length === 0) {
      return null;
    }

    const allInvestments = await db.investments.filter(i => !i.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    let invested = 0;

    const isInPeriod = (dateStr: string) => {
      const tTime = dateStr.includes("T") ? new Date(dateStr).getTime() : new Date(`${dateStr}T00:00:00`).getTime();
      return tTime >= this.startTimestamp && tTime <= this.endTimestamp;
    };

    const selectedInvestments = allInvestments.filter(i => this.filters.investmentIds.includes(i.id));
    selectedInvestments.forEach(i => {
      const amt = i.amountInvested ?? i.investedAmount ?? 0;
      invested += amt;
      const invDate = i.investmentDate || new Date(i.createdAt).toISOString().split("T")[0];
      if (isInPeriod(invDate)) {
        normalized.push({
          id: i.id,
          date: invDate,
          createdAt: i.createdAt,
          amount: amt,
          currency: this.currencyCode,
          title: i.name,
          description: i.investmentType || i.category || i.type,
          type: "investment",
          subtype: i.investmentType || i.type,
          direction: "out",
          investmentId: i.id,
        });
      }
    });

    return {
      sourceType: "investments",
      transactions: normalized,
      summary: {
        invested,
        currentValue: invested,
        gain: 0
      }
    };
  }
}
