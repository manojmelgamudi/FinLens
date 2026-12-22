import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class DebtAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("debts") || this.filters.debtIds.length === 0) {
      return null;
    }

    const allDebts = await db.loans.filter(l => !l.isDeleted).toArray();
    const debtRepayments = await db.debtRepayments.filter(r => !r.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    let totalDebt = 0;
    let payments = 0;

    const selectedDebts = allDebts.filter(d => this.filters.debtIds.includes(d.id));
    selectedDebts.forEach(d => {
      totalDebt += (d.principalAmount || 0);
    });

    const isInPeriod = (dateStr: string) => {
      const tTime = dateStr.includes("T") ? new Date(dateStr).getTime() : new Date(`${dateStr}T00:00:00`).getTime();
      return tTime >= this.startTimestamp && tTime <= this.endTimestamp;
    };

    for (const r of debtRepayments) {
      if (this.filters.debtIds.includes(r.loanId) && isInPeriod(r.date)) {
        const loan = selectedDebts.find(d => d.id === r.loanId);
        const dir = loan?.type === "given" ? "in" : "out";
        const amount = Math.abs(r.amount || 0);
        normalized.push({
          id: r.id,
          date: r.date,
          createdAt: r.createdAt,
          amount,
          currency: this.currencyCode,
          title: loan ? `${loan.name} Payment` : "Debt Payment",
          description: r.notes,
          type: "debt",
          subtype: r.paymentKind,
          direction: dir,
          debtId: r.loanId,
        });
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
