import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class PeopleAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("people") || this.filters.personIds.length === 0) {
      return null;
    }

    const allDebts = await db.loans.filter(l => !l.isDeleted).toArray();
    const agreements = await db.peopleAgreements.filter(a => !a.isDeleted).toArray();
    const repayments = await db.peopleRepayments.filter(r => !r.isDeleted).toArray();
    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    let lent = 0, borrowed = 0, received = 0, paid = 0;

    const isInPeriod = (dateStr: string) => {
      const tTime = dateStr.includes("T") ? new Date(dateStr).getTime() : new Date(`${dateStr}T00:00:00`).getTime();
      return tTime >= this.startTimestamp && tTime <= this.endTimestamp;
    };

    for (const ag of agreements) {
      if (this.filters.personIds.includes(ag.personId) && isInPeriod(ag.startDate)) {
        const dir = ag.direction === "borrowed" ? "in" : "out";
        const amount = Math.abs(ag.principalAmount || 0);
        normalized.push({
          id: ag.id,
          date: ag.startDate,
          createdAt: ag.createdAt,
          amount,
          currency: this.currencyCode,
          title: ag.title || (ag.direction === "lent" ? "Money Lent" : "Money Borrowed"),
          description: ag.notes,
          type: "person",
          subtype: ag.direction === "lent" ? "loan_given" : "loan_received",
          direction: dir,
          personId: ag.personId,
        });
        if (ag.direction === "lent") lent += amount;
        else borrowed += amount;
      }
    }

    for (const rep of repayments) {
      if (this.filters.personIds.includes(rep.personId) && isInPeriod(rep.date)) {
        const dir = rep.direction === "lent" ? "in" : "out";
        const amount = Math.abs(rep.amount || 0);
        normalized.push({
          id: rep.id,
          date: rep.date,
          createdAt: rep.createdAt,
          amount,
          currency: this.currencyCode,
          title: rep.direction === "lent" ? "Repayment Received" : "Repayment Paid",
          description: rep.notes,
          type: "person",
          subtype: "loan_payment",
          direction: dir,
          personId: rep.personId,
        });
        if (dir === "in") received += amount;
        else paid += amount;
      }
    }

    for (const t of transactions) {
      if (t.migratedTo) continue;
      const loan = t.loanId ? allDebts.find(l => l.id === t.loanId) : null;
      const personId = (t as any).personId || (loan && (loan as any).personId);

      if (personId && this.filters.personIds.includes(personId) && this.isTransactionInPeriod(t)) {
        if (t.type.startsWith("group_settlement")) {
          const dir = t.type === "group_settlement_received" ? "in" : "out";
          const amount = this.getSafeAmount(t);
          normalized.push({
            id: t.id,
            date: t.date,
            createdAt: t.createdAt,
            amount,
            currency: this.currencyCode,
            title: t.title || t.category || t.type.replace(/_/g, " "),
            description: t.note,
            type: "person",
            subtype: t.type,
            direction: dir,
            personId,
          });
          if (dir === "in") received += amount;
          else paid += amount;
        }
      }
    }

    return {
      sourceType: "people",
      transactions: normalized,
      summary: {
        lent,
        borrowed,
        received,
        paid
      }
    };
  }
}
