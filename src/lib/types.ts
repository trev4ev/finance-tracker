export type AccountType =
  | "checking"
  | "savings"
  | "credit"
  | "cash"
  | "investment"
  | "loan"
  | "other";

export type TransactionType = "income" | "expense" | "transfer";

export type CategoryKind = "income" | "expense";

export type DataSource = "manual" | "plaid";

export type BalanceSource = DataSource | "computed";

export interface AccountBalance {
  id: string;
  accountId: string;
  current: number | null;
  available: number | null;
  currency: string;
  source: BalanceSource;
  asOf: string;
}

export type BenefitFrequency = "monthly" | "quarterly" | "semiannual" | "annual";

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  startingBalance: number;
  currentBalance: number | null;
  availableBalance: number | null;
  currency: string;
  source: DataSource;
  plaidAccountId: string | null;
  plaidItemId: string | null;
  institutionName: string | null;
  mask: string | null;
  lastSyncedAt: string | null;
  /** False when the last `/accounts/get` for this Item omitted the card. */
  inLastPlaidSync: boolean;
}

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  color: string;
}

export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  /** Bank/posted amount. Stays put when you lower `amount` to your share. */
  originalAmount: number;
  type: TransactionType;
  accountId: string;
  categoryId: string | null;
  toAccountId: string | null;
  notes: string;
  source: DataSource;
  plaidTransactionId: string | null;
  pending: boolean;
  /** Explicitly marked by the user. Viewing a page never sets this. */
  reviewed: boolean;
  merchantName: string | null;
  plaidCategory: string | null;
}

/** Form and seed payloads; `normalizeTransaction` fills Plaid/source fields. */
export type TransactionInput = Pick<
  Transaction,
  | "date"
  | "description"
  | "amount"
  | "type"
  | "accountId"
  | "categoryId"
  | "toAccountId"
  | "notes"
> &
  Partial<Transaction>;

export interface CardBenefit {
  id: string;
  accountId: string;
  name: string;
  frequency: BenefitFrequency;
  expectedAmount: number | null;
  /** 1–12. Start month for quarterly/semiannual/annual cycles; ignored for monthly. */
  cycleStartMonth: number;
  notes: string;
  active: boolean;
}

export type BenefitRedemptionStatus = "used" | "in_progress";

export interface BenefitRedemption {
  id: string;
  benefitId: string;
  /** YYYY-MM for the period this redemption counts toward. */
  periodStart: string;
  usedOn: string;
  transactionId: string | null;
  amount: number | null;
  notes: string;
  /** `in_progress`: purchase made, statement credit has not posted yet. */
  status: BenefitRedemptionStatus;
}

export interface PlaidItem {
  id: string;
  institutionName: string | null;
  status: string;
  lastSyncedAt: string | null;
}

export interface CategoryRule {
  id: string;
  /** Lowercased merchant name, or description when merchant is blank. */
  merchantKey: string;
  categoryId: string;
}

export interface FinanceState {
  accounts: Account[];
  categories: Category[];
  transactions: Transaction[];
  cardBenefits: CardBenefit[];
  benefitRedemptions: BenefitRedemption[];
  plaidItems: PlaidItem[];
  accountBalances: AccountBalance[];
  categoryRules: CategoryRule[];
}

export const ACCOUNT_TYPES: { value: AccountType; label: string }[] = [
  { value: "checking", label: "Checking" },
  { value: "savings", label: "Savings" },
  { value: "credit", label: "Credit card" },
  { value: "cash", label: "Cash" },
  { value: "investment", label: "Investment" },
  { value: "loan", label: "Loan" },
  { value: "other", label: "Other" },
];

export const BENEFIT_FREQUENCIES: { value: BenefitFrequency; label: string }[] = [
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Quarterly" },
  { value: "semiannual", label: "Every 6 months" },
  { value: "annual", label: "Yearly" },
];
