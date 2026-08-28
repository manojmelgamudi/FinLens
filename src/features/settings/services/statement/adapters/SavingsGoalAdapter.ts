import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class SavingsGoalAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("savings") || this.filters.savingsGoalIds.length === 0) {
      return null;
    }

    const allSavings = await db.savingsGoals.filter(s => !s.isDeleted).toArray();
    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    
    let contributed = 0, withdrawn = 0, target = 0, currentSaved = 0;

    const selectedSavings = allSavings.filter(s => this.filters.savingsGoalIds.includes(s.id));
    selectedSavings.forEach(s => {
      target += (s.targetAmount || 0);
      currentSaved += (s.currentAmount || 0);
    });

    for (const t of transactions) {
      if ((t.type as string) === "savings_deposit" || (t.type as string) === "savings_withdrawal") {
        const goalId = (t as any).savingsGoalId;
        if (goalId && this.filters.savingsGoalIds.includes(goalId) && this.isTransactionInPeriod(t)) {
          const dir = (t.type as string) === "savings_withdrawal" ? "in" : "out";
          const amount = this.getSafeAmount(t);

          normalized.push({
            id: t.id,
            date: t.date,
            createdAt: t.createdAt,
            amount,
            currency: this.currencyCode,
            title: t.note || t.category || (t.type as string).replace("_", " "),
            description: t.note,
            type: "savings",
            subtype: t.type,
            direction: dir,
            savingsGoalId: goalId,
          });

          if ((t.type as string) === "savings_deposit") contributed += amount;
          else if ((t.type as string) === "savings_withdrawal") withdrawn += amount;
        }
      }
    }

    return {
      sourceType: "savings",
      transactions: normalized,
      summary: {
        contributed,
        withdrawn,
        netSaved: contributed - withdrawn,
        currentSaved,
        target
      }
    };
  }
}
