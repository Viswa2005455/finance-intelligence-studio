import { describe, expect, it } from 'vitest';
import { monthsSinceLast, project, saveSnapshot, totals, trend, type Account, type Snapshot } from './netWorth';

const acc = (name: string, kind: Account['kind'], balance: number): Account => ({ id: name, name, kind, balance });
const accounts = [acc('Bank', 'asset', 200000), acc('Investments', 'asset', 300000), acc('Home loan', 'debt', 250000), acc('Card', 'debt', 10000)];

describe('totals', () => {
  it('adds assets, debts and net', () => {
    expect(totals(accounts)).toMatchObject({ assets: 500000, debts: 260000, net: 240000 });
    expect(totals(accounts).debtRatioPct).toBeCloseTo(52);
  });
  it('can be negative, ignores negative balances, and handles empty', () => {
    expect(totals([acc('a', 'asset', 100), acc('d', 'debt', 300)]).net).toBe(-200);
    expect(totals([acc('a', 'asset', -50)]).assets).toBe(0);
    expect(totals([])).toEqual({ assets: 0, debts: 0, net: 0, debtRatioPct: 0 });
    expect(totals([acc('d', 'debt', 10)]).debtRatioPct).toBe(100);
  });
});

describe('snapshots and trend', () => {
  it('saving the same month replaces it and keeps order', () => {
    let h: Snapshot[] = [];
    h = saveSnapshot(h, '2026-03', accounts);
    h = saveSnapshot(h, '2026-01', [acc('Bank', 'asset', 100000)]);
    h = saveSnapshot(h, '2026-03', [acc('Bank', 'asset', 500000)]);
    expect(h.map((x) => x.ym)).toEqual(['2026-01', '2026-03']);
    expect(h[1].net).toBe(500000);
  });
  const h: Snapshot[] = [{ ym: '2025-12', assets: 100, debts: 0, net: 100000 }, { ym: '2026-03', assets: 0, debts: 0, net: 130000 }];
  it('change, percent and per-month average across the gap', () => {
    expect(trend(h)).toMatchObject({ change: 30000, months: 3, perMonth: 10000 });
    expect(trend(h).changePct).toBeCloseTo(30);
  });
  it('is unavailable with fewer than two snapshots', () => {
    expect(trend([]).change).toBeNull();
    expect(trend([h[0]]).perMonth).toBeNull();
  });
  it('no percentage when the starting net worth is not positive', () => {
    expect(trend([{ ym: '2026-01', assets: 0, debts: 0, net: -5000 }, { ym: '2026-02', assets: 0, debts: 0, net: 1000 }]).changePct).toBeNull();
    expect(trend([{ ym: '2026-01', assets: 0, debts: 0, net: 0 }, { ym: '2026-02', assets: 0, debts: 0, net: 1000 }]).changePct).toBeNull();
  });
  it('straight-line projection continues the average change', () => {
    expect(project(h, 6)).toBe(190000);
    expect(project([h[0]], 6)).toBeNull();
  });
  it('months since the newest snapshot, across a year end', () => {
    expect(monthsSinceLast(h, '2026-05')).toBe(2);
    expect(monthsSinceLast([{ ym: '2025-11', assets: 0, debts: 0, net: 0 }], '2026-02')).toBe(3);
    expect(monthsSinceLast([], '2026-02')).toBeNull();
  });
});
