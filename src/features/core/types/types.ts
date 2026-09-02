export type TransactionType =
  | "expense"
  | "income"
  | "transfer"
  | "loan_given"
  | "loan_received"
  | "interest"
  | "loan_payment"
  | "bill_payment"
  | "subscription"
  | "investment_buy"
  | "investment_sell"
  | "saving"
  | "refund"
  | "adjustment"
  | "investment"
  | "group_expense"
  | "group_settlement_paid"
  | "group_settlement_received"
  | "group_settlement";
export type AccountType =
  | "cash"
  | "bank"
  | "upi"
  | "credit_card"
  | "wallet"
  | "loan_account"
  | "investment";
export type BudgetPeriod = "daily" | "weekly" | "monthly";
export type RecurringType =
  | "bill"
  | "subscription"
  | "recurring_expense"
  | "recurring_income"
  | "recharge";
export type RecurringFrequency =
  "daily" | "weekly" | "monthly" | "quarterly" | "yearly" | "custom";
export type RecurringStatus = "active" | "paused" | "cancelled";
export type LoanTemplate =
  "monthly_interest" | "installment" | "emi" | "running_credit" | "flexible";
export type LoanStatus = "active" | "closed" | "defaulted";

export interface BaseModel {
  id: string; // UUID
  createdAt: number;
  updatedAt: number;

  // Soft Delete & Sync Support
  isDeleted?: boolean;
  deletedAt?: number;
  syncedAt?: number;
  version?: number;
  syncStatus?: "synced" | "pending" | "error";
}

export interface Group extends BaseModel {
  name: string;
  type: string;
  currency?: string;
  memberIds: string[]; // array of Person IDs, including the current user typically represented by "you"
}

export interface RepaymentPlan {
  type: "one-time" | "installments" | "standard-emi";
  dueDate?: string; // For one-time
  emiAmount?: number; // For installments and standard-emi
  tenureMonths?: number; // For installments and standard-emi
  interestRate?: number; // For standard-emi
  calculationType?: "reducing" | "flat"; // For standard-emi
  emiStartDate?: string; // Optional start date for the EMI schedule
}

export interface Transaction extends BaseModel {
  amount: number;
  type: TransactionType;
  category: string;
  categoryId?: string;
  account?: string;
  accountId?: string;
  toAccountId?: string;
  date: string; // ISO date string
  note?: string;
  tags?: string[];
  personId?: string;
  dueDate?: string;
  receiptUrl?: string;
  loanId?: string;
  savingsGoalId?: string;
  investmentId?: string;
  principalAmount?: number;
  interestAmount?: number;
  recurringItemId?: string;
  occurrenceId?: string;
  isPending?: boolean;
  units?: number;
  averageBuyPrice?: number;
  repaymentPlan?: RepaymentPlan;
  monthIndex?: number;
  
  // Group Split Support
  groupId?: string;
  personalShare?: number;
  splitDetails?: {
    totalAmount: number;
    payerId: string; // 'you' or a Person ID
    payeeId?: string; // 'you' or a Person ID (for group settlements)
    splitMethod: "equal" | "exact" | "percentage" | "shares";
    participants: {
      personId: string; // 'you' or a Person ID
      allocatedShare: number;
      percentage?: number;
      shares?: number;
    }[];
  };
}

export interface Account extends BaseModel {
  name: string;
  type: AccountType;
  color: string;
  balance: number;
  allowNegativeBalance?: boolean;
}

export interface Budget extends BaseModel {
  name: string;
  amount: number;
  period: BudgetPeriod;
  category: string;
  alertsEnabled: boolean;
  receiptUrl?: string;
}

export interface RecurringItem extends BaseModel {
  name: string;
  type: RecurringType;
  amount: number;
  frequency: RecurringFrequency;
  category: string;
  nextDueDate: string; // ISO date string
  customIntervalDays?: number;
  status: RecurringStatus;
  remindersEnabled: boolean;
  notes?: string;
  receiptUrl?: string; // For recurring item
}

export type OccurrenceStatus = "upcoming" | "due" | "overdue" | "paid" | "skipped";

export interface RecurringOccurrence extends BaseModel {
  recurringId: string;
  occurrenceDate: string; // ISO string representing YYYY-MM-DD
  identity: string; // recurringId_occurrenceDate
  status: OccurrenceStatus;
  amount: number;
  paidAt?: number;
  transactionId?: string;
  actualAmount?: number;
  actualDate?: string;
  accountId?: string;
  reminderDate?: string;
}

export interface Loan extends BaseModel {
  type: "given" | "received";
  personId?: string;
  name: string;
  template: LoanTemplate;
  principalAmount: number;
  interestRate: number; // percentage (yearly or monthly based on template)
  startDate: string;
  endDate?: string;
  emiAmount?: number;
  durationMonths?: number;
  notes?: string;
  receiptUrl?: string;
  emiStartDate?: string;
  status: LoanStatus;
  isArchived?: boolean;
}

export type SavingsGoalStatus = "active" | "reached" | "paused";
export interface SavingsGoal extends BaseModel {
  name: string;
  goalType?: string;
  targetAmount: number;
  currentAmount?: number;
  plannedContribution?: number;
  contributionFrequency?: "weekly" | "monthly" | "yearly";
  targetDate?: string;
  status: SavingsGoalStatus;
  accountId?: string;
  priority?: "high" | "medium" | "low";
  notes?: string;
  receiptUrl?: string;
}

export type InvestmentType =
  | "gold"
  | "stock"
  | "etf"
  | "mutual_fund"
  | "crypto"
  | "fixed_deposit"
  | "real_estate"
  | "other";
export type InvestmentStatus = "active" | "sold" | "matured" | "closed";

export type InvestmentCategory =
  | "Market Investments"
  | "Fixed Income"
  | "Precious Metals"
  | "Real Estate"
  | "Retirement"
  | "Other";

export type ValuationType = "LIVE" | "CALCULATED" | "ESTIMATED" | "MANUAL";

export interface Investment extends BaseModel {
  name: string;
  
  // New categorization
  category?: InvestmentCategory;
  subtype?: string;
  
  // Backwards compatibility / Legacy
  symbol?: string;
  type: InvestmentType; 
  
  // Values
  investedAmount?: number;
  currentValue?: number;
  valuationType?: ValuationType;
  
  // Legacy Stock Fields
  currentPrice?: number;
  units?: number;
  averageBuyPrice?: number;
  
  status: InvestmentStatus;
  accountId?: string;
  notes?: string;
  receiptUrl?: string;
  
  // New metadata
  investmentDate?: string;
  typeSpecificData?: Record<string, any>;
}

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

export interface Person extends BaseModel {
  name: string;
  phone?: string;
  email?: string;
  upiId?: string;
  avatarUrl?: string;
  notes?: string;
  receiptUrl?: string;
  relationship?: string;
  isGroupOnly?: boolean;
  isArchived?: boolean;
  archivedAt?: string;
}

export interface Category extends BaseModel {
  name: string;
  icon: string;
  color: string;
  type: "expense" | "income" | "both";
  parentId?: string;
  isHidden?: boolean;
  isArchived?: boolean;
}

export interface RecurringRule extends BaseModel {
  name: string;
  amount: number;
  type: TransactionType;
  categoryId: string;
  accountId: string;
  frequency: RecurringFrequency;
  startDate: string;
  endDate?: string;
  lastProcessed?: string;
  isActive: boolean;
}

export interface Reminder extends BaseModel {
  title: string;
  date: string; // ISO date string
  isCompleted: boolean;
  relatedEntityId?: string; // e.g. transactionId, recurringRuleId
  relatedEntityType?:
    "transaction" | "recurringRule" | "loan" | "debt" | "person";
}

export interface Tag extends BaseModel {
  name: string;
  color: string;
}

export interface Attachment extends BaseModel {
  entityId: string; // ID of the transaction, person, loan, etc.
  entityType: "transaction" | "person" | "loan" | "account";
  fileUrl: string; // local blob URL or remote URL
  fileName: string;
  fileType: string;
  fileSize: number;
}

export interface LearningCorrection extends BaseModel {
  originalMerchant: string;
  correctedMerchant?: string;
  correctedCategory?: string;
  correctedType?: TransactionType;
}

export interface NotificationHistory extends BaseModel {
  paymentId: string;
  reminderType: string; // 'three-days', 'tomorrow', 'today'
  dueDate: string;      // 'YYYY-MM-DD'
  deliveredAt: number;
}