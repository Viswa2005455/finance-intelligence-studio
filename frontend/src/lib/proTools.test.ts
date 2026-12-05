import { describe, expect, it } from 'vitest';
import { bankReconciliation, berkus, capTable, dscrGrid, fxExposure, maxLoanForDscr, projectReport, scorecard, unitEconomics, vcMethod, workingCapitalLimit } from './proTools';

describe('project report', () => {
  it('works year 1 by hand', () => {
    // Revenue 1,000; EBITDA 20% = 200; depreciation 50; loan 300 at 10% over 3 years -> interest 30, principal 100.
    // PBT = 200 - 50 - 30 = 120; tax 25% -> PAT 90. DSCR = (90 + 50 + 30) / (30 + 100) = 170 / 130.
    const r = projectReport({ revenue1: 1000, growthPct: 10, ebitdaMarginPct: 20, depreciation: 50, taxPct: 25, loan: 300, ratePct: 10, years: 3 });
    expect(r.rows[0].pat).toBeCloseTo(90, 9);
    expect(r.rows[0].dscr).toBeCloseTo(170 / 130, 9);
    expect(r.rows[1].revenue).toBeCloseTo(1100, 9);
    expect(r.rows[1].interest).toBeCloseTo(20, 9);
    expect(r.rows[2].closingLoan).toBeCloseTo(0, 9);
    expect(r.minimumDscr).toBeLessThanOrEqual(r.averageDscr!);
  });
  it('charges no tax on a loss', () => {
    const r = projectReport({ revenue1: 100, growthPct: 0, ebitdaMarginPct: 10, depreciation: 50, taxPct: 25, loan: 100, ratePct: 10, years: 1 });
    expect(r.rows[0].pat).toBeCloseTo(10 - 50 - 10, 9);
  });
});

describe('working capital, valuation, cap table, unit economics, FX', () => {
  it('working-capital limit', () => {
    const w = workingCapitalLimit(10_000_000, 4_000_000, 1_000_000);
    expect(w.turnover.bankFinance).toBe(2_000_000);
    expect(w.turnover.borrowerMargin).toBe(500_000);
    expect(w.secondMethod).toBe(2_000_000);
  });
  it('VC method, scorecard and Berkus', () => {
    const v = vcMethod(100_000_000, 100, 3, 2_500_000); // 100M / 2^3 = 12.5M post
    expect(v.postMoney).toBeCloseTo(12_500_000, 6);
    expect(v.preMoney).toBeCloseTo(10_000_000, 6);
    expect(v.investorShare).toBeCloseTo(0.2, 9);
    const s = scorecard(10_000_000, [{ weightPct: 50, comparedTo: 1.2 }, { weightPct: 50, comparedTo: 0.8 }]);
    expect(s.value).toBeCloseTo(10_000_000, 6);
    expect(s.weightsAddTo100).toBe(true);
    expect(berkus([600, 300, 0, 500, 100], 500).total).toBe(1400);
  });
  it('cap table after a seed round with a new pool', () => {
    const steps = capTable([{ name: 'Founders', shares: 900_000 }], [{ name: 'Seed', preMoney: 9_000_000, investment: 3_000_000, newPoolShares: 100_000 }]);
    // Fully diluted before = 1,000,000; price 9.00; new shares 333,333.33
    expect(steps[0].price).toBeCloseTo(9, 9);
    expect(steps[0].newShares).toBeCloseTo(333_333.333, 2);
    const seed = steps[0].table.find((t) => t.name === 'Seed investors')!;
    expect(seed.pct).toBeCloseTo(25, 6); // 3M of a 12M post-money
    expect(steps[0].table.reduce((a, t) => a + t.pct, 0)).toBeCloseTo(100, 9);
  });
  it('unit economics', () => {
    const u = unitEconomics(1000, 80, 5, 4000);
    expect(u.contribution).toBe(800);
    expect(u.ltv).toBeCloseTo(16_000, 6);
    expect(u.ltvToCac).toBeCloseTo(4, 9);
    expect(u.paybackMonths).toBeCloseTo(5, 9);
  });
  it('FX exposure', () => {
    const f = fxExposure(10_000, 4_000, 85, 5);
    expect(f.net).toBe(6_000);
    expect(f.valueNow).toBe(510_000);
    expect(f.rupeeWeakens).toBeCloseTo(25_500, 6);
    expect(f.rupeeStrengthens).toBeCloseTo(-25_500, 6);
  });
});

describe('bank reconciliation', () => {
  it('matches by amount within a few days and explains the difference', () => {
    const bank = '2026-11-01, NEFT Asha, 10000\n2026-11-03, Bank charges, -250\n2026-11-05, Cheque 1234, -5000';
    const book = '2026-10-30, Receipt Asha, 10000\n2026-11-04, Cheque 1234 to supplier, -5000\n2026-11-06, Deposit not yet credited, 2000\nnot a line';
    const r = bankReconciliation(bank, book, 5);
    expect(r.matched).toHaveLength(2);
    expect(r.onlyBank.map((e) => e.text)).toEqual(['Bank charges']);
    expect(r.onlyBook.map((e) => e.text)).toEqual(['Deposit not yet credited']);
    expect(r.difference).toBeCloseTo(4750 - 7000, 9);
    expect(r.skipped).toEqual(['not a line']);
  });
});


describe('DSCR sensitivity and goal seek', () => {
  const base = { revenue1: 1000, growthPct: 10, ebitdaMarginPct: 20, depreciation: 50, taxPct: 25, loan: 300, ratePct: 10, years: 3 };
  it('higher rates give lower DSCR', () => {
    const g = dscrGrid(base, [8, 10, 12], [10]);
    expect(g[0][0]!).toBeGreaterThan(g[0][1]!);
    expect(g[0][1]!).toBeGreaterThan(g[0][2]!);
  });
  it('the largest loan meets the target exactly at the edge', () => {
    const max = maxLoanForDscr(base, 1.25)!;
    const at = (loan: number) => projectReport({ ...base, loan }).minimumDscr!;
    expect(at(max)).toBeGreaterThanOrEqual(1.25);
    expect(at(max + 2)).toBeLessThan(1.25);
  });
});
