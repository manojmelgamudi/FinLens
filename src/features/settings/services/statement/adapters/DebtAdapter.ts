import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class DebtAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("debts") || this.filters.debtIds.length === 0) {
      return null;
    }

    const allDebts = await db.loans.filter(l => !l.isDeleted).toArray();
    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    
    // Debt metrics:
    // Total Debt is a CURRENT STATE metric (principal amount) of selected debts.
    // Payments is a PERIOD ACTIVITY metric.
    let totalDebt = 0;
    let payments = 0;

    const selectedDebts = allDebts.filter(d => this.filters.debtIds.includes(d.id));
    selectedDebts.forEach(d => {
      totalDebt += (d.principalAmount || 0);
    });

    for (const t of transactions) {
      if (t.loanId && this.filters.debtIds.includes(t.loanId) && this.isTransactionInPeriod(t)) {
        const dir = t.type.includes("payment") ? "in" : "out";
        const amount = this.getSafeAmount(t);
        
        normalized.push({
          id: t.id,
          date: t.date,
          createdAt: t.createdAt,
          amount,
          currency: this.currencyCode,
          title: t.note || t.category || t.type.replace("_", " "),
          description: t.note,
          type: "debt",
          subtype: t.type,
          direction: dir,
          debtId: t.loanId,
        });

        // Any transaction mapped to this debt in the period counts as activity (payments).
        // It might be a payment received or payment made.
        payments += amount;
      }
    }

    return {
      sourceType: "debts",
      transactions: normalized,
      summary: {
        totalDebt,
        payments
      }
    };
  }
}
