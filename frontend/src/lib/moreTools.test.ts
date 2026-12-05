import { describe, expect, it } from 'vitest';
import { annuityPv, bondPrice, cashFlowStatement, comparables, costVariances, dividendDiscount, insuranceNeed, inventoryValuation, journal, materiality, parseFlows, realReturn, rentOrBuy, retirementPlan, sampleSize, xirr, yieldToMaturity } from './moreTools';

describe('investing', () => {
  it('XIRR of a one-year 10% gain is 10%', () => {
    const r = xirr(parseFlows('2025-01-01, -1000\n2026-01-01, 1100').flows)!;
    expect(r).toBeCloseTo(0.1, 6);
  });
  it('XIRR with monthly SIPs and a redemption is between the bounds', () => {
    const lines = Array.from({ length: 12 }, (_, m) => `2025-${String(m + 1).padStart(2, '0')}-01, -1000`).join('\n') + '\n2026-01-01, 13000';
    const r = xirr(parseFlows(lines).flows)!;
    expect(r).toBeGreaterThan(0.14);
    expect(r).toBeLessThan(0.18);
    expect(xirr(parseFlows('2025-01-01, -1000').flows)).toBeNull();
  });
  it('retirement corpus with no inflation and no return is expenses x years', () => {
    const p = retirementPlan(500_000, 0, 20, 25, 0, 0, 0);
    expect(p.corpus).toBeCloseTo(12_500_000, 6);
    expect(p.monthlySaving).toBeCloseTo(12_500_000 / 240, 6);
  });
  it('real return and annuity', () => {
    expect(realReturn(7, 5)).toBeCloseTo((1.07 / 1.05 - 1) * 100, 9);
    expect(annuityPv(100, 2, 10)).toBeCloseTo(100 / 1.1 + 100 / 1.21, 9);
    expect(insuranceNeed(100, 2, 10, 50, 20, 10).need).toBeCloseTo(100 / 1.1 + 100 / 1.21 + 20, 9);
  });
  it('rent or buy with no interest, growth or return is plain arithmetic', () => {
    const r = rentOrBuy({ price: 100, downPayment: 20, loanRatePct: 0, loanYears: 10, maintenancePerYear: 0, homeGrowthPct: 0, rentPerMonth: 0.5, rentGrowthPct: 0, investReturnPct: 0, horizonYears: 10 });
    expect(r.buyerWorth).toBeCloseTo(100, 6);
    expect(r.renterWorth).toBeCloseTo(40, 6); // 20 + (80/120 - 0.5) x 120
    expect(r.better).toBe('buy');
  });
  it('a bond priced at its coupon rate trades at face, and yield round-trips', () => {
    expect(bondPrice(1000, 8, 8, 5).price).toBeCloseTo(1000, 6);
    const z = bondPrice(1000, 0, 10, 1, 1);
    expect(z.price).toBeCloseTo(1000 / 1.1, 6);
    expect(z.macaulay).toBeCloseTo(1, 9);
    const p = bondPrice(1000, 7, 9, 6).price;
    expect(yieldToMaturity(p, 1000, 7, 6)!).toBeCloseTo(9, 6);
  });
  it('dividend discount and comparables', () => {
    expect(dividendDiscount(10, 5, 12)!.value).toBeCloseTo(10.5 / 0.07, 9);
    expect(dividendDiscount(10, 12, 12)).toBeNull();
    const c = comparables('A, 8, 20\nB, 10, 25\nC, 30, 60\nbad', 100, 40, 150);
    expect(c.medianEvEbitda).toBe(10);
    expect(c.equityFromEv).toBe(850);
    expect(c.equityFromPe).toBe(1000);
    expect(c.skipped).toEqual(['bad']);
  });
});

describe('accounting', () => {
  it('cash flow statement ties to the change in cash', () => {
    const r = cashFlowStatement({ profitAfterTax: 100, depreciation: 20, openingReceivables: 50, closingReceivables: 70, openingInventory: 40, closingInventory: 30, openingPayables: 30, closingPayables: 45,
      capex: 60, assetSales: 5, openingDebt: 100, closingDebt: 90, equityRaised: 0, dividendsPaid: 15, openingCash: 10, closingCash: 75 });
    // operating = 100 + 20 - 20 + 10 + 15 = 125; investing = -55; financing = -10 - 15 = -25; net = 45; 10 + 45 = 55
    expect(r.operating).toBe(125);
    expect(r.investing).toBe(-55);
    expect(r.financing).toBe(-25);
    expect(r.expectedClosing).toBe(55);
    expect(r.difference).toBe(20);
  });
  it('journal entries balance and roll into a trial balance', () => {
    const j = journal('Cash, 1000, 0\nCapital, 0, 1000\n\nRent, 200, 0\nCash, 0, 200\n\nBad entry, 50, 0');
    expect(j.entries).toHaveLength(3);
    expect(j.entries[2].balanced).toBe(false);
    expect(j.allBalanced).toBe(false);
    expect(j.trial.find((t) => t.account === 'Cash')!.debit).toBe(800);
  });
  it('FIFO and weighted average', () => {
    const v = inventoryValuation('buy, 100, 10\nbuy, 100, 12\nsell, 150\nbuy, 50, 14');
    expect(v.fifoCogs).toBe(100 * 10 + 50 * 12);
    expect(v.fifoClosing).toBe(50 * 12 + 50 * 14);
    expect(v.avgCogs).toBeCloseTo(150 * 11, 9);
    expect(v.avgClosing).toBeCloseTo(50 * 11 + 50 * 14, 9);
    expect(v.closingQty).toBe(100);
  });
  it('sample size and materiality', () => {
    expect(sampleSize(95, 5)).toBe(59);
    expect(sampleSize(90, 10)).toBe(22);
    expect(sampleSize(100, 5)).toBeNull();
    const m = materiality(10_000_000, 1, 75, 5);
    expect(m.overall).toBe(100_000);
    expect(m.performance).toBe(75_000);
    expect(m.clearlyTrivial).toBe(5_000);
  });
  it('cost variances (favourable positive)', () => {
    const v = costVariances(1000, 5, 1100, 4.8);
    expect(v.price).toBeCloseTo(220, 9);
    expect(v.usage).toBeCloseTo(-500, 9);
    expect(v.total).toBeCloseTo(-280, 9);
  });
});
