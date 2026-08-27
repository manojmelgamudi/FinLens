export type SearchResultType =
  | "transaction"
  | "person"
  | "account"
  | "debt"
  | "investment"
  | "saving_goal"
  | "budget"
  | "category"
  | "recurring"
  | "archived_account";

export interface GlobalSearchItem {
  id: string;
  type: SearchResultType;
  title: string;
  subtitle?: string;
  searchableText: string;
  amount?: number;
  date?: string | number; // ISO string or timestamp
  entityId?: string; // Original database ID
  route?: string;
  metadata?: Record<string, any>;
  matchScore?: number; // Used for ranking
}
