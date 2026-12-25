import { describe, expect, it } from 'vitest';
import { monthEndSteps, progress } from './monthEnd';
import type { Txn } from './ledger';

const t = (o: Partial<Txn>) => ({ id: 'x', date: '2026-12-02', kind: 'out', amount: 10, category: 'Food', note: '', ...o }) as Txn;
const base = { billDueDates: [], lastBackup: '2026-12-15', todayISO: '2026-12-18', ym: '2026-12', ticks: [] as string[] };

describe('month-end checklist', () => {
  it('checks itself from the data', () => {
    const s = monthEndSteps({ ...base, txns: [t({ kind: 'in' }), t({ category: 'Other' })], billDueDates: ['2026-12-01', '2027-01-01'], lastBackup: null });
    const by = Object.fromEntries(s.map((x) => [x.id, x]));
    expect(by.income.done).toBe(true);
    expect(by.cats.done).toBe(false); expect(by.cats.note).toBe('1 entry is in Other.');
    expect(by.bills.done).toBe(false); expect(by.bills.note).toBe('1 bill is overdue.');
    expect(by.backup.done).toBe(false);
  });
  it('lets you tick the manual steps and counts progress', () => {
    const s = monthEndSteps({ ...base, txns: [t({ kind: 'in' })], ticks: ['balances', 'goal'] });
    expect(progress(s)).toEqual({ done: 6, total: 7 });
  });
  it('ignores entries from other months', () => {
    const s = monthEndSteps({ ...base, txns: [t({ kind: 'in', date: '2026-11-30' })] });
    expect(s[0].done).toBe(false);
  });
});
