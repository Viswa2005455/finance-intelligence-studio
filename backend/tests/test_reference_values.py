"""Spot checks against values worked out by hand from the published formulas and rates, separately from the code under test."""
import datetime as dt

import pytest

from app.finance import gst, incometax, investments, tvm
from app.finance.cost_of_capital import capm, wacc


def test_black_scholes_textbook_case():
    # S=100, K=100, r=5%, sigma=20%, one year: call 10.4506, put 5.5735
    out = investments.black_scholes(100, 100, 1, 0.05, 0.2)
    assert out['call'] == pytest.approx(10.4506, abs=1e-4)
    assert out['put'] == pytest.approx(5.5735, abs=1e-4)


def test_time_value_and_cost_of_capital():
    assert tvm.npv(0.10, [-1000, 500, 500, 500]) == pytest.approx(243.426, abs=1e-3)
    assert tvm.irr([-100, 60, 60]).irrs[0] == pytest.approx(0.130662, abs=1e-6)
    assert capm(0.07, 0.8, 0.13) == pytest.approx(0.118)
    assert wacc(70, 30, 0.14, 0.09, 0.30).wacc == pytest.approx(0.1169)


@pytest.mark.parametrize('salary,tax', [
    (1_275_000, 0),          # taxable 12,00,000: fully rebated
    (1_285_000, 10_400),     # marginal relief: 10,000 + 4% cess
    (1_575_000, 109_200),    # 1,05,000 + 4% cess
    (6_075_000, 1_578_720),  # 13,80,000 + 10% surcharge + 4% cess
])
def test_new_regime_salary_tax_fy_2025_26(salary, tax):
    out = incometax.individual_tax(incometax.IndividualIncome(salary=salary))
    assert out['new']['total_tax'] == tax


def test_gstin_check_character_and_late_fee():
    assert gst.valid_gstin('27AAPFU0939F1ZV')
    assert not gst.valid_gstin('27AAPFU0939F1ZW')
    assert gst.late_fee_per_return(10, False, 10_000_000)['fee'] == 500
    assert gst.late_fee_per_return(100, False, 10_000_000)['fee'] == 2000
    assert gst.late_fee_per_return(100, True, None)['fee'] == 500
