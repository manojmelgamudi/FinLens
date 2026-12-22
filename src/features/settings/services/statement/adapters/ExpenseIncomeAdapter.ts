import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class ExpenseIncomeAdapter extends BaseAdapter {
  private isExpense: boolean;

  constructor(filters: any, start: number, end: number, curr: string, isExpense: boolean) {
    super(filters, start, end, curr);
    this.isExpense = isExpense;
  }

  async generate(): Promise<StatementSourceResult | null> {
    const includedType = this.isExpense ? "expenses" : "income";
    
    if (!this.filters.includedTypes.includes(includedType)) {
      return null;
    }

    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();
    const normalized: StatementTransaction[] = [];
    
    let total = 0;

    for (const t of transactions) {
      if (t.migratedTo || t.occurrenceId) continue;
      if ((this.isExpense && t.type === "expense") || (!this.isExpense && t.type === "income")) {
        if (this.isTransactionInPeriod(t)) {
          const dir = this.isExpense ? "out" : "in";
          const amount = this.getSafeAmount(t);

          normalized.push({
            id: t.id,
            date: t.date,
            createdAt: t.createdAt,
            amount,
            currency: this.currencyCode,
            title: t.title || t.category || t.type.replace("_", " "),
            description: t.note,
            type: this.isExpense ? "expense" : "income",
            subtype: t.type,
            direction: dir,
            accountId: t.accountId,
          });

          total += amount;
        }
      }
    }

    return {
      sourceType: includedType,
      transactions: normalized,
      summary: {
        total
      }
    };
  }
}
