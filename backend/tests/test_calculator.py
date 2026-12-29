from pytest import approx

from schemas import DealInput
from services.ai import _validate_proposal
from services.calculator import calculate_deal, principal_schedule


def test_independent_annual_overrides_and_funding_cost():
    deal = DealInput(
        upfront_cost=5_000,
        running_cost_unit="percent",
        running_cost_amount=18,
        year_overrides=[{"year": 2, "gross_inflow": 1_000_000}, {"year": 3, "running_costs": 70_000}],
    )
    result = calculate_deal(deal)
    assert result.rows[1]["running_costs"] == 180_000
    assert result.rows[2]["cash_inflow"] == result.rows[0]["cash_inflow"]
    assert result.rows[2]["running_costs"] == 70_000
    assert result.first_payment == 1_000_000


def test_ai_year_preview_is_scoped_and_declines_do_not_apply_changes():
    deal = DealInput(running_cost_unit="percent", running_cost_amount=18)
    change = {"field": "paid_utilization", "unit": "fraction", "year": 3, "value": 0.4, "reason": "Requested rate."}
    proposal = _validate_proposal({"status": "proposal", "changes": [change], "needs_clarification": []}, deal)
    updated = DealInput.model_validate(proposal["updated_deal"])
    assert updated.paid_utilization == deal.paid_utilization
    assert updated.year_overrides[0].year == 3
    assert updated.year_overrides[0].paid_utilization == 0.4
    assert proposal["impact"][0]["after"] < proposal["impact"][0]["before"]
    decline = _validate_proposal({"status": "decline", "changes": [change], "needs_clarification": []}, deal)
    assert decline["changes"] == []
    assert "updated_deal" not in decline


def test_flat_interest_and_fixed_payment():
    flat = calculate_deal(DealInput(structure="flat_interest"))
    fixed = calculate_deal(DealInput(structure="fixed_payment"))
    assert [row["payment"] for row in flat.rows] == [3_000_000] * 5
    assert flat.scheduled_total_payments == 15_000_000
    assert [row["payment"] for row in fixed.rows] == approx([2_637_974.80795] * 5)
    assert fixed.rows[1]["principal"] > fixed.rows[0]["principal"]
    zero_rate = calculate_deal(DealInput(structure="fixed_payment", annual_interest_rate=0))
    assert [row["payment"] for row in zero_rate.rows] == [2_000_000] * 5
    for result in (flat, fixed, zero_rate):
        assert result.rows[-1]["closing_balance"] == 0
        assert result.maturity_balloon == 0
    assert principal_schedule(DealInput(term_years=1, default_year=1, structure="partial_balloon")) == [10_000_000]


def test_cost_units_and_recovery_surplus():
    percent = calculate_deal(DealInput(running_cost_unit="percent", running_cost_amount=18))
    assert percent.rows[0]["running_costs"] == approx(percent.rows[0]["cash_inflow"] * 0.18)
    fixed = calculate_deal(DealInput(
        running_cost_unit="annual_usd", running_cost_amount=120_000,
        paid_utilization=0, collateral_resale_per_gpu=20_000,
    ))
    assert fixed.rows[0]["cash_available"] == -120_000
    assert fixed.rows[0]["shortfall"] == 1_120_000
    assert fixed.net_sale_proceeds == 18_400_000
    assert fixed.net_recovery == 10_000_000
    assert fixed.collateral_cushion == 8_400_000


def base(**changes) -> DealInput:
    values = dict(
        loan_amount=10_000_000,
        annual_interest_rate=0.10,
        term_years=5,
        gpu_count=1000,
        purchase_price_per_gpu=30_000,
        cash_entry_mode="gross",
        available_hours_per_month=0,
        running_cost_per_gpu_month=0,
        collateral_resale_per_gpu=7_608.695652173913,
        sale_cost_percent=0.08,
    )
    values.update(changes)
    return DealInput(**values)


def test_three_repayment_schedules_repay_full_principal():
    assert principal_schedule(base(structure="bullet")) == [0, 0, 0, 0, 10_000_000]
    assert principal_schedule(base(structure="straight_line")) == [2_000_000] * 4 + [2_000_000]
    assert principal_schedule(base(structure="partial_balloon")) == [1_000_000] * 4 + [6_000_000]


def test_interest_totals_and_first_and_final_payments():
    bullet = calculate_deal(base(structure="bullet"))
    straight = calculate_deal(base(structure="straight_line"))
    partial = calculate_deal(base(structure="partial_balloon"))
    assert bullet.scheduled_total_interest == 5_000_000
    assert straight.scheduled_total_interest == 3_000_000
    assert partial.scheduled_total_interest == 4_000_000
    assert (bullet.first_payment, straight.first_payment, partial.first_payment) == (
        1_000_000,
        3_000_000,
        2_000_000,
    )
    assert (bullet.maturity_payment, straight.maturity_payment, partial.maturity_payment) == (
        11_000_000,
        2_200_000,
        6_600_000,
    )


def test_year_two_recovery_principal_exposure():
    bullet = calculate_deal(base(structure="bullet", default_year=2))
    straight = calculate_deal(base(structure="straight_line", default_year=2))
    partial = calculate_deal(base(structure="partial_balloon", default_year=2))
    assert bullet.principal_at_default == 10_000_000
    assert partial.principal_at_default == 8_000_000
    assert straight.principal_at_default == 6_000_000
    assert bullet.unsecured_claim == 3_000_000
    assert partial.unsecured_claim == 1_000_000
    assert straight.unsecured_claim == 0


def test_cash_gap_is_not_automatically_a_default():
    deal = base(
        structure="straight_line",
        cash_entry_mode="net",
        available_hours_per_month=0,
        running_cost_per_gpu_month=0,
        year_overrides=[
            {"year": 1, "net_cash": 3_200_000},
            {"year": 2, "net_cash": 3_200_000},
            {"year": 3, "net_cash": 1_700_000},
        ],
        default_year=3,
    )
    result = calculate_deal(deal)
    assert result.default_period_cash_gap == 900_000
    assert result.default_period_cash_surplus == 0
    assert result.rows[2]["unfunded_after_external"] == 900_000


def test_gross_revenue_formula_and_running_costs():
    result = calculate_deal(
        DealInput(
            structure="bullet",
            loan_amount=10_000_000,
            term_years=5,
            gpu_count=1,
            available_hours_per_month=700,
            paid_utilization=0.60,
            realized_price_per_gpu_hour=2.89,
            running_cost_per_gpu_month=100,
        )
    )
    expected_inflow = 700 * 12 * 0.60 * 2.89
    assert result.rows[0]["cash_inflow"] == expected_inflow
    assert result.rows[0]["running_costs"] == 1_200
