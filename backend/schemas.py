"""Validated request and response schemas used by the API."""

from typing import Literal

from pydantic import BaseModel, Field, model_validator

LoanStructure = Literal["bullet", "straight_line", "partial_balloon", "flat_interest", "fixed_payment"]
CashEntryMode = Literal["net", "gross"]


class YearCashInput(BaseModel):
    year: int = Field(ge=1, le=15)
    net_cash: float | None = Field(default=None, ge=0, le=10_000_000_000)
    gross_inflow: float | None = Field(default=None, ge=0, le=10_000_000_000)
    running_costs: float | None = Field(default=None, ge=0, le=10_000_000_000)
    paid_utilization: float | None = Field(default=None, ge=0, le=1)
    realized_price_per_gpu_hour: float | None = Field(default=None, ge=0, le=100_000)


class DealInput(BaseModel):
    upfront_cost: float = Field(default=0, ge=0, le=10_000_000_000)
    gpu_model: str = Field(default="NVIDIA H100 80 GB PCIe", min_length=1, max_length=100)
    gpu_count: int = Field(default=1000, ge=1, le=10_000_000)
    purchase_price_per_gpu: float = Field(default=30_000, gt=0, le=10_000_000)
    loan_amount: float = Field(default=10_000_000, gt=0, le=10_000_000_000)
    annual_interest_rate: float = Field(default=0.10, ge=0, le=1)
    term_years: int = Field(default=5, ge=1, le=15)
    structure: LoanStructure = "bullet"
    balloon_principal: float | None = Field(default=None, ge=0, le=10_000_000_000)
    balloon_principal_fraction: float = Field(default=0.60, gt=0, le=1)
    cash_entry_mode: CashEntryMode = "gross"
    available_hours_per_month: float = Field(default=700, ge=0, le=744)
    paid_utilization: float = Field(default=0.60, ge=0, le=1)
    realized_price_per_gpu_hour: float = Field(default=2.89, ge=0, le=100_000)
    running_cost_per_gpu_month: float = Field(default=1_200, ge=0, le=10_000_000)
    running_cost_unit: Literal["percent", "annual_usd"] | None = None
    running_cost_amount: float = Field(default=18, ge=0, le=1_000_000_000_000)
    default_year: int = Field(default=2, ge=1, le=15)
    default_after_payment: bool = True
    collateral_resale_per_gpu: float = Field(default=7_000, ge=0, le=10_000_000)
    sale_cost_percent: float = Field(default=0.08, ge=0, le=1)
    recovery_months: int = Field(default=6, ge=0, le=120)
    cash_reserve: float = Field(default=0, ge=0, le=10_000_000_000)
    external_cash_by_year: dict[int, float] = Field(default_factory=dict)
    year_overrides: list[YearCashInput] = Field(default_factory=list, max_length=15)

    @model_validator(mode="after")
    def validate_scenario(self) -> "DealInput":
        if self.running_cost_unit == "percent" and self.running_cost_amount > 100:
            raise ValueError("Running cost percentage cannot exceed 100.")
        if self.default_year > self.term_years:
            raise ValueError("Default date must be within the loan term.")
        if self.balloon_principal is not None and self.balloon_principal > self.loan_amount:
            raise ValueError("Balloon principal cannot exceed the loan amount.")
        override_years = [item.year for item in self.year_overrides]
        if any(year > self.term_years for year in override_years):
            raise ValueError("Cash overrides must fall within the loan term.")
        if len(set(override_years)) != len(override_years):
            raise ValueError("Each projection year can only be entered once.")
        if any(year < 1 or year > self.term_years for year in self.external_cash_by_year):
            raise ValueError("Additional cash entries must fall within the loan term.")
        if any(amount < 0 for amount in self.external_cash_by_year.values()):
            raise ValueError("Additional cash cannot be negative.")
        if self.cash_entry_mode == "net" and any(
            item.net_cash is None for item in self.year_overrides
        ):
            raise ValueError("Net cash mode requires a net cash value for each override year.")
        return self


class AiProposalRequest(BaseModel):
    user_request: str = Field(min_length=5, max_length=600)
    current_deal: DealInput


class HealthResponse(BaseModel):
    status: str
    ai_configured: bool


class DealResult(BaseModel):
    purchase_cost: float
    net_sale_proceeds: float
    scheduled_total_interest: float
    scheduled_total_payments: float
    first_payment: float
    maturity_payment: float
    maturity_balloon: float
    rows: list[dict[str, float | int]]
    net_recovery: float
    principal_at_default: float
    interest_accrued_on_default: float
    total_claim_at_default: float
    unsecured_claim: float
    collateral_cushion: float
    recovery_percent: float
    lender_roi_on_funded_principal: float
    lender_irr_annualized: float | None
    borrower_funding_gap_at_default: float
    default_period_cash_gap: float
    default_period_cash_surplus: float
    dscr_by_year: list[float | None]
    assumptions: dict[str, str]
