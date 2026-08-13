import { Transaction } from "@/src/features/core/types/types";

export interface MemberBalance {
  memberId: string;
  netBalance: number; // positive = owed money, negative = owes money
}

/**
 * Calculates the net position of each member within a group based on group_expense
 * and group_settlement transactions.
 */
export function calculateGroupBalances(
  memberIds: string[],
  groupTransactions: Transaction[]
): Record<string, number> {
  // Initialize balances map
  const balances: Record<string, number> = {};
  memberIds.forEach((id) => (balances[id] = 0));
  // Ensure "you" is always present
  if (balances["you"] === undefined) {
    balances["you"] = 0;
  }

  groupTransactions.forEach((tx) => {
    if (tx.isDeleted) return;

    if (tx.type === "group_expense" && tx.splitDetails) {
      const { payerId, participants } = tx.splitDetails;
      
      // Payer's balance goes up by the total amount they paid
      if (balances[payerId] !== undefined) {
        balances[payerId] += tx.splitDetails.totalAmount;
      }

      // Everyone's balance goes down by their allocated share
      participants.forEach((p) => {
        if (balances[p.personId] !== undefined) {
          balances[p.personId] -= p.allocatedShare;
        }
      });
    } 
    else if (
      (tx.type.startsWith("group_settlement") || tx.type === "group_settlement") &&
      tx.amount
    ) {
      let payer = "you";
      let payee = tx.personId || "you";

      if (tx.splitDetails?.payerId && tx.splitDetails?.payeeId) {
        payer = tx.splitDetails.payerId;
        payee = tx.splitDetails.payeeId;
      } else if (tx.type === "group_settlement_paid") {
        payer = "you";
        payee = tx.personId || "you";
      } else if (tx.type === "group_settlement_received") {
        payer = tx.personId || "you";
        payee = "you";
      }

      if (balances[payer] !== undefined) {
        balances[payer] += tx.amount;
      }
      if (balances[payee] !== undefined) {
        balances[payee] -= tx.amount;
      }
    }
  });

  return balances;
}

export interface Debt {
  from: string;
  to: string;
  amount: number;
}

/**
 * Greedily simplifies debts to create 1-to-1 payment instructions.
 */
export function simplifyDebts(balances: Record<string, number>): Debt[] {
  const debtors = Object.entries(balances)
    .filter(([_, b]) => b < 0)
    .sort((a, b) => a[1] - b[1]); // Most negative first
    
  const creditors = Object.entries(balances)
    .filter(([_, b]) => b > 0)
    .sort((a, b) => b[1] - a[1]); // Most positive first

  const debts: Debt[] = [];
  let d = 0;
  let c = 0;

  while (d < debtors.length && c < creditors.length) {
    const debtorId = debtors[d][0];
    const debtorAmount = Math.abs(debtors[d][1]);
    
    const creditorId = creditors[c][0];
    const creditorAmount = creditors[c][1];
    
    const amountToSettle = Math.min(debtorAmount, creditorAmount);
    // format amount to 2 decimals to avoid float issues
    const safeAmount = Math.round(amountToSettle * 100) / 100;
    
    if (safeAmount > 0) {
      debts.push({
        from: debtorId,
        to: creditorId,
        amount: safeAmount
      });
    }

    debtors[d][1] += safeAmount; // gets closer to 0
    creditors[c][1] -= safeAmount;

    // advance pointers if settled
    if (Math.abs(debtors[d][1]) < 0.01) d++;
    if (creditors[c][1] < 0.01) c++;
  }

  return debts;
}

export interface SplitResult {
  personId: string;
  allocatedShare: number;
}

/**
 * Deterministically splits an amount using the "Equal" method, allocating any remainder
 * to the first participant to avoid rounding errors.
 */
export function splitEqual(amount: number, participantIds: string[]): SplitResult[] {
  if (participantIds.length === 0) return [];
  const count = participantIds.length;
  // Convert to cents to avoid JS floating point issues
  const amountCents = Math.round(amount * 100);
  const baseShareCents = Math.floor(amountCents / count);
  let remainderCents = amountCents - (baseShareCents * count);

  return participantIds.map((personId) => {
    let shareCents = baseShareCents;
    if (remainderCents > 0) {
      shareCents += 1;
      remainderCents -= 1;
    }
    return {
      personId,
      allocatedShare: shareCents / 100
    };
  });
}

/**
 * Validates an "Exact" split matches the total exactly.
 */
export function validateExactSplit(totalAmount: number, shares: { personId: string, amount: number }[]): boolean {
  const totalCents = Math.round(totalAmount * 100);
  const sharesTotalCents = shares.reduce((sum, s) => sum + Math.round(s.amount * 100), 0);
  return totalCents === sharesTotalCents;
}

/**
 * Splits based on percentages, applying remainder rounding adjustment.
 */
export function splitPercentage(totalAmount: number, percentages: { personId: string, percentage: number }[]): SplitResult[] {
  const totalCents = Math.round(totalAmount * 100);
  let remainingCents = totalCents;
  
  const results = percentages.map(p => {
    const shareCents = Math.round((p.percentage / 100) * totalCents);
    remainingCents -= shareCents;
    return {
      personId: p.personId,
      allocatedShare: shareCents / 100,
      percentage: p.percentage
    };
  });
  
  // Adjust the first participant by any leftover due to rounding
  if (remainingCents !== 0 && results.length > 0) {
    results[0].allocatedShare = (Math.round(results[0].allocatedShare * 100) + remainingCents) / 100;
  }
  
  return results;
}

/**
 * Splits based on abstract shares (e.g. 1 share, 2 shares)
 */
export function splitShares(totalAmount: number, shares: { personId: string, shares: number }[]): SplitResult[] {
  const totalShares = shares.reduce((sum, s) => sum + s.shares, 0);
  if (totalShares === 0) return shares.map(s => ({ personId: s.personId, allocatedShare: 0, shares: s.shares }));
  
  const totalCents = Math.round(totalAmount * 100);
  let remainingCents = totalCents;
  
  const results = shares.map(s => {
    const shareCents = Math.round((s.shares / totalShares) * totalCents);
    remainingCents -= shareCents;
    return {
      personId: s.personId,
      allocatedShare: shareCents / 100,
      shares: s.shares
    };
  });
  
  // Adjust the first participant by any leftover due to rounding
  if (remainingCents !== 0 && results.length > 0) {
    results[0].allocatedShare = (Math.round(results[0].allocatedShare * 100) + remainingCents) / 100;
  }
  
  return results;
}
