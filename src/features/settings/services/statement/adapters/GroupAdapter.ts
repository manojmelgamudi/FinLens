import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class GroupAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("groups") || this.filters.groupIds.length === 0) {
      return null;
    }

    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();
    const normalized: StatementTransaction[] = [];
    
    let expenses = 0, settlementsPaid = 0, settlementsReceived = 0;

    for (const t of transactions) {
      if (t.groupId && this.filters.groupIds.includes(t.groupId) && this.isTransactionInPeriod(t)) {
        const dir = t.type === "income" || t.type === "group_settlement_received" ? "in" : "out";
        const amount = this.getSafeAmount(t);

        normalized.push({
          id: t.id,
          date: t.date,
          createdAt: t.createdAt,
          amount,
          currency: this.currencyCode,
          title: t.title || t.category || t.type.replace("_", " "),
          description: t.note,
          type: "group",
          subtype: t.type,
          direction: dir,
          groupId: t.groupId,
        });

        if (t.type === "group_expense") expenses += amount;
        else if (t.type === "group_settlement_paid") settlementsPaid += amount;
        else if (t.type === "group_settlement_received" || t.type === "group_settlement") settlementsReceived += amount;
      }
    }

    return {
      sourceType: "groups",
      transactions: normalized,
      summary: {
        expenses,
        settlementsPaid,
        settlementsReceived
      }
    };
  }
}
