import { describe, expect, it } from 'vitest';
import { cashProjection, discountBreakEven, invoiceCsv, invoiceTotals, loanReadiness, netTaxPayable, payrollCost } from './bizTools';

describe('invoice', () => {
  const lines = [{ description: 'Design, "logo"', qty: 2, price: 500 }, { description: 'Hosting', qty: 12, price: 50 }];
  it('totals with discount then tax', () => {
    const t = invoiceTotals(lines, 10, 18);
    expect(t.subtotal).toBe(1600);
    expect(t.discount).toBe(160);
    expect(t.tax).toBeCloseTo(259.2);
    expect(t.total).toBeCloseTo(1699.2);
  });
  it('ignores negative quantities and clamps the discount', () => {
    expect(invoiceTotals([{ description: 'x', qty: -2, price: 10 }], 150, 0).total).toBe(0);
  });
  it('writes CSV with quoted text', () => {
    const csv = invoiceCsv(lines, invoiceTotals(lines, 0, 0));
    expect(csv.split('\r\n')[1]).toBe('"Design, ""logo""",2,500,1000');
    expect(csv.endsWith('Total,,,1600')).toBe(true);
  });
});

describe('payroll', () => {
  it('adds contributions, benefits and yearly extras for each person', () => {
    const r = payrollCost({ headcount: 5, grossMonthly: 50000, employerContribPct: 13, benefitsMonthly: 2000, oneOffYearly: 60000 });
    expect(r.perPersonMonthly).toBeCloseTo(50000 * 1.13 + 2000 + 5000);
    expect(r.monthly).toBeCloseTo(r.perPersonMonthly * 5);
    expect(r.yearly).toBeCloseTo(r.monthly * 12);
    expect(r.overheadShare).toBeGreaterThan(0.13);
  });
});

describe('cash projection', () => {
  it('finds the month cash runs out', () => {
    const r = cashProjection(100000, 40000, 60000, 0);
    expect(r.outAt).toBe(6);
    expect(r.lowest).toBeLessThan(0);
  });
  it('growth can stop the slide', () => {
    expect(cashProjection(100000, 40000, 50000, 10, 24).outAt).toBeNull();
  });
});

describe('loan readiness', () => {
  const strong = { yearsTrading: 5, marginPct: 12, debtServiceCover: 1.8, debtToEquity: 0.8, creditBand: 'strong' as const, hasCollateral: true, recordsUpToDate: true };
  it('scores 100 for a strong business and 0 for a weak one', () => {
    expect(loanReadiness(strong)).toMatchObject({ score: 100, verdict: 'Ready' });
    const weak = loanReadiness({ yearsTrading: 0, marginPct: -3, debtServiceCover: 0.5, debtToEquity: 5, creditBand: 'weak', hasCollateral: false, recordsUpToDate: false });
    expect(weak).toMatchObject({ score: 0, verdict: 'Not yet' });
    expect(weak.points.every((p) => p.tip)).toBe(true);
  });
  it('middle band', () => expect(loanReadiness({ ...strong, yearsTrading: 1, creditBand: 'fair', hasCollateral: false, recordsUpToDate: false }).verdict).toBe('Nearly ready'));
});

describe('discount and tax', () => {
  it('a 20% discount on a 50% margin needs 66.7% more sales', () => expect(discountBreakEven(100, 50, 20)!.extraSalesPct).toBeCloseTo(66.67, 1));
  it('no answer when the discount kills the margin', () => expect(discountBreakEven(100, 90, 15)).toBeNull());
  it('net tax payable', () => {
    const r = netTaxPayable([{ label: 'A', net: 1000, ratePct: 18 }, { label: 'B', net: 500, ratePct: 5 }], [{ label: 'C', net: 600, ratePct: 18 }]);
    expect(r.output).toBeCloseTo(205);
    expect(r.payable).toBeCloseTo(97);
  });
});
