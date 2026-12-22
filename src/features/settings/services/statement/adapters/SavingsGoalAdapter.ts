import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class SavingsGoalAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("savings") || this.filters.savingsGoalIds.length === 0) {
      return null;
    }

    const allSavings = await db.savingsGoals.filter(s => !s.isDeleted).toArray();
    const contributions = await db.savingsContributions.filter(c => !c.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    let contributed = 0, withdrawn = 0, target = 0, currentSaved = 0;

    const selectedSavings = allSavings.filter(s => this.filters.savingsGoalIds.includes(s.id));
    selectedSavings.forEach(s => {
      target += (s.targetAmount || 0);
      currentSaved += (s.currentAmount || 0);
    });

    const isInPeriod = (dateStr: string) => {
      const tTime = dateStr.includes("T") ? new Date(dateStr).getTime() : new Date(`${dateStr}T00:00:00`).getTime();
      return tTime >= this.startTimestamp && tTime <= this.endTimestamp;
    };

    for (const c of contributions) {
      if (this.filters.savingsGoalIds.includes(c.goalId) && isInPeriod(c.date)) {
        const isWithdrawal = c.kind === "withdrawal";
        const dir = isWithdrawal ? "in" : "out";
        const amount = Math.abs(c.amount || 0);
        const goal = selectedSavings.find(s => s.id === c.goalId);

        normalized.push({
          id: c.id,
          date: c.date,
          createdAt: c.createdAt,
          amount,
          currency: this.currencyCode,
          title: goal ? `${goal.name} ${isWithdrawal ? "Withdrawal" : "Contribution"}` : "Savings Contribution",
          description: c.notes,
          type: "savings",
          subtype: isWithdrawal ? "savings_withdrawal" : "savings_deposit",
          direction: dir,
          savingsGoalId: c.goalId,
        });

        if (isWithdrawal) withdrawn += amount;
        else contributed += amount;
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
