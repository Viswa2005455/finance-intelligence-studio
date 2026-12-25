import { describe, expect, it } from 'vitest';
import {
  addMonths, categorise, personLenderView, checkAssumption, consistencyChecks, decodeLoan, DEFAULT_PROFILE, DEFAULT_SHOCK, dueReviews, emiForMonths, feeDrag, healthScore,
  LIFE_EVENTS, monthlyIrr, monthsLeft, parseStatement, quickAnswer, runwayMonths, spendingSummary, stressTest, tooGoodToBeTrue, type MoneyProfile,
} from './money';

const P: MoneyProfile = { ...DEFAULT_PROFILE };

describe('runway', () => {
  it('cash divided by monthly costs and instalments', () => {
    // 300,000 / (55,000 + 30,000) = 3.529 months
    expect(runwayMonths(P)).toBeCloseTo(300_000 / 85_000, 6);
    expect(runwayMonths({ ...P, partnerIncomeMonthly: 85_000 }, true)).toBe(Infinity);
    expect(runwayMonths({ ...P, partnerIncomeMonthly: 35_000 }, true)).toBeCloseTo(6, 6);
  });
});

describe('loan helpers', () => {
  it('months left and the instalment agree with each other', () => {
    const emi = emiForMonths(1_000_000, 9, 120);
    expect(monthsLeft(1_000_000, 9, emi)).toBeCloseTo(120, 6);
    expect(monthsLeft(1_200_000, 0, 10_000)).toBe(120);
    expect(monthsLeft(1_000_000, 12, 10_000)).toBe(Infinity); // instalment equals the interest only
  });
});

describe('stress test', () => {
  it('a 2-point rate rise on the same term raises the instalment; six months without income uses cash', () => {
    const s = stressTest(P, DEFAULT_SHOCK);
    const n = monthsLeft(P.loanOutstanding, P.loanRatePct, P.emiMonthly);
    expect(s.newEmi).toBeCloseTo(emiForMonths(P.loanOutstanding, 10.5, n), 6);
    expect(s.newEmi).toBeGreaterThan(P.emiMonthly);
    // living costs rise by (8 - 6)% = 2%: 56,100
    expect(s.lines[1].after).toBeCloseTo(56_100, 6);
    expect(s.cashAfter).toBeCloseTo(300_000 - 6 * (56_100 + s.newEmi), 4);
    expect(s.survives).toBe(false);
    expect(stressTest({ ...P, cashSavings: 5_000_000 }, { ...DEFAULT_SHOCK, rateRisePct: 0 }).survives).toBe(true);
  });
});

describe('health score', () => {
  it('adds six explained parts to at most 100', () => {
    const h = healthScore(P);
    expect(h.parts).toHaveLength(6);
    expect(h.parts.reduce((a, x) => a + x.max, 0)).toBe(100);
    expect(h.total).toBeCloseTo(h.parts.reduce((a, x) => a + x.points, 0), 9);
    // runway 3.53 months of 6 → 20 x 0.588 = 11.76
    expect(h.parts[0].points).toBeCloseTo(20 * (300_000 / 85_000) / 6, 6);
    // EMI 30,000 of 120,000 = 25% → full 20
    expect(h.parts[1].points).toBe(20);
    // saving 20,000 / 120,000 = 16.7% of 20% → 16.67
    expect(h.parts[2].points).toBeCloseTo(20 * (20_000 / 120_000) / 0.2, 6);
    // life cover 1 crore vs 10 x 14.4 lakh = 1.44 crore → 15 x 0.694
    expect(h.parts[3].points).toBeCloseTo(15 * 10_000_000 / 14_400_000, 6);
    // health cover 5 lakh vs 6 x 55,000 = 3.3 lakh → full 10
    expect(h.parts[4].points).toBe(10);
  });
  it('no dependants means life cover is not needed', () => {
    expect(healthScore({ ...P, dependants: 0, lifeCover: 0 }).parts[3].points).toBe(15);
  });
});

describe('assumption check', () => {
  it('flags over-optimism and leaves sensible figures alone', () => {
    expect(checkAssumption('return', 18)?.level).toBe('optimistic');
    expect(checkAssumption('return', 10)?.level).toBe('ok');
    expect(checkAssumption('inflation', 2)?.level).toBe('optimistic');
    expect(checkAssumption('inflation', 2, 'USD')?.level).toBe('ok');
    expect(checkAssumption('return', null)).toBeNull();
  });
});

describe('consistency checks', () => {
  it('catches spending more than income and plans above your real return', () => {
    const c = consistencyChecks({ ...P, expensesMonthly: 100_000 }, 6);
    expect(c.some((x) => x.text.includes('more than income'))).toBe(true);
    expect(c.some((x) => x.text.includes('returned 6.0%'))).toBe(true);
    expect(consistencyChecks(P, 9.5).some((x) => x.text.includes('returned'))).toBe(false);
  });
});

describe('life events and journal', () => {
  it('every playbook has steps that point somewhere', () => {
    for (const e of LIFE_EVENTS) { expect(e.steps.length).toBeGreaterThan(1); for (const s of e.steps) expect(s.to.startsWith('/')).toBe(true); }
  });
  it('reviews come due on their date, and month adding handles month ends', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
    expect(addMonths('2025-06-15', 12)).toBe('2026-06-15');
    const list = [
      { id: 'a', made: '2025-01-01', title: 'A', expected: '', reviewOn: '2025-06-01' },
      { id: 'b', made: '2025-01-01', title: 'B', expected: '', reviewOn: '2026-06-01' },
      { id: 'c', made: '2025-01-01', title: 'C', expected: '', reviewOn: '2025-03-01', reviewedOn: '2025-03-02' },
    ];
    expect(dueReviews(list, '2025-12-31').map((d) => d.id)).toEqual(['a']);
  });
});

describe('statement spending', () => {
  const text = `Date,Description,Amount
2025-01-01,SALARY ACME LTD,100000
2025-01-03,SWIGGY ORDER,-450
2025-01-05,NETFLIX.COM,-649
2025-02-05,NETFLIX.COM,-649
2025-02-07,HDFC HOME LOAN EMI,-30000
05/02/2025,Amazon Pay India,-2500`;
  it('reads lines, skips the header and sorts spending into categories', () => {
    const { txns, skipped } = parseStatement(text);
    expect(skipped).toEqual(['Date,Description,Amount']);
    expect(txns).toHaveLength(6);
    expect(txns[5].date).toBe('2025-02-05');
    expect(categorise('SWIGGY ORDER')).toBe('Food and groceries');
    const s = spendingSummary(txns);
    expect(s.moneyIn).toBe(100_000);
    expect(s.moneyOut).toBe(450 + 649 * 2 + 30_000 + 2500);
    expect(s.categories[0].name).toBe('Loan and rent');
    expect(s.repeating.map((r) => r.payee)).toEqual(['NETFLIX.COM']);
    expect(s.repeating[0].yearly).toBe(649 * 12);
  });
  it('reads separate debit and credit columns', () => {
    const { txns } = parseStatement('2025-03-01, ATM CASH WDL, 5000, \n2025-03-02, INTEREST CREDIT, , 120');
    expect(txns.map((t) => t.amount)).toEqual([-5000, 120]);
    expect(txns[0].category).toBe('Cash withdrawals');
  });
  const amounts = (t: string) => parseStatement(t).txns.map((x) => x.amount);
  it('does not take a running balance for money in', () => {
    expect(amounts('2025-03-01, ATM, -500, 9500\n2025-03-02, REFUND, 120, 9620')).toEqual([-500, 120]);
    expect(amounts('2025-03-01, ATM, -500, 0')).toEqual([-500]);
    expect(amounts('2025-03-01, ATM, 500, , 9500\n2025-03-02, REFUND, , 120, 9620')).toEqual([-500, 120]);
    expect(amounts('Date,Narration,Withdrawal,Deposit,Balance\n01/03/2025,ATM,500.00,0.00,9500\n02/03/2025,REFUND,0.00,120.00,9620')).toEqual([-500, 120]);
  });
  it('works out the direction of unsigned amounts from the balance, either way round', () => {
    const up = ['2025-03-01, OPENING, 1000, 10000', '2025-03-02, ATM, 500, 9500', '2025-03-03, REFUND, 120, 9620'];
    expect(amounts(up.join('\n'))).toEqual([-500, 120]);
    expect(parseStatement(up.join('\n')).skipped).toEqual([up[0]]);
    expect(amounts([...up].reverse().join('\n'))).toEqual([120, -500]);
  });
  it('follows the headings when credit comes first, and Dr / Cr marks', () => {
    expect(amounts('Date,Details,Credit,Debit\n2025-03-01,ATM,,500\n2025-03-02,REFUND,120,')).toEqual([-500, 120]);
    expect(amounts('2025-03-01, ATM, 500.00 Dr\n2025-03-02, REFUND, 120.00 Cr')).toEqual([-500, 120]);
    expect(parseStatement('2025-03-01, ATM, 500, -').txns[0]).toMatchObject({ description: 'ATM', amount: -500 });
  });
});

describe('too good to be true', () => {
  it('3% a month is 42.6% a year and is dangerous with red flags', () => {
    const r = tooGoodToBeTrue(3, 'month', 7, ['guaranteed', 'recruit']);
    expect(r.yearlyPct).toBeCloseTo((1.03 ** 12 - 1) * 100, 6);
    expect(r.level).toBe('danger');
    expect(tooGoodToBeTrue(7.5, 'year', 7, []).level).toBe('plausible');
    expect(tooGoodToBeTrue(10, 'year', 10, []).doubleYears).toBeCloseTo(Math.log(2) / Math.log(1.1), 9);
  });
});

describe('hidden fees', () => {
  it('a fee lowers the end value, and zero fee equals compounding the gross return', () => {
    const f = feeDrag(100_000, 0, 10, 12, 1.5, 0.2);
    expect(f.noFee).toBeCloseTo(100_000 * 1.12 ** 10, 4);
    expect(f.withFee).toBeCloseTo(100_000 * 1.105 ** 10, 4);
    expect(f.savedBySwitching).toBeCloseTo(100_000 * (1.118 ** 10 - 1.105 ** 10), 4);
  });
});

describe('loan offer decoder', () => {
  it('a reducing-rate loan with no fees costs exactly its rate', () => {
    const d = decodeLoan({ amount: 500_000, ratePct: 12, rateType: 'reducing', years: 3, feePct: 0, otherFees: 0 });
    expect(d.trueRatePct).toBeCloseTo(12, 6);
    expect(d.effectiveYearlyPct).toBeCloseTo((1.01 ** 12 - 1) * 100, 6);
  });
  it('a 10% flat rate over 3 years is about 17.9% on a reducing balance; fees push it higher', () => {
    const flat = decodeLoan({ amount: 300_000, ratePct: 10, rateType: 'flat', years: 3, feePct: 0, otherFees: 0 });
    expect(flat.emi).toBeCloseTo((300_000 + 90_000) / 36, 6);
    expect(flat.trueRatePct).toBeGreaterThan(17.85);
    expect(flat.trueRatePct).toBeLessThan(17.95);
    const withFee = decodeLoan({ amount: 300_000, ratePct: 10, rateType: 'flat', years: 3, feePct: 2, otherFees: 0 });
    expect(withFee.received).toBe(294_000);
    expect(withFee.trueRatePct).toBeGreaterThan(flat.trueRatePct);
  });
  it('monthly IRR inverts the instalment formula', () => {
    expect(monthlyIrr(1_000_000, emiForMonths(1_000_000, 9, 240), 240) * 1200).toBeCloseTo(9, 6);
  });
});

describe('typed sums', () => {
  it('understands lakh, crore, k, percent and years', () => {
    const e = quickAnswer('emi 50 lakh 9% 20y');
    expect(e?.answer).toBeCloseTo(emiForMonths(5_000_000, 9, 240), 6);
    expect(quickAnswer('sip 10k 12% 15 years')?.title).toBe('Value of a monthly investment');
    expect(quickAnswer('cagr 100 250 5y')?.answer).toBeCloseTo((2.5 ** 0.2 - 1) * 100, 6);
    expect(quickAnswer('fd 1 lakh 7% 5y')?.answer).toBeCloseTo(100_000 * 1.07 ** 5, 6);
    expect(quickAnswer('double 8%')?.answer).toBeCloseTo(Math.log(2) / Math.log(1.08), 9);
    expect(quickAnswer('loan 2.5cr 8.5% 240 months')?.answer).toBeCloseTo(emiForMonths(25_000_000, 8.5, 240), 6);
    expect(quickAnswer('ratios')).toBeNull();
  });
});

describe('a lender’s view of a person', () => {
  it('scores instalment share, cash and debt, and sizes a new loan at half of pay', () => {
    const v = personLenderView({ incomeMonthly: 100_000, emiMonthly: 30_000, expensesMonthly: 40_000, cashSavings: 420_000, loanOutstanding: 2_000_000, newRatePct: 0, newYears: 10 });
    expect(v.rows.map((r) => r.light)).toEqual(['green', 'green', 'green']);
    expect(v.roomEmi).toBe(20_000);
    expect(v.maxNewLoan).toBe(2_400_000);
    expect(personLenderView({ incomeMonthly: 50_000, emiMonthly: 30_000, expensesMonthly: 20_000, cashSavings: 0, loanOutstanding: 0, newRatePct: 9, newYears: 5 }).overall).toBe('red');
  });
});
