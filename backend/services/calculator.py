"""Deterministic loan, operating-cash, collateral, and return calculations."""

from __future__ import annotations

from collections.abc import Sequence
from math import isfinite

from schemas import DealInput, DealResult

EPSILON = 1e-9


def principal_schedule(deal: DealInput) -> list[float]:
    """Return annual principal instalments for the selected repayment structure."""
    term, loan = deal.term_years, deal.loan_amount
    if deal.structure == "bullet":
        return [0.0] * (term - 1) + [loan]
    if deal.structure in ("straight_line", "flat_interest") or (
        deal.structure == "fixed_payment" and deal.annual_interest_rate == 0
    ):
        instalment = loan / term
        return [instalment] * (term - 1) + [loan - instalment * (term - 1)]
    if deal.structure == "fixed_payment":
        rate = deal.annual_interest_rate
        # Present value of a dollar paid at each year-end.
        payment = loan / sum((1 + rate) ** -year for year in range(1, term + 1))
        balance = loan
        instalments = []
        for _ in range(term - 1):
            principal = payment - balance * rate
            instalments.append(principal)
            balance -= principal
        return instalments + [balance]
    if term == 1:
        return [loan]
    balloon = deal.balloon_principal
    if balloon is None:
        balloon = loan * deal.balloon_principal_fraction
    balloon = min(loan, max(0.0, balloon))
    years_before = term - 1
    annual = (loan - balloon) / years_before if years_before else loan
    return [annual] * years_before + [balloon]


def _year_cash(deal: DealInput, year: int) -> tuple[float, float]:
    """Return annual cash inflow and costs from explicit net or gross assumptions."""
    override = next((item for item in deal.year_overrides if item.year == year), None)
    if override is not None and deal.cash_entry_mode == "net":
        return float(override.net_cash or 0.0), 0.0
    utilisation = deal.paid_utilization
    price = deal.realized_price_per_gpu_hour
    if override is not None:
        if override.paid_utilization is not None:
            utilisation = override.paid_utilization
        if override.realized_price_per_gpu_hour is not None:
            price = override.realized_price_per_gpu_hour
    inflow = (
        deal.gpu_count
        * deal.available_hours_per_month
        * 12
        * utilisation
        * price
    )
    if override is not None and override.gross_inflow is not None:
        inflow = override.gross_inflow
    if override is not None and override.running_costs is not None:
        costs = override.running_costs
    elif deal.running_cost_unit == "percent":
        costs = inflow * deal.running_cost_amount / 100
    elif deal.running_cost_unit == "annual_usd":
        costs = deal.running_cost_amount
    else:
        costs = deal.gpu_count * deal.running_cost_per_gpu_month * 12
    return inflow, costs


def _npv(rate: float, cash_flows: Sequence[float]) -> float:
    if rate <= -1:
        return float("-inf")
    return sum(amount / ((1 + rate) ** period) for period, amount in enumerate(cash_flows))


def _irr(cash_flows: Sequence[float]) -> float | None:
    """Solve annual IRR for dated annual cash flows with bounded bisection."""
    if len(cash_flows) < 2 or not any(x < 0 for x in cash_flows) or not any(
        x > 0 for x in cash_flows
    ):
        return None
    low, high = -0.999, 1.0
    while _npv(high, cash_flows) > 0 and high < 1_000_000:
        high = high * 2 + 1
    if _npv(low, cash_flows) * _npv(high, cash_flows) > 0:
        return None
    for _ in range(180):
        mid = (low + high) / 2
        if _npv(mid, cash_flows) > 0:
            low = mid
        else:
            high = mid
    result = (low + high) / 2
    return result if isfinite(result) else None


def calculate_deal(deal: DealInput) -> DealResult:
    """Calculate an upfront-funded facility under explicit user assumptions."""
    principal_payments = principal_schedule(deal)
    balance = deal.loan_amount
    rows: list[dict[str, float | int]] = []
    dscr_by_year: list[float | None] = []
    total_interest = 0.0
    total_payments = 0.0
    first_payment = 0.0
    maturity_payment = 0.0
    maturity_balloon = 0.0
    cumulative_gap = 0.0
    reserve_remaining = deal.cash_reserve
    principal_at_default = 0.0
    accrued_default_interest = 0.0
    default_claim = 0.0
    default_cash_gap = 0.0
    default_cash_surplus = 0.0

    for year, principal_due in enumerate(principal_payments, start=1):
        opening = balance
        interest_basis = deal.loan_amount if deal.structure == "flat_interest" else opening
        interest_due = interest_basis * deal.annual_interest_rate
        payment_due = principal_due + interest_due
        balance = max(0.0, opening - principal_due)
        inflow, costs = _year_cash(deal, year)
        available_cash = inflow - costs
        external = deal.external_cash_by_year.get(year, 0.0)
        shortfall = max(0.0, payment_due - available_cash)
        surplus = max(0.0, available_cash - payment_due)
        uncovered_after_external = max(0.0, shortfall - external)
        reserve_used = min(uncovered_after_external, reserve_remaining)
        reserve_remaining -= reserve_used
        cumulative_gap += max(0.0, uncovered_after_external - reserve_used)

        if year == 1:
            first_payment = payment_due
        if year == deal.term_years:
            maturity_payment = payment_due
            if deal.structure in ("bullet", "partial_balloon"):
                maturity_balloon = principal_due
        total_interest += interest_due
        total_payments += payment_due
        dscr = available_cash / payment_due if payment_due > EPSILON else None
        dscr_by_year.append(dscr)
        rows.append(
            {
                "year": year,
                "opening_balance": opening,
                "principal": principal_due,
                "interest": interest_due,
                "payment": payment_due,
                "closing_balance": balance,
                "cash_inflow": inflow,
                "running_costs": costs,
                "cash_available": available_cash,
                "external_cash": external,
                "surplus_after_payment": surplus,
                "shortfall": shortfall,
                "unfunded_after_external": uncovered_after_external,
                "reserve_used": reserve_used,
                "dscr": dscr if dscr is not None else 0.0,
            }
        )
        if year == deal.default_year:
            default_cash_gap, default_cash_surplus = shortfall, surplus
            principal_at_default = balance if deal.default_after_payment else opening
            accrued_default_interest = 0.0 if deal.default_after_payment else interest_due
            default_claim = principal_at_default + accrued_default_interest

    net_sale_proceeds = (
        deal.gpu_count
        * deal.collateral_resale_per_gpu
        * (1 - deal.sale_cost_percent)
    )
    net_recovery = min(net_sale_proceeds, default_claim)
    unsecured = max(0.0, default_claim - net_recovery)
    cushion = max(0.0, net_sale_proceeds - default_claim)
    recovery_pct = net_recovery / default_claim if default_claim > EPSILON else 0.0

    lender_cash_flows = [-deal.loan_amount]
    for year, row in enumerate(rows, start=1):
        if year < deal.default_year or (year == deal.default_year and deal.default_after_payment):
            lender_cash_flows.append(float(row["payment"]))
        else:
            break
    recovery_period = deal.default_year + deal.recovery_months / 12
    # Allocate recovery to its actual fractional-year point for annualised IRR.
    recovery_floor = int(recovery_period)
    recovery_fraction = recovery_period - recovery_floor
    while len(lender_cash_flows) <= recovery_floor:
        lender_cash_flows.append(0.0)
    lender_cash_flows[recovery_floor] += net_recovery * (1 - recovery_fraction)
    if recovery_fraction > EPSILON:
        while len(lender_cash_flows) <= recovery_floor + 1:
            lender_cash_flows.append(0.0)
        lender_cash_flows[recovery_floor + 1] += net_recovery * recovery_fraction
    lender_net_received = sum(lender_cash_flows[1:])
    roi = lender_net_received / deal.loan_amount - 1
    irr = _irr(lender_cash_flows)

    return DealResult(
        purchase_cost=deal.gpu_count * deal.purchase_price_per_gpu,
        net_sale_proceeds=net_sale_proceeds,
        scheduled_total_interest=total_interest,
        scheduled_total_payments=total_payments,
        first_payment=first_payment,
        maturity_payment=maturity_payment,
        maturity_balloon=maturity_balloon,
        rows=rows,
        net_recovery=net_recovery,
        principal_at_default=principal_at_default,
        interest_accrued_on_default=accrued_default_interest,
        total_claim_at_default=default_claim,
        unsecured_claim=unsecured,
        collateral_cushion=cushion,
        recovery_percent=recovery_pct,
        lender_roi_on_funded_principal=roi,
        lender_irr_annualized=irr,
        borrower_funding_gap_at_default=cumulative_gap,
        default_period_cash_gap=default_cash_gap,
        default_period_cash_surplus=default_cash_surplus,
        dscr_by_year=dscr_by_year,
        assumptions={
            "cash_basis": (
                "User-entered net GPU cash"
                if deal.cash_entry_mode == "net"
                else "Estimated rental inflow less user-entered running cost"
            ),
            "resale": "User-entered wholesale value per GPU less assumed sale costs.",
            "recourse": "Illustrative: GPU sale proceeds only; excludes guarantees and other collateral.",
            "timing": (
                "Default is after the selected year's scheduled payment."
                if deal.default_after_payment
                else "Default is before the selected year's scheduled payment."
            ),
        },
    )
