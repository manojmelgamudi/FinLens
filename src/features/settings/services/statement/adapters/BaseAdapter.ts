import { StatementFilters, StatementTransaction } from "@/src/features/core/types/statement";
import { Transaction } from "@/src/features/core/types/types";

export interface StatementSourceResult {
  sourceType: string;
  transactions: StatementTransaction[];
  summary: Record<string, any>;
}

export abstract class BaseAdapter {
  protected currencyCode: string = "INR"; 
  protected startTimestamp: number;
  protected endTimestamp: number;
  protected filters: StatementFilters;

  constructor(filters: StatementFilters, startTimestamp: number, endTimestamp: number, currencyCode: string) {
    this.filters = filters;
    this.startTimestamp = startTimestamp;
    this.endTimestamp = endTimestamp;
    this.currencyCode = currencyCode;
  }

  abstract generate(): Promise<StatementSourceResult | null>;

  protected isTransactionInPeriod(t: Transaction): boolean {
    const tTime = t.date.includes("T") ? new Date(t.date).getTime() : new Date(`${t.date}T00:00:00`).getTime();
    return tTime >= this.startTimestamp && tTime <= this.endTimestamp;
  }
  
  protected getSafeAmount(t: Transaction): number {
    let rawAmount = t.amount;
    if (!rawAmount && typeof (t as any).principalAmount === "number") rawAmount = (t as any).principalAmount;
    if (!rawAmount && typeof (t as any).paidAmount === "number") rawAmount = (t as any).paidAmount;
    if (!rawAmount && typeof (t as any).value === "number") rawAmount = (t as any).value;
    let tAmount = Number(rawAmount);
    return Number.isFinite(tAmount) ? Math.abs(tAmount) : 0;
  }
}
