import { describe, expect, it } from 'vitest';
import { allocation, cardInfo, coverGap, debtFreeDate, dividendsByYear, emiCalendar, emiShare, fdMaturityValue, gainPct, liquidSplit, maturing, owedToMe, payoffCompare, prepay, rebalance, refinance, retirementNumber, sipValue, stalePrices, value, xirr, yearlyFees, type Holding } from './portfolio';

const H = (o: Partial<Holding>): Holding => ({ id: Math.random().toString(36), name: 'X', kind: 'shares', units: 10, buyPrice: 100, price: 120, priceDate: '2026-03-01', ...o });

describe('holdings', () => {
  it('values holdings with a typed exchange rate', () => {
    expect(value(H({}))).toBe(1200); expect(gainPct(H({}))).toBe(20);
    expect(value(H({ kind: 'cash', units: 100, price: 1, buyPrice: 1, fx: 83 }))).toBe(8300);
  });
  it('works out allocation, rebalancing and the liquid split', () => {
    const l = [H({ units: 60, price: 100 }), H({ kind: 'fd', units: 1, price: 4000, buyPrice: 4000 })];
    expect(allocation(l)).toEqual([{ kind: 'shares', value: 6000, pct: 60 }, { kind: 'fd', value: 4000, pct: 40 }]);
    expect(rebalance(l, { shares: 50, fd: 30, gold: 20 })).toEqual([{ kind: 'gold', move: 2000 }, { kind: 'shares', move: -1000 }, { kind: 'fd', move: -1000 }]);
    expect(liquidSplit(l)).toEqual({ locked: 4000, liquid: 6000 });
  });
  it('flags old prices and deposits maturing soon', () => {
    const l = [H({ priceDate: '2026-01-01' }), H({ kind: 'fd', maturity: '2026-04-10', priceDate: '2026-03-30' }), H({ kind: 'fd', maturity: '2027-01-01', priceDate: '2026-03-30' })];
    expect(stalePrices(l, '2026-04-01').length).toBe(1);
    expect(maturing(l, '2026-04-01').length).toBe(1);
    expect(fdMaturityValue(100000, 8, '2026-01-01', '2027-01-01')).toBe(108243.22);
  });
  it('totals fees and dividends', () => {
    expect(yearlyFees([H({ units: 100, price: 100, expenseRatio: 1 })])).toBe(100);
    expect(dividendsByYear([{ id: 'a', date: '2025-05-01', from: 'A', amount: 10 }, { id: 'b', date: '2026-05-01', from: 'A', amount: 5 }, { id: 'c', date: '2026-06-01', from: 'B', amount: 5 }])).toEqual([{ year: '2026', total: 10 }, { year: '2025', total: 10 }]);
  });
});

describe('returns and plans', () => {
  it('values a SIP', () => {
    expect(sipValue(1000, 1, 0)).toBe(12000);
    expect(sipValue(10000, 10, 12)).toBeCloseTo(2323391, -1);
  });
  it('finds XIRR', () => {
    expect(xirr([{ date: '2025-01-01', amount: -1000 }, { date: '2026-01-01', amount: 1100 }])).toBeCloseTo(10, 1);
    expect(xirr([{ date: '2025-01-01', amount: -1000 }])).toBeNull();
  });
  it('estimates retirement money and cover gap', () => {
    expect(retirementNumber(600000, 0, 6, 4)).toEqual({ spendThen: 600000, needed: 15000000 });
    expect(coverGap(1000000, 2000000, 5000000)).toEqual({ need: 12000000, gap: 7000000 });
  });
});

describe('debts', () => {
  const D = [{ id: '1', name: 'Card', kind: 'card' as const, balance: 50000, ratePct: 36, emi: 5000, dueDay: 5, limit: 100000 }, { id: '2', name: 'Car', kind: 'loan' as const, balance: 300000, ratePct: 9, emi: 10000, dueDay: 2 }];
  it('compares snowball and avalanche', () => {
    const r = payoffCompare(D, 5000);
    expect(r.snowball.finished && r.avalanche.finished).toBe(true);
    expect(r.avalanche.totalInterest).toBeLessThanOrEqual(r.snowball.totalInterest);
    expect(debtFreeDate('2026-03-15', 10)).toBe('2027-01');
  });
  it('works out prepayment savings and refinancing', () => {
    const p = prepay(300000, 9, 10000, 50000)!;
    expect(p.monthsSaved).toBeGreaterThan(4); expect(p.interestSaved).toBeGreaterThan(0);
    expect(prepay(100000, 12, 500, 0)).toBeNull();
    expect(refinance(500000, 10, 8, 60, 1).saving).toBeGreaterThan(0);
  });
  it('reads card cycles, EMI dates and share of income', () => {
    expect(cardInfo(30000, 100000, 20, 20, '2026-03-21')).toEqual({ utilPct: 30, freeDays: 50, due: '2026-05-10' });
    expect(emiCalendar(D).map((x) => x.day)).toEqual([2, 5]);
    expect(emiShare(D, 30000)).toBe(50);
  });
  it('lists money still owed to me', () => {
    expect(owedToMe([{ id: 'a', person: 'Ravi', amount: 500, date: 'd', back: 200, note: '' }, { id: 'b', person: 'Sam', amount: 100, date: 'd', back: 100, note: '' }])).toEqual([{ id: 'a', person: 'Ravi', amount: 500, date: 'd', back: 200, note: '', left: 300 }]);
  });
});
