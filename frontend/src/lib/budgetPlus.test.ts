import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { activeLimits, fixedFlexible, fromTemplate, history, overDrivers, savingsShare, tagBudgets, unassignedIncome, weekly, yearly } from './budgetPlus';

const T = (o: Partial<Txn>): Txn => ({ id: Math.random().toString(36).slice(2), date: '2026-03-05', kind: 'out', amount: 100, category: 'Food', note: '', ...o });

describe('budget plans', () => {
  it('makes limits from a plan and income and keeps the savings share out', () => {
    const l = fromTemplate('50-30-20', 50000);
    expect(l.Rent).toBe(12500); expect(l.Food).toBe(6000);
    expect(Object.values(l).reduce((a, b) => a + b, 0)).toBe(40000);
    expect(savingsShare('50-30-20')).toBe(0.2);
    expect(fromTemplate('nope', 1)).toEqual({}); expect(fromTemplate('student', 0)).toEqual({});
  });
  it('shows income without a job yet', () => {
    expect(unassignedIncome(50000, { Rent: 20000, Food: 8000, X: 0 }, 10000)).toBe(12000);
  });
});

describe('history and checks', () => {
  const tx = [T({ date: '2026-02-03', amount: 500 }), T({ date: '2026-03-01', amount: 900 }), T({ date: '2026-03-02', amount: 200, category: 'Rent' }), T({ date: '2026-03-04', amount: 400 }), T({ date: '2026-03-06', amount: 50 })];
  it('lists limit vs spent for recent months, oldest first', () => {
    expect(history(tx, { Food: 1000 }, '2026-03', 2)).toEqual([{ ym: '2026-02', limit: 1000, spent: 500 }, { ym: '2026-03', limit: 1000, spent: 1350 }]);
  });
  it('splits fixed and flexible spending', () => {
    expect(fixedFlexible(tx, ['Rent'], '2026-03')).toEqual({ fixed: 200, flexible: 1350 });
  });
  it('leaves out paused categories for that month only', () => {
    expect(activeLimits({ Food: 1, Fun: 2 }, { Fun: ['2026-03'] }, '2026-03')).toEqual({ Food: 1 });
    expect(activeLimits({ Food: 1, Fun: 2 }, { Fun: ['2026-03'] }, '2026-04')).toEqual({ Food: 1, Fun: 2 });
  });
  it('names the biggest entries that cover the overspend', () => {
    expect(overDrivers(tx, 'Food', 1000, '2026-03').map((t) => t.amount)).toEqual([900]);
    expect(overDrivers(tx, 'Food', 100, '2026-03').map((t) => t.amount)).toEqual([900, 400]);
    expect(overDrivers(tx, 'Food', 5000, '2026-03')).toEqual([]);
  });
});

describe('weekly, tag and yearly budgets', () => {
  it('compares this week with a weekly share of the month', () => {
    const w = weekly([T({ date: '2026-03-02', amount: 300 }), T({ date: '2026-03-01', amount: 999 })], { Food: 3100 }, '2026-03-04');
    expect(w).toEqual([{ category: 'Food', limit: 700, spent: 300, left: 400 }]);
  });
  it('tracks tag budgets for the month', () => {
    expect(tagBudgets([T({ note: 'Hotel #goa', amount: 3000 }), T({ note: '#goa food', amount: 500, date: '2026-04-01' })], { goa: 5000, x: 0 }, '2026-03')).toEqual([{ tag: 'goa', limit: 5000, spent: 3000, left: 2000 }]);
  });
  it('tracks yearly budgets with an even-pace guide', () => {
    const y = yearly([T({ category: 'Health', amount: 12000, date: '2026-02-01' }), T({ category: 'Health', amount: 1, date: '2025-12-01' })], { Health: 36500 }, '2026-01-10');
    expect(y).toEqual([{ category: 'Health', limit: 36500, spent: 0, left: 36500, expected: 1000 }]);
  });
});
