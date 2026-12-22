import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class RecurringAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("recurring")) {
      return null;
    }

    const recurringItems = await db.recurringItems.filter(r => !r.isDeleted).toArray();
    const occurrences = await db.recurringOccurrences.filter(o => !o.isDeleted && o.status === "paid").toArray();
    const itemMap = new Map(recurringItems.map(r => [r.id, r]));

    const normalized: StatementTransaction[] = [];
    let totalRecurring = 0;

    const isInPeriod = (dateStr: string) => {
      const tTime = dateStr.includes("T") ? new Date(dateStr).getTime() : new Date(`${dateStr}T00:00:00`).getTime();
      return tTime >= this.startTimestamp && tTime <= this.endTimestamp;
    };

    for (const occ of occurrences) {
      const parent = itemMap.get(occ.recurringId);
      if (!parent) continue;
      const effDate = occ.actualDate || occ.occurrenceDate;
      if (isInPeriod(effDate)) {
        const dir = parent.type === "recurring_income" ? "in" : "out";
        const amount = Math.abs(occ.actualAmount ?? occ.amount ?? 0);
        normalized.push({
          id: occ.id,
          date: effDate,
          createdAt: occ.createdAt,
          amount,
          currency: this.currencyCode,
          title: parent.name,
          description: occ.notes || parent.category,
          type: "recurring",
          subtype: parent.type,
          direction: dir,
        });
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
