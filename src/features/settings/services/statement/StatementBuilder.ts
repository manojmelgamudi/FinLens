import { StatementFilters, StatementTransaction } from "@/src/features/core/types/statement";
import { PeopleAdapter } from "./adapters/PeopleAdapter";
import { DebtAdapter } from "./adapters/DebtAdapter";
import { InvestmentAdapter } from "./adapters/InvestmentAdapter";
import { RecurringAdapter } from "./adapters/RecurringAdapter";
import { AccountAdapter } from "./adapters/AccountAdapter";
import { SavingsGoalAdapter } from "./adapters/SavingsGoalAdapter";
import { GroupAdapter } from "./adapters/GroupAdapter";
import { ExpenseIncomeAdapter } from "./adapters/ExpenseIncomeAdapter";
import { StatementSourceResult } from "./adapters/BaseAdapter";

export interface CombinedStatementResult {
  transactions: StatementTransaction[];
  summary: {
    count: number;
    expenses?: { total: number };
    income?: { total: number };
    people?: { lent: number; borrowed: number; received: number; paid: number };
    debts?: { totalDebt: number; payments: number };
    accounts?: { moneyIn: number; moneyOut: number; netActivity: number };
    investments?: { invested: number; currentValue: number; gain: number };
    savings?: { contributed: number; withdrawn: number; netSaved: number; currentSaved: number; target: number };
    groups?: { expenses: number; settlementsPaid: number; settlementsReceived: number };
  };
}

export class StatementBuilder {
  private filters: StatementFilters;
  private startTimestamp: number;
  private endTimestamp: number;
  private currencyCode: string;

  constructor(filters: StatementFilters, startTimestamp: number, endTimestamp: number, currencyCode: string) {
    this.filters = filters;
    this.startTimestamp = startTimestamp;
    this.endTimestamp = endTimestamp;
    this.currencyCode = currencyCode;
  }

  async build(): Promise<CombinedStatementResult> {
    const results: StatementSourceResult[] = [];

    const adapters = [
      new ExpenseIncomeAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode, true), // Expenses
      new ExpenseIncomeAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode, false), // Income
      new PeopleAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode),
      new DebtAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode),
      new InvestmentAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode),
      new RecurringAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode),
      new AccountAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode, false), // Active Accounts
      new AccountAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode, true), // Archived Accounts
      new SavingsGoalAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode),
      new GroupAdapter(this.filters, this.startTimestamp, this.endTimestamp, this.currencyCode),
    ];

    for (const adapter of adapters) {
      const res = await adapter.generate();
      if (res) {
        results.push(res);
      }
    }

    // Deduplicate and combine transactions
    const uniqueTxMap = new Map<string, StatementTransaction>();
    results.forEach(res => {
      res.transactions.forEach(t => {
        if (!uniqueTxMap.has(t.id)) {
          uniqueTxMap.set(t.id, t);
        }
      });
    });

    const allTransactions = Array.from(uniqueTxMap.values());

    // Final sorting
    allTransactions.sort((a, b) => {
      const aDate = a.date.includes("T") ? a.date : `${a.date}T00:00:00`;
      const bDate = b.date.includes("T") ? b.date : `${b.date}T00:00:00`;
      const timeDiff = new Date(bDate).getTime() - new Date(aDate).getTime();
      if (timeDiff !== 0) return timeDiff;
      if (b.createdAt !== a.createdAt) return b.createdAt - a.createdAt;
      return b.id.localeCompare(a.id);
    });

    // Combine summaries
    const finalSummary: CombinedStatementResult["summary"] = { count: allTransactions.length };

    results.forEach(res => {
      if (res.sourceType === "expenses") finalSummary.expenses = res.summary as any;
      else if (res.sourceType === "income") finalSummary.income = res.summary as any;
      else if (res.sourceType === "people") finalSummary.people = res.summary as any;
      else if (res.sourceType === "debts") finalSummary.debts = res.summary as any;
      else if (res.sourceType === "investments") finalSummary.investments = res.summary as any;
      else if (res.sourceType === "savings") finalSummary.savings = res.summary as any;
      else if (res.sourceType === "groups") finalSummary.groups = res.summary as any;
      else if (res.sourceType === "accounts") {
        if (!finalSummary.accounts) finalSummary.accounts = { moneyIn: 0, moneyOut: 0, netActivity: 0 };
        finalSummary.accounts.moneyIn += res.summary.moneyIn;
        finalSummary.accounts.moneyOut += res.summary.moneyOut;
        finalSummary.accounts.netActivity += res.summary.netActivity;
      }
      else if (res.sourceType === "archivedAccounts") {
        if (!finalSummary.accounts) finalSummary.accounts = { moneyIn: 0, moneyOut: 0, netActivity: 0 };
        finalSummary.accounts.moneyIn += res.summary.moneyIn;
        finalSummary.accounts.moneyOut += res.summary.moneyOut;
        finalSummary.accounts.netActivity += res.summary.netActivity;
      }
    });

    return {
      transactions: allTransactions,
      summary: finalSummary,
    };
  }
}
