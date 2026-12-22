import { Transaction, Person, Group, RecurringItem, Investment, Loan, Account } from "@/src/features/core/types/types";

export interface TransactionDisplay {
  primaryLabel: string;
  secondaryLabel: string;
}

export interface TransactionDisplayContext {
  people?: Person[];
  groups?: Group[];
  recurringItems?: RecurringItem[];
  investments?: Investment[];
  loans?: Loan[];
  accounts?: Account[];
  hidePersonName?: boolean;
  transactions?: Transaction[];
}

export function resolveTransactionDisplay(t: Transaction, context?: TransactionDisplayContext): TransactionDisplay {
  let primaryLabel = t.title || (t as any).merchantName || (t as any).merchant || "";
  let secondaryLabel = t.category || "";

  // 1. Recurring Item
  if (t.recurringItemId && context?.recurringItems) {
    const recurring = context.recurringItems.find(r => r.id === t.recurringItemId);
    if (recurring) {
      primaryLabel = recurring.name;
    }
  }
  
  // 2. Investment
  if (t.investmentId && context?.investments) {
    const investment = context.investments.find(i => i.id === t.investmentId);
    if (investment) {
      primaryLabel = investment.name;
      secondaryLabel = t.type === "investment_buy" ? "Investment Purchase" : (t.type === "investment_sell" ? "Investment Sell" : t.category);
    }
  }
  
  // 3. Debt/Loan
  if (t.loanId && context?.loans) {
    const loan = context.loans.find(l => l.id === t.loanId);
    if (loan) {
      primaryLabel = loan.name;
      secondaryLabel = t.type === "loan_payment" ? "Loan Payment" : (t.type === "refund" ? "Loan Refund" : t.category);
    }
  }

  // 4. People (Repayments, Lends, Borrows)
  if (t.personId && context?.people) {
    const person = context.people.find(p => p.id === t.personId);
    if (person) {
      if (!primaryLabel) {
        if (t.type === "loan_given") primaryLabel = `Lent to ${person.name}`;
        else if (t.type === "loan_received") primaryLabel = `Borrowed from ${person.name}`;
        else if (t.type === "loan_payment" || t.type === "refund") {
          let parentName = "";
          if (t.loanId && context?.transactions) {
            const parentTx = context.transactions.find(tx => tx.id === t.loanId);
            if (parentTx && (parentTx.title || (parentTx as any).merchantName)) {
              parentName = parentTx.title || (parentTx as any).merchantName;
            }
          }
          primaryLabel = parentName ? `Repayment for ${parentName}` : (t.type === "loan_payment" ? `Repayment to ${person.name}` : `Refund from ${person.name}`);
        }
        else if (t.type.startsWith("group_settlement") || t.type === "group_settlement") {
          const payerId = t.splitDetails?.payerId || (t.type === "group_settlement_paid" ? "you" : t.personId);
          const payeeId = t.splitDetails?.payeeId || (t.type === "group_settlement_paid" ? t.personId : "you");
          const payerName = payerId === "you" ? "You" : context.people?.find(p => p.id === payerId)?.name || person.name;
          const payeeName = payeeId === "you" ? "You" : context.people?.find(p => p.id === payeeId)?.name || person.name;
          primaryLabel = `${payerName} paid ${payeeName}`;
        }
        else primaryLabel = t.category || "Transaction";
      }
      if (!context?.hidePersonName && !secondaryLabel.includes(person.name) && primaryLabel !== person.name && !primaryLabel.includes(person.name)) {
        secondaryLabel = t.category && t.category !== "Person Ledger" ? `${person.name} · ${t.category}` : person.name;
      }
    }
  }

  // 5. Groups
  if (t.groupId && context?.groups) {
    const group = context.groups.find(g => g.id === t.groupId);
    if (group) {
      if (!secondaryLabel.includes(group.name) && primaryLabel !== group.name && !primaryLabel.includes(group.name)) {
         secondaryLabel = t.category ? `${group.name} · ${t.category}` : group.name;
      }
    }
  }
  
  // 6. Transfer
  if (t.type === "transfer" && context?.accounts) {
     const fromAcc = context.accounts.find(a => a.id === t.accountId);
     const toAcc = context.accounts.find(a => a.id === t.toAccountId);
     if (fromAcc && toAcc && !primaryLabel) {
        primaryLabel = `${fromAcc.name} → ${toAcc.name}`;
        secondaryLabel = "Transfer";
     }
  }

  // 7. Fallback logic if there's no title/description and no resolved primary label
  if (!primaryLabel) {
    if (t.category) {
      primaryLabel = t.category;
      secondaryLabel = ""; // Avoid duplicate
    } else {
      primaryLabel = "Transaction";
    }
  }

  // Normalize EMI strings for backward compatibility
  if (primaryLabel.startsWith("EMI Receive from ")) {
    primaryLabel = primaryLabel.replace("EMI Receive from ", "Receive EMI from ");
  } else if (primaryLabel.startsWith("EMI Payment to ")) {
    primaryLabel = primaryLabel.replace("EMI Payment to ", "Pay EMI to ");
  }

  // Deduplicate secondary if it matches primary
  if (primaryLabel.toLowerCase() === secondaryLabel.toLowerCase()) {
    secondaryLabel = ""; 
  }
  
  if (secondaryLabel === "Person Ledger") {
    secondaryLabel = "";
  }

  return { primaryLabel, secondaryLabel };
}
