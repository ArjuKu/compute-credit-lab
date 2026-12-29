import { STRUCTURES } from "./defaults";
import { cents, hourly, num, pct } from "./format";
import type { Deal, DealResult, Structure, YearResult } from "./types";

export interface Scenario {
  id: number;
  deal: Deal;
  color: string;
}

export type Snapshot = { deal: Deal; result: DealResult };

// Preset scenario colors. The first five match --chart-1..5.
export const SCENARIO_COLORS = ["#1f1f1f", "#3d6fc4", "#c8742f", "#8155b5", "#2f8a85", "#c2456b", "#6f8f2f"];

/** Mix a hex color with white. amount 0 keeps the color, 1 gives white. */
export function tint(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = (value >> shift) & 255;
    return Math.round(c + (255 - c) * amount).toString(16).padStart(2, "0");
  };
  return `#${channel(16)}${channel(8)}${channel(0)}`;
}

export function scenarioName(id: number): string {
  let letters = "";
  for (let value = id + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    letters = String.fromCharCode(65 + ((value - 1) % 26)) + letters;
  }
  return `Scenario ${letters}`;
}

export const structureLabel = (structure: Structure) =>
  STRUCTURES.find((item) => item.value === structure)?.label ?? structure;

export const needsFleetCost = (deal: Deal) =>
  deal.running_cost_unit === "annual_usd" && deal.running_cost_amount === undefined;

export const fundingGap = ({ deal, result }: Snapshot) =>
  deal.loan_amount - result.purchase_cost - (deal.upfront_cost ?? 0);

/** Year cash after payment at a given rental price and utilisation, matching the engine's gross formula. */
export function cashAt(deal: Deal, price: number, utilization: number): number {
  const inflow = deal.gpu_count * deal.available_hours_per_month * 12 * utilization * price;
  const costs = deal.running_cost_unit === "percent"
    ? (inflow * (deal.running_cost_amount ?? 0)) / 100
    : deal.running_cost_unit === "annual_usd"
      ? deal.running_cost_amount ?? 0
      : deal.gpu_count * deal.running_cost_per_gpu_month * 12;
  return inflow - costs;
}

export type ScheduleColumn = { key: string; label: string; value: (row: YearResult) => number };

export const SCHEDULE_COLUMNS: ScheduleColumn[] = [
  { key: "revenue", label: "Rental revenue", value: (row) => row.cash_inflow },
  { key: "costs", label: "Running costs", value: (row) => row.running_costs },
  { key: "cash", label: "Operating cash", value: (row) => row.cash_available },
  { key: "opening", label: "Opening principal", value: (row) => row.opening_balance },
  { key: "principal", label: "Principal due", value: (row) => row.principal },
  { key: "interest", label: "Interest due", value: (row) => row.interest },
  { key: "payment", label: "Payment", value: (row) => row.payment },
  { key: "closing", label: "Principal left", value: (row) => row.closing_balance },
  { key: "after", label: "Cash after payment", value: (row) => row.cash_available - row.payment },
];

/** One plain-language formula per schedule column for a given year. */
export function scheduleFormulas(deal: Deal, row: YearResult): string[] {
  const override = deal.year_overrides.find((item) => item.year === row.year);
  const net = deal.cash_entry_mode === "net";
  const ownRevenue = net ? override?.net_cash : override?.gross_inflow;
  const ownCost = net ? override?.net_cash !== undefined : override?.running_costs !== undefined;
  const basis = deal.structure === "flat_interest" ? deal.loan_amount : row.opening_balance;
  const rule = deal.structure === "bullet" ? "All principal is due at maturity"
    : deal.structure === "partial_balloon" ? "Non-balloon principal is spread evenly before the final balloon"
    : deal.structure === "fixed_payment" ? `${cents(row.payment)} level payment minus ${cents(row.interest)} interest`
    : `${cents(deal.loan_amount)} ÷ ${deal.term_years} years`;
  return [
    ownRevenue !== undefined
      ? `Entered for year ${row.year}: ${cents(row.cash_inflow)}`
      : `${num(deal.gpu_count)} GPUs × ${num(deal.available_hours_per_month)} h × 12 × ${pct(override?.paid_utilization ?? deal.paid_utilization)} × ${hourly(override?.realized_price_per_gpu_hour ?? deal.realized_price_per_gpu_hour)} = ${cents(row.cash_inflow)}`,
    net && override?.net_cash !== undefined ? `Included in the net cash entered for year ${row.year}`
      : ownCost ? `Entered for year ${row.year}: ${cents(row.running_costs)}`
      : deal.running_cost_unit === "percent" ? `${cents(row.cash_inflow)} × ${num(deal.running_cost_amount ?? 0)}% = ${cents(row.running_costs)}`
      : `Annual fleet cost: ${cents(row.running_costs)}`,
    `${cents(row.cash_inflow)} − ${cents(row.running_costs)} = ${cents(row.cash_available)}`,
    `Principal owed before this year's payment: ${cents(row.opening_balance)}`,
    `${rule}. Due in year ${row.year}: ${cents(row.principal)}`,
    `${cents(basis)} ${deal.structure === "flat_interest" ? "original loan" : "opening principal"} × ${pct(deal.annual_interest_rate)} = ${cents(row.interest)}`,
    `${cents(row.principal)} + ${cents(row.interest)} = ${cents(row.payment)}`,
    `${cents(row.opening_balance)} − ${cents(row.principal)} = ${cents(row.closing_balance)}, if paid as scheduled`,
    `${cents(row.cash_available)} − ${cents(row.payment)} = ${cents(row.cash_available - row.payment)}`,
  ];
}

export type Metric = {
  label: string;
  value: (snapshot: Snapshot) => number | string | null;
  /** Format for numeric values; strings pass through. */
  format?: "usd" | "pct";
  /** Marks negative or adverse numbers in red. */
  adverse?: (snapshot: Snapshot) => boolean;
  formula?: (snapshot: Snapshot) => string;
};

export const BORROWER_METRICS: Metric[] = [
  { label: "Repayment schedule", value: ({ deal }) => structureLabel(deal.structure) },
  { label: "Fleet purchase", value: ({ result }) => result.purchase_cost, format: "usd",
    formula: ({ deal, result }) => `${num(deal.gpu_count)} GPUs × ${cents(deal.purchase_price_per_gpu)} = ${cents(result.purchase_cost)}` },
  { label: "Loan left after purchase", value: (snapshot) => fundingGap(snapshot), format: "usd", adverse: (snapshot) => fundingGap(snapshot) < 0,
    formula: ({ deal, result }) => `${cents(deal.loan_amount)} loan − ${cents(result.purchase_cost)} fleet − ${cents(deal.upfront_cost ?? 0)} other upfront costs` },
  { label: "Year 1 running costs", value: ({ result }) => result.rows[0]?.running_costs ?? 0, format: "usd" },
  { label: "Total interest", value: ({ result }) => result.scheduled_total_interest, format: "usd" },
  { label: "Total payments", value: ({ result }) => result.scheduled_total_payments, format: "usd",
    formula: ({ deal, result }) => `${cents(deal.loan_amount)} principal + ${cents(result.scheduled_total_interest)} interest` },
  { label: "Final payment", value: ({ result }) => result.maturity_payment, format: "usd" },
];

export const LENDER_METRICS: Metric[] = [
  { label: "Default", value: ({ deal }) => `Year ${deal.default_year}, ${deal.default_after_payment ? "after" : "before"} payment` },
  { label: "Recovery delay", value: ({ deal }) => `${deal.recovery_months} ${deal.recovery_months === 1 ? "month" : "months"}` },
  { label: "Claim at default", value: ({ result }) => result.total_claim_at_default, format: "usd",
    formula: ({ result }) => `${cents(result.principal_at_default)} principal + ${cents(result.interest_accrued_on_default)} unpaid interest` },
  { label: "Net GPU sale proceeds", value: ({ result }) => result.net_sale_proceeds, format: "usd",
    formula: ({ deal, result }) => `${num(deal.gpu_count)} GPUs × ${cents(deal.collateral_resale_per_gpu)} × (1 − ${pct(deal.sale_cost_percent)} sale costs) = ${cents(result.net_sale_proceeds)}` },
  { label: "Recovered", value: ({ result }) => result.net_recovery, format: "usd",
    formula: () => "The smaller of net sale proceeds and the claim" },
  { label: "Uncovered claim", value: ({ result }) => result.unsecured_claim, format: "usd", adverse: ({ result }) => result.unsecured_claim > 0 },
  { label: "Proceeds above claim", value: ({ result }) => result.collateral_cushion, format: "usd" },
  { label: "Lender return, annualised", value: ({ result }) => result.lender_irr_annualized, format: "pct",
    adverse: ({ result }) => (result.lender_irr_annualized ?? 0) < 0 },
  { label: "Total interest scheduled", value: ({ result }) => result.scheduled_total_interest, format: "usd" },
];
