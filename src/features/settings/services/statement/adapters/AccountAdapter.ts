import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class AccountAdapter extends BaseAdapter {
  private isArchived: boolean;

  constructor(filters: any, start: number, end: number, curr: string, isArchived: boolean) {
    super(filters, start, end, curr);
    this.isArchived = isArchived;
  }

  async generate(): Promise<StatementSourceResult | null> {
    const includedType = this.isArchived ? "archivedAccounts" : "accounts";
    const selectedIds = this.isArchived ? this.filters.archivedAccountIds : this.filters.accountIds;

    if (!this.filters.includedTypes.includes(includedType) || selectedIds.length === 0) {
      return null;
    }

    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();
    const normalized: StatementTransaction[] = [];
    
    let moneyIn = 0;
    let moneyOut = 0;

    for (const t of transactions) {
      if ((t.accountId && selectedIds.includes(t.accountId)) || (t.toAccountId && selectedIds.includes(t.toAccountId))) {
        if (this.isTransactionInPeriod(t)) {
          let dir: "in" | "out" | "neutral" = "neutral";
          if (t.type === "income" || (t.toAccountId && selectedIds.includes(t.toAccountId))) dir = "in";
          if (t.type === "expense" || (t.accountId && selectedIds.includes(t.accountId) && t.type === "transfer")) dir = "out";

          const amount = this.getSafeAmount(t);

          normalized.push({
            id: t.id,
            date: t.date,
            createdAt: t.createdAt,
            amount,
            currency: this.currencyCode,
            title: t.title || t.category || t.type.replace("_", " "),
            description: t.note,
            type: "account",
            subtype: t.type,
            direction: dir,
            accountId: t.accountId,
          });

          if (dir === "in") moneyIn += amount;
          else if (dir === "out") moneyOut += amount;
        }
      }
    }

    return {
      sourceType: includedType,
      transactions: normalized,
      summary: {
        moneyIn,
        moneyOut,
        netActivity: moneyIn - moneyOut
      }
    };
  }
}
