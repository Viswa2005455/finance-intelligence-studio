import { describe, expect, it } from 'vitest';
import { cardPayoff, debtPayoff, educationFund, emergencyFund, findSubscriptions, freelancerSetAside, netWorth, raiseWorth } from './planner';
import { countryByCode } from './worldTax';

const debts = [
  { name: 'Card', balance: 5000, aprPct: 24, minPayment: 150 },
  { name: 'Car', balance: 12000, aprPct: 8, minPayment: 300 },
  { name: 'Small', balance: 800, aprPct: 12, minPayment: 40 },
];

describe('debtPayoff', () => {
  it('avalanche costs no more interest than snowball, and clears every debt', () => {
    const s = debtPayoff(debts, 200, 'snowball');
    const a = debtPayoff(debts, 200, 'avalanche');
    expect(s.finished && a.finished).toBe(true);
    expect(a.totalInterest).toBeLessThanOrEqual(s.totalInterest + 0.01);
    expect(s.order[0].name).toBe('Small');
    expect(a.order).toHaveLength(3);
  });
  it('extra money shortens the payoff', () => {
    expect(debtPayoff(debts, 500, 'avalanche').months).toBeLessThan(debtPayoff(debts, 0, 'avalanche').months);
  });
  it('says so when payments never cover the interest', () => {
    expect(debtPayoff([{ name: 'X', balance: 10000, aprPct: 36, minPayment: 100 }], 0, 'snowball').finished).toBe(false);
  });
});

describe('cardPayoff', () => {
  it('a fixed payment beats the minimum', () => {
    const min = cardPayoff(5000, 36, { minPct: 3, floor: 25 });
    const fixed = cardPayoff(5000, 36, { fixed: 300 });
    expect(fixed.months).toBeLessThan(min.months);
    expect(fixed.totalInterest).toBeLessThan(min.totalInterest);
  });
  it('zero interest is just balance over payment', () => expect(cardPayoff(1000, 0, { fixed: 100 }).months).toBe(10));
  it('flags a payment below the interest', () => expect(cardPayoff(10000, 36, { fixed: 100 }).finished).toBe(false));
});

describe('planning helpers', () => {
  it('education cost grows with inflation and needs a monthly saving', () => {
    const e = educationFund(1_000_000, 10, 6, 0, 8);
    expect(e.futureCost).toBeCloseTo(1_790_847, -2);
    expect(e.monthly).toBeGreaterThan(0);
    expect(educationFund(1_000_000, 10, 6, 5_000_000, 8).monthly).toBe(0);
  });
  it('a raise is taxed at the top band, so you keep less than all of it', () => {
    const r = raiseWorth(countryByCode('US')!, 100000, 10)!;
    expect(r.grossGain).toBeCloseTo(10000);
    expect(r.keepShare).toBeGreaterThan(0.6);
    expect(r.keepShare).toBeLessThan(0.85);
    expect(raiseWorth(countryByCode('DE')!, 50000, 5)).toBeNull();
  });
  it('freelancer tax is on profit, not income', () => {
    const us = countryByCode('US')!;
    const f = freelancerSetAside(us, 100000, 40000)!;
    expect(f.profit).toBe(60000);
    expect(f.tax).toBeLessThan(freelancerSetAside(us, 100000, 0)!.tax);
    expect(f.perMonth).toBeCloseTo(f.tax / 12);
  });
  it('emergency fund statuses', () => {
    expect(emergencyFund(20000, 5000, 6).status).toBe('building');
    expect(emergencyFund(10000, 5000, 6).status).toBe('low');
    expect(emergencyFund(40000, 5000, 6)).toMatchObject({ status: 'ok', gap: 0 });
  });
  it('net worth', () => expect(netWorth([{ name: 'a', amount: 100, kind: 'asset' }, { name: 'l', amount: 30, kind: 'debt' }]).net).toBe(70));
});

describe('findSubscriptions', () => {
  const row = (date: string, description: string, amount: number) => ({ date, description, amount, category: 'Other' });
  it('finds a monthly charge and ignores one-offs', () => {
    const t = [row('2026-01-05', 'NETFLIX 1234', -649), row('2026-02-05', 'NETFLIX 5678', -649), row('2026-03-06', 'NETFLIX 9012', -649),
      row('2026-01-09', 'GROCERY MART', -1250), row('2026-02-20', 'GROCERY MART', -2100), row('2026-03-01', 'GROCERY MART', -300)];
    const s = findSubscriptions(t);
    expect(s).toHaveLength(1);
    expect(s[0].yearly).toBeCloseTo(649 * 12);
  });
});
