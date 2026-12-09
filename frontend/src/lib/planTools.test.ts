import { describe, expect, it } from 'vitest';
import { detectPaste, lenderView, monteCarloRetirement, prepayVsInvest, seededRandom, serviceRate, toIcs } from './planTools';

describe('prepay or invest', () => {
  it('at zero rates both leave the same money: 120 months, extra 2,000', () => {
    const r = prepayVsInvest({ outstanding: 1_200_000, ratePct: 0, yearsLeft: 10, extraMonthly: 2000, investReturnPct: 0 });
    expect(r.emi).toBeCloseTo(10_000, 6);
    expect(r.prepayMonths).toBe(100); // 1,200,000 / 12,000
    expect(r.wealthIfPrepay).toBeCloseTo(240_000, 4); // 20 months x 12,000
    expect(r.wealthIfInvest).toBeCloseTo(240_000, 4);
    expect(r.better).toBe('same');
  });
  it('a dear loan and a poor return favour prepaying; the reverse favours investing', () => {
    expect(prepayVsInvest({ outstanding: 3_000_000, ratePct: 10, yearsLeft: 15, extraMonthly: 10_000, investReturnPct: 4 }).better).toBe('prepay');
    expect(prepayVsInvest({ outstanding: 3_000_000, ratePct: 4, yearsLeft: 15, extraMonthly: 10_000, investReturnPct: 12 }).better).toBe('invest');
  });
  it('prepaying saves interest and ends the loan early', () => {
    const r = prepayVsInvest({ outstanding: 3_000_000, ratePct: 9, yearsLeft: 20, extraMonthly: 10_000, investReturnPct: 9 });
    expect(r.interestSaved).toBeGreaterThan(0);
    expect(r.prepayMonths).toBeLessThan(240);
  });
});

describe('service rate', () => {
  it('900,000 take-home, 100,000 costs, 10% tax, 880 billable hours → 1,250 an hour', () => {
    const r = serviceRate({ takeHomeYear: 900_000, costsYear: 100_000, taxPct: 10, hoursPerWeek: 40, weeksPerYear: 44, billablePct: 50, hoursPerDay: 8 });
    expect(r.revenue).toBeCloseTo(1_100_000, 6);
    expect(r.billableHours).toBe(880);
    expect(r.hourly).toBeCloseTo(1250, 6);
    expect(r.daily).toBeCloseTo(10_000, 6);
  });
});

describe('lender view', () => {
  it('lights each ratio and takes the worst overall; blanks are skipped', () => {
    const r = lenderView({ dscr: 1.3, currentRatio: 0.9, debtEquity: 1.5, interestCover: null, collectionDays: 45, netMarginPct: 8 });
    expect(r.rows.map((x) => x.light)).toEqual(['amber', 'red', 'green', 'green', 'green']);
    expect(r.overall).toBe('red');
    expect(lenderView({ dscr: 2, currentRatio: null, debtEquity: null, interestCover: null, collectionDays: null, netMarginPct: null }).overall).toBe('green');
  });
});

describe('Monte Carlo retirement', () => {
  const base = { savedNow: 0, savePerYear: 100, yearsToRetire: 1, yearsInRetirement: 1, expenseNowPerYear: 100, inflationPct: 0, meanReturnPct: 0, volatilityPct: 0, runs: 50, seed: 1 };
  it('with no randomness it is exact: just enough succeeds, a rupee short fails', () => {
    expect(monteCarloRetirement(base).successPct).toBe(100);
    const short = monteCarloRetirement({ ...base, expenseNowPerYear: 101 });
    expect(short.successPct).toBe(0);
    expect(short.medianRunOutYear).toBe(1);
  });
  it('the same seed gives the same answer, and results look sensible', () => {
    const i = { savedNow: 1_000_000, savePerYear: 300_000, yearsToRetire: 20, yearsInRetirement: 25, expenseNowPerYear: 600_000, inflationPct: 6, meanReturnPct: 10, volatilityPct: 15, runs: 2000, seed: 42 };
    const a = monteCarloRetirement(i), b = monteCarloRetirement(i);
    expect(a).toEqual(b);
    expect(a.successPct).toBeGreaterThan(0);
    expect(a.successPct).toBeLessThan(100);
    expect(a.p10).toBeLessThanOrEqual(a.p50);
    expect(a.p50).toBeLessThanOrEqual(a.p90);
  });
  it('the random numbers are uniform between 0 and 1', () => {
    const r = seededRandom(7);
    let sum = 0;
    for (let k = 0; k < 10_000; k++) { const x = r(); expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThan(1); sum += x; }
    expect(sum / 10_000).toBeCloseTo(0.5, 1);
  });
});

describe('calendar file', () => {
  it('writes all-day events with a reminder, escaping commas', () => {
    const s = toIcs([{ id: 'itr-2025', date: '2025-07-31', title: 'Income-tax return, non-audit', detail: 'File ITR' }], new Date('2025-01-01T00:00:00Z'));
    expect(s).toContain('DTSTART;VALUE=DATE:20250731');
    expect(s).toContain('DTEND;VALUE=DATE:20250801');
    expect(s).toContain(String.raw`SUMMARY:Income-tax return\, non-audit`);
    expect(s).toContain('BEGIN:VALARM');
    expect(s.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
  });
});

describe('paste detector', () => {
  it('recognises each shape', () => {
    expect(detectPaste('2025-01-05, -5000\n2025-02-05, -5000\n2026-01-05, 64000').kind).toBe('flows');
    expect(detectPaste('Asha Traders, 2025-01-10, 50,000\nCity Ltd, 15-02-2025, 20000').kind).toBe('ageing');
    expect(detectPaste('Cash, 1000, 0\nCapital, 0, 1000').kind).toBe('journal');
    expect(detectPaste('Asha Traders, 600000\nBharat Co, 200000').kind).toBe('customers');
    expect(detectPaste('hello world').kind).toBe('unknown');
    expect(detectPaste('').kind).toBe('unknown');
  });
});
