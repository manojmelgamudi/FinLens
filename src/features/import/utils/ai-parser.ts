import { Account, Person, Transaction, TransactionType } from "@/src/features/core/types/types";
import { DateUtils } from "@/src/features/core/utils/dateUtils";

export interface AiConfidenceScores {
  merchant: number;
  amount: number;
  date: number;
  category: number;
  paymentMethod: number;
  type: number;
  overall: number;
}

export interface AiTransaction {
  type: string;
  merchant: string;
  personName?: string;
  amount: number;
  currency?: string;
  date: string;
  time?: string;
  status?: string;
  paymentMethod?: string;
  category: string;
  notes?: string;
  referenceNumber?: string;
  accountDetails?: string;
  dueDate?: string;
  repaymentInfo?: string;
  confidenceScores: AiConfidenceScores;
}

export interface AiOutput {
  documentClassification: string;
  transactions: AiTransaction[];
}

export class ValidationEngine {
  static normalizeType(rawType: string): TransactionType {
    if (!rawType) return "expense";
    const lower = rawType.toLowerCase().trim();
    if (lower.includes("lend") || lower.includes("loan given")) return "loan_given";
    if (lower.includes("borrow") || lower.includes("loan received")) return "loan_received";
    if (lower.includes("repay") || lower.includes("loan payment") || lower.includes("emi")) return "loan_payment";
    if (lower.includes("bill") || lower.includes("recharge")) return "bill_payment";
    if (lower.includes("subscrip")) return "subscription";
    if (lower.includes("salary") || lower.includes("income") || lower.includes("deposit")) return "income";
    if (lower.includes("investment buy") || lower.includes("buy")) return "investment_buy";
    if (lower.includes("investment sell") || lower.includes("sell") || lower.includes("withdrawal")) return "investment_sell";
    if (lower.includes("transfer")) return "transfer";
    if (lower.includes("refund")) return "refund";
    if (lower.includes("saving")) return "saving";
    if (lower.includes("adjust")) return "adjustment";
    return "expense";
  }

  static validate(data: AiOutput): AiOutput {
    if (!data || !data.transactions || !Array.isArray(data.transactions)) {
      throw new Error("No transactions extracted from input.");
    }
    
    data.transactions = data.transactions.filter(tx => {
      // 1. Amount must be numeric and positive
      if (typeof tx.amount !== 'number' || isNaN(tx.amount) || tx.amount <= 0) {
        return false;
      }
      
      // 2. Merchant/Title check
      if (!tx.merchant || tx.merchant.trim().length === 0) {
        tx.merchant = tx.personName || tx.category || "Transaction";
      }
      
      // 3. Date Normalization
      if (!tx.date || isNaN(new Date(tx.date).getTime())) {
        tx.date = DateUtils.todayCalendarDate();
        if (!tx.confidenceScores) {
          tx.confidenceScores = { merchant: 100, amount: 100, date: 0, category: 80, paymentMethod: 80, type: 80, overall: 50 };
        } else {
          tx.confidenceScores.date = 0;
          tx.confidenceScores.overall = Math.min(tx.confidenceScores.overall, 50);
        }
      } else if (tx.time && !tx.date.includes("T")) {
        // Construct clean local timestamp string
        const serialized = DateUtils.serializeLocalTimestamp(`${tx.date}T${tx.time}`);
        if (serialized) tx.date = serialized;
      }
      
      // 4. Type Normalization
      tx.type = this.normalizeType(tx.type);
      
      return true;
    });

    return data;
  }
}

export class AccountMatcher {
  static match(txAccountDetails: string | undefined, accounts: Account[]): string | undefined {
    if (!accounts || accounts.length === 0) return undefined;
    if (!txAccountDetails) {
      // Return default cash account if available
      const cash = accounts.find(a => a.type === "cash" || a.name.toLowerCase() === "cash");
      return cash?.id;
    }
    
    const details = txAccountDetails.toLowerCase();
    for (const acc of accounts) {
      const name = acc.name.toLowerCase();
      if (details.includes(name) || name.includes(details)) {
        return acc.id;
      }
    }

    // Try matching bank type or UPI type
    if (details.includes("upi")) {
      const upiAcc = accounts.find(a => a.type === "upi" || a.name.toLowerCase().includes("upi"));
      if (upiAcc) return upiAcc.id;
    }
    
    return undefined;
  }
}

export class PersonMatcher {
  static match(
    txPersonName: string | undefined, 
    merchantName: string | undefined,
    notes: string | undefined,
    people: Person[]
  ): string | undefined {
    if (!people || people.length === 0) return undefined;

    const candidate = (txPersonName || "").trim().toLowerCase();
    const merchant = (merchantName || "").trim().toLowerCase();
    const note = (notes || "").trim().toLowerCase();

    for (const p of people) {
      const pName = p.name.trim().toLowerCase();
      if (candidate && (pName.includes(candidate) || candidate.includes(pName))) {
        return p.id;
      }
      if (merchant && (pName.includes(merchant) || merchant.includes(pName))) {
        return p.id;
      }
      if (note && pName.length >= 3 && note.includes(pName)) {
        return p.id;
      }
      if (p.upiId && ((candidate && candidate.includes(p.upiId.toLowerCase())) || (note && note.includes(p.upiId.toLowerCase())))) {
        return p.id;
      }
    }

    return undefined;
  }
}

export class DuplicateDetector {
  static findDuplicate(
    tx: AiTransaction,
    existingTxns: Transaction[]
  ): Transaction | undefined {
    if (!tx.date) return undefined;
    const txTime = new Date(tx.date).getTime();
    
    return existingTxns.find((existing) => {
      // 1. Reference Number / UTR exact match
      if (tx.referenceNumber && existing.note && existing.note.includes(tx.referenceNumber)) {
        return true;
      }
      
      // 2. Exact amount match
      if (Math.abs(existing.amount - tx.amount) > 0.01) return false;
      
      // 3. Date within 24 hours
      const existingTime = new Date(existing.date).getTime();
      const timeDiff = Math.abs(txTime - existingTime);
      const isWithin24Hours = timeDiff <= 24 * 60 * 60 * 1000;
      
      if (!isWithin24Hours) return false;
      
      // 4. Same normalized type or merchant match
      if (existing.type.toLowerCase() === tx.type.toLowerCase()) {
        if (tx.merchant && existing.note?.toLowerCase().includes(tx.merchant.toLowerCase())) {
          return true;
        }
        return true; // Match amount, date, and type -> potential duplicate
      }
      
      return false;
    });
  }
}

