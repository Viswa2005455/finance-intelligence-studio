import { describe, expect, it } from 'vitest';
import type { Goal } from './goals';
import { saved } from './goals';
import type { Txn } from './ledger';
import { contributions, cutIdeas, goalCsv, inflated, missedThisMonth, priorityHint, retarget, roundUps, timeline, withdraw, withdrawn } from './goalsMore';

const g = (o: Partial<Goal> & { priority?: number } = {}): Goal & { priority?: number } => ({ id: 'a', name: 'Bike', target: 1000, deadline: null, monthly: null, deposits: [], start: '2026-01-01', ...o });
const T = (o: Partial<Txn>): Txn => ({ id: Math.random().toString(36), date: '2026-02-05', kind: 'out', amount: 100, category: 'Food', note: '', ...o });

describe('goal extras', () => {
  it('grows a target by inflation', () => {
    expect(inflated(100000, 6, '2026-01-01', '2028-01-01')).toBe(112360);
    expect(inflated(100000, 0, '2026-01-01', '2028-01-01')).toBe(100000);
  });
  it('takes money out with a reason, never more than saved', () => {
    const x = withdraw(g({ deposits: [{ date: 'd', amount: 500 }] }), '2026-02-01', 200, 'Hospital');
    expect(saved(x)).toBe(300); expect(withdrawn(x)).toBe(200); expect(x.deposits[1].reason).toBe('Hospital');
    expect(withdraw(x, 'd', 999, '')).toBe(x);
  });
  it('totals who contributed', () => {
    expect(contributions(g({ deposits: [{ date: 'd', amount: 100 }, { date: 'd', amount: 300, by: 'Asha' }, { date: 'd', amount: 50, by: ' Asha ' }, { date: 'd', amount: -20 }] }))).toEqual([{ by: 'Asha', amount: 350 }, { by: 'Me', amount: 100 }]);
  });
  it('builds a monthly timeline up to today', () => {
    expect(timeline(g({ deposits: [{ date: '2026-01-10', amount: 100 }, { date: '2026-03-02', amount: 50 }] }), '2026-03-20')).toEqual([{ ym: '2026-01', saved: 100 }, { ym: '2026-02', saved: 100 }, { ym: '2026-03', saved: 150 }]);
  });
  it('renames or retargets with a note, ignoring empty changes', () => {
    const r = retarget(g(), '2026-02-01', 'Scooter', 1500);
    expect(r.name).toBe('Scooter'); expect(r.target).toBe(1500);
    expect((r as { changes: { text: string }[] }).changes[0].text).toBe('Renamed from “Bike”; Target 1000 → 1500');
    expect(retarget(g(), 'd', 'Bike', 1000)).toEqual(g());
    expect(retarget(g(), 'd', '', 5)).toEqual(g());
  });
  it('counts spare change from rounding up', () => {
    expect(roundUps([T({ amount: 43, date: '2026-03-01' }), T({ amount: 50, date: '2026-03-02' }), T({ amount: 7, kind: 'in', date: '2026-03-02' })], '2026-03')).toBe(7);
  });
  it('suggests flexible categories to trim', () => {
    expect(cutIdeas([T({ category: 'Rent', amount: 9000 }), T({ category: 'Fun', amount: 2000 }), T({ amount: 500 })], '2026-03')).toEqual([{ category: 'Fun', total: 2000, tenPct: 200 }, { category: 'Food', total: 500, tenPct: 50 }]);
  });
  it('finds goals with a plan but no deposit this month', () => {
    const l = [g({ id: '1', monthly: 100 }), g({ id: '2', monthly: 100, deposits: [{ date: '2026-03-01', amount: 100 }] }), g({ id: '3' })];
    expect(missedThisMonth(l, '2026-03-15').map((x) => x.id)).toEqual(['1']);
  });
  it('hints that an emergency fund should come first', () => {
    expect(priorityHint([g({ id: '1', name: 'Trip', priority: 1 }), g({ id: '2', name: 'Emergency fund', priority: 2 })])).toContain('priority 1');
    expect(priorityHint([g({ id: '1' }), g({ id: '2', name: 'Trip' })])).toContain('emergency fund');
    expect(priorityHint([g({ name: 'Emergency fund' })])).toBeNull();
  });
  it('exports deposits as CSV', () => {
    expect(goalCsv(g({ deposits: [{ date: '2026-02-01', amount: -5, reason: 'a, b' }, { date: '2026-01-01', amount: 10, by: 'Me' }] }))).toBe('date,amount,by,reason\n2026-01-01,10,Me,\n2026-02-01,-5,,"a, b"');
  });
});
