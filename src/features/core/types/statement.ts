export type StatementTransaction = {
  id: string;
  date: string;
  createdAt: number;
  amount: number;
  currency: string;
  title: string;
  description?: string;
  type:
    | "expense"
    | "income"
    | "recurring"
    | "person"
    | "group"
    | "debt"
    | "account"
    | "investment"
    | "savings"
    | "budget";
  subtype?: string;
  sourceType?: string;
  sourceId?: string;
  sourceName?: string;
  direction: "in" | "out" | "neutral";
  status?: "completed" | "pending" | "overdue";
  accountId?: string;
  personId?: string;
  debtId?: string;
  investmentId?: string;
  savingsGoalId?: string;
  groupId?: string;
};

export type StatementFilters = {
  startDate: string;
  endDate: string;
  includedTypes: string[];
  accountIds: string[];
  archivedAccountIds: string[];
  personIds: string[];
  debtIds: string[];
  investmentIds: string[];
  savingsGoalIds: string[];
  groupIds: string[];
};
