import { describe, expect, it } from 'vitest';
import { budgetRows, carryOver, daysInMonth, pace, suggestLimits, totals } from './budgetVs';
import type { Txn } from './ledger';

let n = 0;
const out = (date: string, amount: number, category: string): Txn => ({ id: `t${++n}`, date, kind: 'out', amount, category, note: '' });
const data = [
  out('2026-01-05', 11000, 'Rent'), out('2026-01-10', 4000, 'Food'), out('2026-01-20', 500, 'Fun'),
  out('2026-02-05', 11000, 'Rent'), out('2026-02-10', 6000, 'Food'),
  out('2026-03-02', 11000, 'Rent'), out('2026-03-08', 4500, 'Food'), out('2026-03-09', 900, 'Shopping'),
];

describe('budget rows', () => {
  const rows = budgetRows(data, { Rent: 12000, Food: 5000, Fun: 1000 }, '2026-03');
  it('classifies ok, near, over and unbudgeted', () => {
    const by = Object.fromEntries(rows.map((r) => [r.category, r]));
    expect(by.Rent).toMatchObject({ spent: 11000, left: 1000, status: 'near' });
    expect(by.Food).toMatchObject({ spent: 4500, left: 500, status: 'near' });
    expect(by.Fun).toMatchObject({ spent: 0, status: 'ok' });
    expect(by.Shopping).toMatchObject({ limit: 0, spent: 900, status: 'unbudgeted' });
    expect(budgetRows(data, { Food: 4000 }, '2026-03').find((r) => r.category === 'Food')!.status).toBe('over');
  });
  it('sorts by how much of the limit is used', () => { expect(rows[0].pct).toBeGreaterThanOrEqual(rows[1].pct); });
  it('totals ignore unbudgeted spending but report it separately', () => {
    expect(totals(rows)).toEqual({ limit: 18000, spent: 15500, unbudgeted: 900, over: 0 });
  });
  it('a zero or missing limit is not a budget', () => {
    expect(budgetRows(data, { Rent: 0 }, '2026-03').every((r) => r.status === 'unbudgeted')).toBe(true);
  });
});

describe('pace', () => {
  it('counts days including today', () => {
    expect(daysInMonth('2026-02')).toBe(28);
    const p = pace(31000, 10000, '2026-03-11');
    expect(p.daysLeft).toBe(21);
    expect(p.left).toBe(21000);
    expect(p.perDay).toBe(1000);
    expect(p.expected).toBe(11000);
    expect(p.status).toBe('on-track');
  });
  it('flags ahead, over and none', () => {
    expect(pace(31000, 15000, '2026-03-11').status).toBe('ahead');
    expect(pace(10000, 12000, '2026-03-20')).toMatchObject({ status: 'over', perDay: 0, left: -2000 });
    expect(pace(0, 0, '2026-03-01').status).toBe('none');
  });
  it('projects month-end spending', () => { expect(pace(30000, 5000, '2026-04-10').projected).toBe(15000); });
});

describe('suggestions and carry-over', () => {
  it('averages the previous months that have spending, rounded to 10', () => {
    const s = suggestLimits(data, '2026-03');
    expect(s.Rent).toBe(11000);
    expect(s.Food).toBe(5000);
    expect(s.Fun).toBe(250);
  });
  it('skips empty months and returns nothing without history', () => {
    expect(suggestLimits(data, '2026-01')).toEqual({});
    expect(suggestLimits(data, '2026-06', 1).Rent).toBe(11000);
  });
  it('carries over only unused budget, never a deficit', () => {
    expect(carryOver(data, { Rent: 12000, Food: 5000 }, '2026-03')).toBe(1000);
    expect(carryOver(data, { Food: 4000 }, '2026-03')).toBe(0);
    expect(carryOver(data, { Food: 5000 }, '2026-01')).toBe(0);
  });
});
