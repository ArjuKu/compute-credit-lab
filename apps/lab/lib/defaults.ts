import type { Deal } from "./types";

export const DEFAULT_DEAL: Deal = {
  gpu_model: "NVIDIA H100 80 GB PCIe",
  gpu_count: 333,
  purchase_price_per_gpu: 30_000,
  loan_amount: 10_000_000,
  annual_interest_rate: 0.10,
  term_years: 5,
  structure: "bullet",
  balloon_principal: null,
  balloon_principal_fraction: 0.60,
  cash_entry_mode: "gross",
  available_hours_per_month: 700,
  paid_utilization: 0.60,
  realized_price_per_gpu_hour: 2.89,
  running_cost_per_gpu_month: 0,
  running_cost_unit: "percent",
  running_cost_amount: 18,
  default_year: 2,
  default_after_payment: true,
  collateral_resale_per_gpu: 7_608.695652173913,
  sale_cost_percent: 0.08,
  recovery_months: 6,
  cash_reserve: 0,
  external_cash_by_year: {},
  year_overrides: [],
};

export const STRUCTURES = [
  { value: "bullet", label: "Bullet", detail: "Principal due at maturity" },
  { value: "straight_line", label: "Equal principal", detail: "Principal paid evenly" },
  { value: "partial_balloon", label: "Partial + balloon", detail: "Some now, balance at maturity" },
  { value: "flat_interest", label: "Flat interest", detail: "Interest on the original loan amount" },
  { value: "fixed_payment", label: "Fixed annual payment", detail: "Level payments, interest on remaining principal" },
] as const;
