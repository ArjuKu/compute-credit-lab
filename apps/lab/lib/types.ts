export type Structure = "bullet" | "straight_line" | "partial_balloon" | "flat_interest" | "fixed_payment";
export type CashMode = "gross" | "net";
export type Workspace = "borrower" | "lender";

export interface YearOverride {
  year: number;
  net_cash?: number;
  gross_inflow?: number;
  running_costs?: number;
  paid_utilization?: number;
  realized_price_per_gpu_hour?: number;
}

export interface Deal {
  upfront_cost?: number;
  gpu_model: string;
  gpu_count: number;
  purchase_price_per_gpu: number;
  loan_amount: number;
  annual_interest_rate: number;
  term_years: number;
  structure: Structure;
  balloon_principal: number | null;
  balloon_principal_fraction: number;
  cash_entry_mode: CashMode;
  available_hours_per_month: number;
  paid_utilization: number;
  realized_price_per_gpu_hour: number;
  running_cost_per_gpu_month: number;
  running_cost_unit?: "percent" | "annual_usd";
  running_cost_amount?: number;
  default_year: number;
  default_after_payment: boolean;
  collateral_resale_per_gpu: number;
  sale_cost_percent: number;
  recovery_months: number;
  cash_reserve: number;
  external_cash_by_year: Record<number, number>;
  year_overrides: YearOverride[];
}

export interface YearResult {
  year: number;
  opening_balance: number;
  principal: number;
  interest: number;
  payment: number;
  closing_balance: number;
  cash_inflow: number;
  running_costs: number;
  cash_available: number;
  external_cash: number;
  surplus_after_payment: number;
  shortfall: number;
  unfunded_after_external: number;
  reserve_used: number;
  dscr: number;
}

export interface DealResult {
  purchase_cost: number;
  net_sale_proceeds: number;
  scheduled_total_interest: number;
  scheduled_total_payments: number;
  first_payment: number;
  maturity_payment: number;
  maturity_balloon: number;
  rows: YearResult[];
  net_recovery: number;
  principal_at_default: number;
  interest_accrued_on_default: number;
  total_claim_at_default: number;
  unsecured_claim: number;
  collateral_cushion: number;
  recovery_percent: number;
  lender_roi_on_funded_principal: number;
  lender_irr_annualized: number | null;
  borrower_funding_gap_at_default: number;
  default_period_cash_gap: number;
  default_period_cash_surplus: number;
  dscr_by_year: (number | null)[];
  assumptions: Record<string, string>;
}

export interface AiChange {
  field: keyof Deal | "gross_inflow" | "running_costs" | "net_cash";
  value: string | number | boolean;
  reason: string;
  year: number | null;
  unit: string;
}

export interface AiProposal {
  summary: string;
  changes: AiChange[];
  needs_clarification: string[];
  updated_deal?: Deal;
  impact?: { year: number; before: number | null; after: number }[];
}
