import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { applyRules, balances, bulkSet, dueMonths, duplicates, lastAmountFor, noSpend, owedBack, quickAdds, repeatTxn, ruleFor, running, sortTxns, splitEntry, unassigned, validTransfer, type Repeat } from './ledgerPlus';

const T = (o: Partial<Txn>): Txn => ({ id: Math.random().toString(36).slice(2), date: '2026-03-05', kind: 'out', amount: 100, category: 'Food', note: '', ...o });

describe('accounts and transfers', () => {
  it('works out balances from opening, entries and transfers', () => {
    const acc = [{ id: 'bank', name: 'Bank', opening: 1000 }, { id: 'cash', name: 'Cash', opening: 0 }];
    const tx = [T({ account: 'bank', kind: 'in', amount: 500 }), T({ account: 'cash', amount: 50 }), T({ amount: 7 })];
    const tr = [{ id: 'x', date: '2026-03-06', from: 'bank', to: 'cash', amount: 200, note: 'ATM' }];
    expect(balances(acc, tx, tr)).toEqual([{ id: 'bank', name: 'Bank', balance: 1300 }, { id: 'cash', name: 'Cash', balance: 150 }]);
    expect(balances(acc, tx, tr, '2026-03-05')[1].balance).toBe(-50);
    expect(unassigned(tx, acc)).toBe(1);
    expect(validTransfer({ date: '2026-03-01', from: 'a', to: 'a', amount: 5, note: '' })).toBe(false);
    expect(validTransfer({ date: '2026-03-01', from: 'a', to: 'b', amount: 5, note: '' })).toBe(true);
  });
});

describe('rules', () => {
  it('uses the first matching rule and applies rules to money out only', () => {
    const rules = [{ match: 'swiggy', category: 'Food' }, { match: 'uber', category: 'Transport' }];
    expect(ruleFor('SWIGGY order', rules)).toBe('Food');
    expect(ruleFor('rent', rules)).toBeNull();
    const r = applyRules([T({ note: 'Uber home', category: 'Other' }), T({ note: 'Uber refund', kind: 'in', category: 'Other' }), T({ note: 'swiggy' })], rules);
    expect(r.changed).toBe(1); expect(r.txns[0].category).toBe('Transport'); expect(r.txns[1].category).toBe('Other');
  });
});

describe('quick add', () => {
  it('lists repeated entries with the latest amount', () => {
    const tx = [T({ note: 'Tea', amount: 15, date: '2026-03-01' }), T({ note: 'tea ', amount: 20, date: '2026-03-04' }), T({ note: 'Tea #office', amount: 25, date: '2026-03-02' }), T({ note: 'Once', amount: 999 })];
    expect(quickAdds(tx)).toEqual([{ note: 'tea', category: 'Food', kind: 'out', amount: 20, uses: 3 }]);
    expect(lastAmountFor(tx, 'TEA')).toBe(20);
    expect(lastAmountFor(tx, 'nothing')).toBeNull();
  });
});

describe('split entries', () => {
  it('splits only when the parts add up', () => {
    let n = 0; const id = () => `s${++n}`;
    const base = { date: '2026-03-05', kind: 'out' as const, amount: 1000, note: 'Big Bazaar' };
    const s = splitEntry(base, [{ category: 'Food', amount: 700 }, { category: 'Shopping', amount: 300 }], id)!;
    expect(s.map((x) => [x.category, x.amount, x.note])).toEqual([['Food', 700, 'Big Bazaar (split)'], ['Shopping', 300, 'Big Bazaar (split)']]);
    expect(splitEntry(base, [{ category: 'Food', amount: 700 }, { category: 'Shopping', amount: 200 }], id)).toBeNull();
    expect(splitEntry(base, [{ category: 'Food', amount: 1000 }], id)).toBeNull();
  });
});

describe('repeating entries', () => {
  const r: Repeat = { id: 'r', note: 'Rent', amount: 15000, kind: 'out', category: 'Rent', day: 31, done: ['2026-01'] };
  it('finds months whose day has passed and that were not handled', () => {
    expect(dueMonths(r, '2026-03-30', '2026-01')).toEqual(['2026-02']);
    expect(dueMonths(r, '2026-03-31', '2026-01')).toEqual(['2026-02', '2026-03']);
    expect(dueMonths({ ...r, day: 5 }, '2026-03-04', '2026-03')).toEqual([]);
  });
  it('makes an entry on the right day, capped at month end', () => {
    expect(repeatTxn(r, '2026-02', 'x')).toEqual({ id: 'x', date: '2026-02-28', kind: 'out', amount: 15000, category: 'Rent', note: 'Rent' });
  });
});

describe('checks and views', () => {
  it('finds likely duplicates within two days', () => {
    const a = T({ id: 'a', note: 'Petrol', date: '2026-03-01' }), b = T({ id: 'b', note: 'petrol', date: '2026-03-03' }), c = T({ id: 'c', note: 'Petrol', date: '2026-03-09' });
    expect(duplicates([c, b, a]).map(([x, y]) => x.id + y.id)).toEqual(['ab']);
  });
  it('counts no-spend days and the current streak', () => {
    const tx = [T({ date: '2026-03-02' }), T({ date: '2026-03-05', kind: 'in' })];
    expect(noSpend(tx, '2026-03', '2026-03-06')).toEqual({ days: 5, streak: 4, of: 6 });
    expect(noSpend(tx, '2026-04', '2026-03-06')).toEqual({ days: 0, streak: 0, of: 0 });
  });
  it('keeps a running balance from earlier months', () => {
    const tx = [T({ id: 'old', date: '2026-02-01', kind: 'in', amount: 1000 }), T({ id: 'x', date: '2026-03-02', amount: 100 }), T({ id: 'y', date: '2026-03-01', kind: 'in', amount: 50 })];
    const m = running(tx, '2026-03');
    expect(m.get('y')).toBe(1050); expect(m.get('x')).toBe(950);
  });
  it('sorts, bulk edits and totals money owed back', () => {
    const tx = [T({ id: '1', amount: 5, category: 'B' }), T({ id: '2', amount: 50, category: 'A', reimb: 'owed' }), T({ id: '3', amount: 9, reimb: 'paid' })];
    expect(sortTxns(tx, 'amount').map((t) => t.id)).toEqual(['2', '3', '1']);
    expect(sortTxns(tx, 'category')[0].id).toBe('2');
    expect(bulkSet(tx, ['1', '3'], { category: 'Fun' }).map((t) => t.category)).toEqual(['Fun', 'A', 'Fun']);
    expect(owedBack(tx)).toBe(50);
  });
});
