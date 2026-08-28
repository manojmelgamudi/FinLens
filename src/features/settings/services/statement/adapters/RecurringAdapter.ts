import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class RecurringAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("recurring")) {
      return null;
    }

    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();
    const normalized: StatementTransaction[] = [];
    let totalRecurring = 0;

    for (const t of transactions) {
      // Find transactions mapped to a recurring rule OR explicitly typed as 'recurring'
      if (((t.type as string) === "recurring" || (t as any).recurringRuleId || (t as any).recurringItemId) && this.isTransactionInPeriod(t)) {
        const dir = t.type === "income" ? "in" : "out";
        const amount = this.getSafeAmount(t);

        normalized.push({
          id: t.id,
          date: t.date,
          createdAt: t.createdAt,
          amount,
          currency: this.currencyCode,
          title: t.note || t.category || "Recurring",
          description: t.note,
          type: "recurring",
          subtype: t.type,
          direction: dir,
        });

        // Add to total regardless of direction, or net it?
        // Recurring total usually represents total volume of recurring transactions processed.
        totalRecurring += amount; 
      }
    }

    return {
      sourceType: "recurring",
      transactions: normalized,
      summary: {
        totalRecurring
      }
    };
  }
}
