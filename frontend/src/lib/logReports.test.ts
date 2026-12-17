import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { avgDailyByMonth, biggestChanges, cashForecast, categoryTrend, compare, forecastNext, lastMonths, merchantOf, rangeReport, rangeText, savingsRateTrend, shiftYm, weekendVsWeekday, yearInReview } from './logReports';

const T = (date: string, amount: number, o: Partial<Txn> = {}): Txn => ({ id: Math.random().toString(36), date, kind: 'out', amount, category: 'Food', note: '', ...o });

describe('helpers', () => {
  it('shifts months and names merchants', () => {
    expect(shiftYm('2026-01', -1)).toBe('2025-12'); expect(lastMonths('2026-02', 3)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(merchantOf('Swiggy order 1234 #work')).toBe('swiggy order');
    expect(merchantOf('Big Bazaar - groceries')).toBe('big bazaar');
    expect(merchantOf('#tag')).toBe('');
  });
});

describe('year in review', () => {
  it('sums up a year', () => {
    const tx = [T('2026-01-05', 1000, { kind: 'in', category: 'Salary' }), T('2026-01-06', 200, { note: 'Cafe Uno' }), T('2026-02-07', 300, { note: 'Cafe Uno', category: 'Eating out' }), T('2026-02-08', 50, { note: 'Bus' }), T('2025-12-31', 999)];
    const y = yearInReview(tx, '2026')!;
    expect(y).toMatchObject({ income: 1000, spending: 550, saved: 450, ratePct: 45, entries: 4, topMerchant: { name: 'cafe uno', total: 500 }, biggestSpend: { amount: 300 } });
    expect(y.biggestMonth!.ym).toBe('2026-02'); expect(y.quietestMonth!.ym).toBe('2026-01');
    expect(y.noSpendDays).toBe(32); // 5 Jan – 8 Feb is 35 days, 3 of them with spending
    expect(yearInReview(tx, '2024')).toBeNull();
  });
});

describe('trends', () => {
  const tx = [T('2026-01-10', 100), T('2026-02-10', 200), T('2026-02-11', 50, { category: 'Travel' }), T('2026-02-01', 1000, { kind: 'in', category: 'Salary' })];
  it('tracks categories and savings rate', () => {
    const c = categoryTrend(tx, '2026-02', 2);
    expect(c.series).toEqual([{ name: 'Food', values: [100, 200] }, { name: 'Travel', values: [0, 50] }]);
    expect(savingsRateTrend(tx, '2026-02', 2).map((x) => x.ratePct)).toEqual([null, 75]);
    expect(avgDailyByMonth(tx, '2026-02', 1)).toEqual([{ ym: '2026-02', perDay: 8.93 }]);
  });
  it('reports a range with sources, tags and share of income', () => {
    const r = rangeReport([...tx, T('2026-02-12', 100, { note: 'Taxi #goa', category: 'Travel' })], '2026-02-01', '2026-02-28');
    expect(r).toMatchObject({ income: 1000, spending: 350, days: 28, sources: [{ name: 'Salary', total: 1000 }], tags: [{ name: 'goa', total: 100 }] });
    expect(r.categories[0]).toEqual({ name: 'Food', total: 200, pctOfIncome: 20 });
    expect(rangeText(r, 'Feb', (n) => `${n}`, true)).toContain('#goa: 100');
  });
  it('compares months and years', () => {
    const c = compare(tx, '2026-01', '2026-02');
    expect(c.rows[0]).toEqual({ name: 'Food', a: 100, b: 200, change: 100, pct: 100 });
    expect(compare(tx, '2025', '2026').b.spending).toBe(350);
  });
  it('splits weekends and weekdays', () => {
    // 2026-03-07 is a Saturday, 2026-03-09 a Monday
    expect(weekendVsWeekday([T('2026-03-07', 200), T('2026-03-09', 100)], '2026-03-07', '2026-03-13')).toEqual({ weekendPerDay: 100, weekdayPerDay: 20 });
  });
});

describe('alerts and forecasts', () => {
  it('flags big changes against the last 3 months', () => {
    const tx = [T('2026-01-05', 1000), T('2025-12-05', 1000), T('2025-11-05', 1000), T('2026-02-05', 3000), T('2026-02-06', 600, { category: 'Gifts' })];
    expect(biggestChanges(tx, '2026-02').map((x) => [x.name, x.change])).toEqual([['Food', 2000], ['Gifts', 600]]);
  });
  it('forecasts next month from recent months', () => {
    expect(forecastNext([T('2026-01-05', 100), T('2026-02-05', 300)], '2026-02', 6)).toEqual({ months: 2, total: 200, categories: [{ name: 'Food', total: 200 }] });
    expect(forecastNext([], '2026-02')).toBeNull();
  });
  it('finds the lowest balance day', () => {
    const f = cashForecast({ start: 1000, todayISO: '2026-03-28', days: 6, incomeDay: 1, income: 5000, perDay: 100, bills: [{ due: '2026-03-30', amount: 900 }] });
    expect(f.points.map((p) => p.balance)).toEqual([1000, 900, -100, -200, 4700, 4600]);
    expect(f.lowest).toEqual({ date: '2026-03-31', balance: -200 }); expect(f.goesNegative).toBe(true);
  });
});
