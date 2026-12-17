import { describe, expect, it } from 'vitest';
import { addSample, checklist, dailySummary, hasSample, pruneHidden, removeSample, sampleData, snoozeUntil, visibleAlerts, type Store } from './starter';

const empty: Store = { txns: [], bills: [], goals: [], invoices: [], limits: {} };
const T0 = '2026-03-20';

describe('sample data', () => {
  it('adds and removes sample entries without touching the user’s own', () => {
    const mine: Store = { ...empty, txns: [{ id: 'u1', date: T0, kind: 'out', amount: 5, category: 'Food', note: 'mine' }], limits: { Food: 9000 } };
    const withS = addSample(mine, T0);
    expect(hasSample(withS)).toBe(true);
    expect(withS.txns.length).toBe(1 + sampleData(T0).txns.length);
    expect(withS.limits.Food).toBe(9000);
    expect(withS.limits.Fun).toBe(2000);
    expect(addSample(withS, T0).txns.length).toBe(withS.txns.length);
    const back = removeSample(withS, T0);
    expect(back).toEqual({ ...mine, limits: { Food: 9000 } });
    expect(hasSample(back)).toBe(false);
  });
});

describe('setup checklist', () => {
  it('ticks steps from real data only', () => {
    expect(checklist(addSample(empty, T0)).filter((s) => s.done).map((s) => s.key)).toEqual(['budget']);
    const real: Store = { ...empty, bills: [{ id: 'b', name: 'x', amount: 1, freq: 'monthly', due: T0, autopay: false }], limits: { Food: 1 } };
    expect(checklist(real).map((s) => s.done)).toEqual([false, true, true, false]);
  });
});

describe('daily summary', () => {
  it('works out yesterday, today and safe spending per day', () => {
    const s: Store = { ...empty, limits: { Food: 3100, Rent: 0 }, txns: [
      { id: '1', date: '2026-03-19', kind: 'out', amount: 200, category: 'Food', note: '' },
      { id: '2', date: '2026-03-20', kind: 'out', amount: 50, category: 'Transport', note: '' },
      { id: '3', date: '2026-03-02', kind: 'out', amount: 900, category: 'Food', note: '' },
    ] };
    expect(dailySummary(s, T0)).toEqual({ spentYesterday: 200, spentToday: 50, budgetLeft: 2000, perDay: 166.67, daysLeft: 12 });
    expect(dailySummary(empty, T0).perDay).toBeNull();
  });
});

describe('hidden alerts', () => {
  it('hides until the snooze date and prunes old entries', () => {
    const until = snoozeUntil(T0, 3);
    expect(until).toBe('2026-03-23');
    const a = [{ text: 'A' }, { text: 'B' }];
    expect(visibleAlerts(a, { A: until }, T0)).toEqual([{ text: 'B' }]);
    expect(visibleAlerts(a, { A: until }, '2026-03-24')).toEqual(a);
    expect(pruneHidden({ A: '2026-03-01', B: until }, T0)).toEqual({ B: until });
  });
});
