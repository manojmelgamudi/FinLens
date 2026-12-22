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
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "yearly"
  | "custom";

export type RecurringStatus = "active" | "paused" | "stopped" | "cancelled" | "archived";

export type LoanTemplate =
  | "monthly_interest"
  | "installment"
  | "emi"
  | "running_credit"
  | "flexible";

export type LoanStatus = "active" | "closed" | "defaulted" | "cancelled";

export type ModuleIdentifier =
  | "transactions"
  | "recurring"
  | "people"
  | "groups"
  | "debts"
  | "savings"
  | "investments"
  | "budgets";

export type LifecycleActionType =
  | "create"
  | "edit"
  | "mark_paid"
  | "record_payment"
  | "partial_payment"
  | "skip"
  | "complete"
  | "cancel"
  | "archive"
  | "restore"
  | "delete"
  | "dismiss_notification"
  | "restore_notification";

export type UnifiedRecordStatus =
  | "upcoming"
  | "due_today"
  | "pending"
  | "partial"
  | "overdue"
  | "paid"
  | "completed"
  | "settled"
  | "skipped"
  | "cancelled"
  | "archived"
  | "active"
  | "paused"
  | "stopped"
  | "closed"
  | "defaulted"
  | "reached"
  | "sold"
  | "matured";

export interface PaymentHistoryEntry {
  id: string;
  amount: number;
  date: string;
  principalAmount?: number;
  interestAmount?: number;
  note?: string;
  receiptUrl?: string;
  recordedAt: number;
  idempotencyKey?: string;
}

export interface BaseModel {
  id: string; // UUID
  createdAt: number;
  updatedAt: number;

  // Authoritative Lifecycle & Ownership Support
  userId?: string;
  module?: ModuleIdentifier;
  recordType?: string;
  isArchived?: boolean;
  archivedAt?: number | string;
  cancelledAt?: number;
  completedAt?: number;
  idempotencyKey?: string;
  parentRecordId?: string;
  occurrenceRef?: string;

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
  memberIds: string[]; // array of Person IDs, including "you"
}

export interface RepaymentPlan {
  type: "one-time" | "installments" | "standard-emi" | "emi" | "interest";
  dueDate?: string;
  emiMethod?: "installment_count" | "fixed_emi";
  emiAmount?: number;
  tenureMonths?: number;
  interestRate?: number;
  calculationType?: "reducing" | "flat";
  emiStartDate?: string;
}

export interface Transaction extends BaseModel {
  title?: string;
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
  status?:
    | "completed"
    | "pending"
    | "partial"
    | "overdue"
    | "skipped"
    | "cancelled"
    | "archived";
  paidAmount?: number;
  remainingAmount?: number;
  paymentHistory?: PaymentHistoryEntry[];
  skippedAt?: number;
  units?: number;
  averageBuyPrice?: number;
  repaymentPlan?: RepaymentPlan;
  monthIndex?: number;
  customFields?: Record<string, any>;
  migratedTo?: string;

  // Group Split Support
  groupId?: string;
  personalShare?: number;
  splitDetails?: {
    totalAmount: number;
    payerId: string; // 'you' or a Person ID
    payeeId?: string; // 'you' or a Person ID
    splitMethod: "equal" | "exact" | "percentage" | "shares";
    participants: {
      personId: string;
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
  nextDueDate: string; // Acts as current/next due date (mapped from firstDueDate)
  firstDueDate?: string;
  paymentDeadline?: string; // Optional YYYY-MM-DD override or default window
  deadlineDays?: number; // Number of days after due date before overdue (default 0 = same day/after dueDate)
  customIntervalDays?: number;
  status: RecurringStatus;
  remindersEnabled: boolean;
  notes?: string;
  receiptUrl?: string;
  customFields?: Record<string, any>;
}

export type OccurrenceStatus =
  | "upcoming"
  | "pending"
  | "due" // legacy alias treated as pending
  | "overdue"
  | "partial"
  | "paid"
  | "skipped"
  | "cancelled";

export interface RecurringOccurrence extends BaseModel {
  recurringId: string;
  occurrenceDate: string; // YYYY-MM-DD or ISO date string
  paymentDeadline?: string; // YYYY-MM-DD after which occurrence becomes overdue
  identity: string; // recurringId_occurrenceDate
  status: OccurrenceStatus;
  amount: number;
  paidAmount?: number;
  remainingAmount?: number;
  paymentHistory?: PaymentHistoryEntry[];
  paidAt?: number;
  skippedAt?: number;
  transactionId?: string; // legacy optional ref
  actualAmount?: number;
  actualDate?: string;
  accountId?: string; // legacy optional ref
  reminderDate?: string;
  notes?: string;
  receiptUrl?: string;
  customFields?: Record<string, any>;
}

export type CreditorType =
  | "bank"
  | "credit_card"
  | "institution"
  | "individual"
  | "other";

export type UnifiedRepaymentType = "one-time" | "emi" | "interest";
export type EmiMethod = "installment_count" | "fixed_emi";
export type RepaymentKind =
  | "one_time"
  | "emi_installment"
  | "lump_sum"
  | "interest_only"
  | "principal_and_interest"
  | "principal_reduction";

export interface PersonAgreement extends BaseModel {
  personId: string;
  direction: "lent" | "borrowed";
  title?: string;
  principalAmount: number;
  startDate: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD (one-time)
  repaymentType: UnifiedRepaymentType;
  emiMethod?: EmiMethod;
  tenureMonths?: number;
  emiAmount?: number;
  emiStartDate?: string;
  monthlyInterestRate?: number; // % per month (e.g. 2 = 2% monthly)
  status: "active" | "settled" | "cancelled";
  settledAt?: number;
  skippedInstallments?: number[];
  category?: string;
  notes?: string;
  receiptUrl?: string;
  customFields?: Record<string, any>;
}

export interface PersonRepayment extends BaseModel {
  agreementId: string;
  personId: string;
  direction: "lent" | "borrowed";
  amount: number;
  principalAmount: number;
  interestAmount: number;
  paymentKind: RepaymentKind;
  monthIndex?: number;
  date: string; // YYYY-MM-DD
  notes?: string;
  receiptUrl?: string;
  customFields?: Record<string, any>;
}

export interface Loan extends BaseModel {
  type: "given" | "received";
  personId?: string;
  name: string;
  creditorName?: string;
  creditorType?: CreditorType;
  template: LoanTemplate;
  repaymentType?: UnifiedRepaymentType;
  emiMethod?: EmiMethod;
  principalAmount: number;
  interestRate: number; // Legacy yearly/monthly rate
  monthlyInterestRate?: number; // Monthly interest % for standalone Debts
  startDate: string;
  dueDate?: string;
  endDate?: string;
  emiAmount?: number;
  durationMonths?: number;
  category?: string;
  notes?: string;
  receiptUrl?: string;
  emiStartDate?: string;
  status: LoanStatus;
  settledAt?: number;
  skippedInstallments?: number[];
  isArchived?: boolean;
  customFields?: Record<string, any>;
}

export interface DebtRepayment extends BaseModel {
  loanId: string;
  amount: number;
  principalAmount: number;
  interestAmount: number;
  paymentKind: RepaymentKind;
  monthIndex?: number;
  date: string;
  notes?: string;
  receiptUrl?: string;
  customFields?: Record<string, any>;
}

export type SavingsGoalStatus = "active" | "reached" | "paused" | "cancelled";

export interface SavingsGoal extends BaseModel {
  name: string;
  goalType?: string;
  targetAmount: number;
  currentAmount?: number;
  plannedContribution?: number;
  contributionFrequency?: "weekly" | "monthly" | "yearly";
  startDate?: string;
  targetDate?: string;
  status: SavingsGoalStatus;
  completedAt?: number;
  accountId?: string;
  priority?: "high" | "medium" | "low";
  category?: string;
  notes?: string;
  receiptUrl?: string;
  customFields?: Record<string, any>;
}

export interface SavingsContribution extends BaseModel {
  goalId: string;
  amount: number;
  date: string;
  kind: "contribution" | "withdrawal";
  notes?: string;
  receiptUrl?: string;
  customFields?: Record<string, any>;
}

export type SimpleInvestmentType =
  | "Real Estate"
  | "Gold"
  | "Silver"
  | "Mutual Funds"
  | "Stocks"
  | "Fixed Deposits"
  | "Insurance Policies"
  | "Business Investments"
  | "Land"
  | "Other";

export type InvestmentType =
  | "gold"
  | "silver"
  | "stock"
  | "etf"
  | "mutual_fund"
  | "crypto"
  | "fixed_deposit"
  | "real_estate"
  | "insurance"
  | "business"
  | "land"
  | "other";

export type InvestmentStatus = "active" | "sold" | "matured" | "closed" | "cancelled";

export type InvestmentCategory =
  | "Market Investments"
  | "Fixed Income"
  | "Precious Metals"
  | "Real Estate"
  | "Retirement"
  | "Other"
  | string;

export type ValuationType = "LIVE" | "CALCULATED" | "ESTIMATED" | "MANUAL";

export interface InvestmentAttachment {
  fileName: string;
  fileType: string;
  fileUrl: string;
  fileSize?: number;
}

export interface Investment extends BaseModel {
  name: string;
  investmentType?: SimpleInvestmentType;
  category?: InvestmentCategory;
  subtype?: string;
  symbol?: string;
  type: InvestmentType;

  // Values
  amountInvested?: number;
  investedAmount?: number;
  currentValue?: number; // legacy field, unused in Simple Register UI
  valuationType?: ValuationType;

  // Legacy fields retained only for safe migration readability
  currentPrice?: number;
  units?: number;
  averageBuyPrice?: number;

  status: InvestmentStatus;
  accountId?: string;
  description?: string;
  notes?: string;
  receiptUrl?: string;
  attachments?: InvestmentAttachment[];
  investmentDate?: string;
  typeSpecificData?: Record<string, any>;
  customFields?: Record<string, any>;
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
  date: string;
  isCompleted: boolean;
  relatedEntityId?: string;
  relatedEntityType?:
    | "transaction"
    | "recurringRule"
    | "loan"
    | "debt"
    | "person";
}

export interface Tag extends BaseModel {
  name: string;
  color: string;
}

export interface Attachment extends BaseModel {
  entityId: string;
  entityType: "transaction" | "person" | "loan" | "account" | "investment";
  fileUrl: string;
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
  reminderType: string;
  dueDate: string;
  deliveredAt: number;
}

export type FormModuleKey =
  | "transactions"
  | "recurring"
  | "people"
  | "debts"
  | "savings"
  | "investments";

export type CustomFieldType =
  | "text"
  | "number"
  | "currency"
  | "date"
  | "dropdown"
  | "multi-select"
  | "checkbox"
  | "notes";

export interface FormFieldConfig {
  key: string;
  label: string;
  type: CustomFieldType;
  visible: boolean;
  required: boolean;
  systemRequired?: boolean;
  isCustom?: boolean;
  order: number;
  defaultValue?: any;
  options?: string[];
  placeholder?: string;
}

export interface FormConfig extends BaseModel {
  userId: string;
  module: FormModuleKey;
  version: number;
  fields: FormFieldConfig[];
}

export interface MigrationSnapshot {
  id: string;
  version: number;
  createdAt: number;
  tables: Record<string, any[]>;
  report?: Record<string, any>;
}

export interface FinancialNote extends BaseModel {
  title: string;
  content: string;
}

export interface AuditLogEntry extends BaseModel {
  recordId: string;
  module: ModuleIdentifier;
  recordType: string;
  action: LifecycleActionType;
  actorUserId: string;
  previousStatus?: string;
  newStatus?: string;
  amount?: number;
  metadata?: Record<string, any>;
  idempotencyKey?: string;
  timestamp: number;
}

export interface IdempotencyRecord {
  key: string;
  recordId: string;
  module: ModuleIdentifier;
  action: LifecycleActionType;
  status: "in_progress" | "completed" | "failed";
  resultJson?: string;
  createdAt: number;
  updatedAt: number;
}

export interface NotificationRecord extends BaseModel {
  sourceKey: string;
  module: ModuleIdentifier;
  recordId: string;
  title: string;
  subtitle?: string;
  status:
    | "active"
    | "paid"
    | "partial"
    | "skipped"
    | "cancelled"
    | "archived"
    | "completed";
  amount?: number;
  dueDate?: string;
  actionDate?: string;
  stateChangedAt: number;
  isRead?: boolean;
}