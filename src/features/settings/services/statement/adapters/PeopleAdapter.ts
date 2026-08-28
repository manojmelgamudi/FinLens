import { db } from "@/src/features/core/db/db";
import { StatementTransaction } from "@/src/features/core/types/statement";
import { BaseAdapter, StatementSourceResult } from "./BaseAdapter";

export class PeopleAdapter extends BaseAdapter {
  async generate(): Promise<StatementSourceResult | null> {
    if (!this.filters.includedTypes.includes("people") || this.filters.personIds.length === 0) {
      return null;
    }

    const allPeople = await db.people.filter(p => !p.isDeleted).toArray();
    const allDebts = await db.loans.filter(l => !l.isDeleted).toArray();
    const transactions = await db.transactions.filter(t => !t.isDeleted).toArray();

    const normalized: StatementTransaction[] = [];
    let lent = 0, borrowed = 0, received = 0, paid = 0;

    for (const t of transactions) {
      const loan = t.loanId ? allDebts.find(l => l.id === t.loanId) : null;
      const personId = (t as any).personId || (loan && (loan as any).personId);

      if (personId && this.filters.personIds.includes(personId) && this.isTransactionInPeriod(t)) {
        // Is it actually a person related transaction?
        if (t.type.startsWith("loan_") || t.type.startsWith("group_settlement")) {
          const dir = (t.type === "loan_payment" || t.type === "loan_received" || t.type === "group_settlement_received") ? "in" : "out";
          const amount = this.getSafeAmount(t);

          normalized.push({
            id: t.id,
            date: t.date,
            createdAt: t.createdAt,
            amount,
            currency: this.currencyCode,
            title: t.note || t.category || t.type.replace("_", " "),
            description: t.note,
            type: "person",
            subtype: t.type,
            direction: dir,
            personId: personId,
          });

          if (t.type === "loan_given") lent += amount;
          else if (t.type === "loan_received") borrowed += amount;
          else if (t.type === "loan_payment" && dir === "in") received += amount;
          else if (t.type === "loan_payment" && dir === "out") paid += amount;
          else if (t.type === "group_settlement_paid") paid += amount;
          else if (t.type === "group_settlement_received") received += amount;
          // Note: "refund" for a loan_given is technically a "receive", but existing logic didn't account for it. 
          // Keeping consistent with FinLens logic, but fixing the zero-amount issue.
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
