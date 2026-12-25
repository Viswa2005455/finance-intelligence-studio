import { describe, expect, it } from 'vitest';
import { cashCalendar, discountedPrice, doubling, fdMaturity, gratuity, habitCost, lumpSum, markup, marginPct, monthEndSpend, monthsToGoal, percentChange, rdMaturity, realValue, runwayMonths, safeToSpend, sinkingPlan, sipStepUp, splitBill, splitWindfall, unitPrice, whatIf } from './calcMore';

describe('growth', () => {
  it('SIP with zero return just adds up', () => { expect(sipStepUp(1000, 0, 2, 0)).toEqual({ invested: 24000, value: 24000, gain: 0 }); });
  it('step-up puts in more', () => { expect(sipStepUp(1000, 0, 2, 10).invested).toBe(12000 + 13200); expect(sipStepUp(1000, 12, 5, 10).value).toBeGreaterThan(sipStepUp(1000, 12, 5, 0).value); });
  it('lump sum, inflation, doubling', () => {
    expect(lumpSum(1000, 10, 2)).toBe(1210); expect(realValue(1210, 10, 2)).toBe(1000); expect(doubling(8)?.rule72).toBe(9); expect(doubling(0)).toBeNull();
  });
  it('bank deposits', () => { expect(fdMaturity(100000, 8, 1)).toBe(108243.22); expect(rdMaturity(1000, 0, 12)).toBe(12000); expect(rdMaturity(1000, 6, 12)).toBeGreaterThan(12000); });
  it('gratuity rounds service up only beyond six months', () => { expect(gratuity(26000, 5)).toBe(75000); expect(gratuity(26000, 5, 7)).toBe(90000); expect(gratuity(26000, 5, 6)).toBe(75000); expect(gratuity(26000, 6.8)).toBe(105000); });
});

describe('shopping and splitting', () => {
  it('percent, price, margin', () => {
    expect(percentChange(200, 250)).toBe(25); expect(percentChange(0, 5)).toBeNull(); expect(discountedPrice(1000, 15)).toBe(850);
    expect(markup(80, 20)).toBe(100); expect(markup(80, 100)).toBeNull(); expect(marginPct(80, 100)).toBe(20);
  });
  it('unit price ranks packs', () => { const r = unitPrice([{ name: 'small', price: 50, qty: 250 }, { name: 'big', price: 180, qty: 1000 }]); expect(r.ranked[0].name).toBe('big'); expect(r.saving).toBe(0.02); });
  it('bill split adds up exactly', () => { const s = splitBill(100, 3)!; expect(s.each).toBe(33.33); expect(s.last).toBe(33.34); expect(splitBill(100, 0)).toBeNull(); expect(splitBill(100, 2, 10)!.total).toBe(110); });
  it('goal months and habit cost', () => { expect(monthsToGoal(10000, 2500, 1000)).toBe(8); expect(monthsToGoal(10000, 0, 0)).toBeNull(); expect(habitCost(20).yearly).toBe(7300); expect(habitCost(20, 365, 10).tenYearsInvested).toBeGreaterThan(73000); });
});

describe('planning', () => {
  it('runway, safe to spend, projection', () => {
    expect(runwayMonths(60000, 20000)).toBe(3); expect(runwayMonths(1, 0)).toBeNull(); expect(safeToSpend(10000, 4000, 10)).toEqual({ free: 6000, perDay: 600, short: false }); expect(safeToSpend(1000, 4000, 10).short).toBe(true);
    expect(monthEndSpend(5000, 10, 30)).toBe(15000);
  });
  it('cash calendar finds the first day below zero', () => {
    const c = cashCalendar(1000, [{ day: 2, amount: -800, label: 'rent' }, { day: 4, amount: -500, label: 'bill' }, { day: 6, amount: 5000, label: 'pay' }], 7);
    expect(c.firstNegative).toBe(4); expect(c.lowest).toBe(-300); expect(c.balances[6]).toBe(4700);
  });
  it('what-if and windfall', () => {
    expect(whatIf({ income: 50000, costs: 40000, savings: 0 }, { costs: 12000 }, 6)).toEqual({ now: 60000, then: -12000, difference: -72000, runsOut: true });
    expect(splitWindfall(10000, [{ name: 'save', pct: 60 }, { name: 'fun', pct: 40 }])).toEqual([{ name: 'save', amount: 6000 }, { name: 'fun', amount: 4000 }]); expect(splitWindfall(10000, [{ name: 'x', pct: 90 }])).toBeNull();
    expect(sinkingPlan(12000, 3)).toEqual({ monthly: 1000, shouldHave: 3000 });
  });
});

import { dailyAllowance, fiftyThirtyTwenty, leanPlan, rollover, zeroBased } from './calcMore';
describe('budget methods', () => {
  it('50/30/20', () => { const r = fiftyThirtyTwenty(50000, 30000, 15000)!; expect(r.target).toEqual({ needs: 25000, wants: 15000, saving: 10000 }); expect(r.actual.saving).toBe(5000); expect(r.pct.needs).toBe(60); expect(fiftyThirtyTwenty(0, 1, 1)).toBeNull(); });
  it('zero-based and rollover', () => {
    expect(zeroBased(50000, [30000, 20000]).status).toBe('balanced'); expect(zeroBased(50000, [30000]).status).toBe('unassigned'); expect(zeroBased(50000, [60000]).left).toBe(-10000);
    expect(rollover(5000, 3000, 500)).toEqual({ left: 2500, nextCarry: 2500 }); expect(rollover(5000, 6000)).toEqual({ left: -1000, nextCarry: 0 }); expect(rollover(5000, 6000, 0, true).nextCarry).toBe(-1000);
  });
  it('lean plan and daily allowance', () => {
    expect(leanPlan([{ name: 'rent', amount: 10000, essential: true }, { name: 'ott', amount: 500, essential: false }])).toEqual({ keep: 10000, freed: 500, dropped: ['ott'] });
    expect(dailyAllowance(3000, 1200, 9)).toBe(200); expect(dailyAllowance(3000, 4000, 9)).toBe(0); expect(dailyAllowance(3000, 0, 0)).toBe(0);
  });
});
