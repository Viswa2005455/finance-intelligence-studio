import { describe, expect, it } from 'vitest';
import { goalTxn, invoiceTxn, sharedTxn, taxCandidates, taxTypeOf, withGoalsLine } from './links';
import type { Txn } from './ledger';

const tx = (o: Partial<Txn>): Txn => ({ id: 't', date: '2025-06-01', kind: 'out', amount: 100, category: 'Other', note: '', ...o });

describe('money log entries from other pages', () => {
  it('records an invoice payment as income with the customer named', () => {
    const t = invoiceTxn({ id: 'i', customer: 'Asha', ref: 'INV-7', issued: '2026-01-01', due: '2026-01-31', amount: 1000, payments: [] }, 400.004, '2026-02-01', 'x');
    expect(t).toEqual({ id: 'x', date: '2026-02-01', kind: 'in', amount: 400, category: 'Other', note: 'Invoice INV-7 from Asha' });
  });
  it('records a goal deposit as Savings', () => {
    expect(goalTxn({ id: 'g', name: 'Bike', target: 1, deadline: null, monthly: null, deposits: [], start: '2026-01-01' }, 50, '2026-01-02', 'y')).toMatchObject({ kind: 'out', category: 'Savings', note: 'Goal: Bike' });
  });
  it('records only my share of a shared expense, to the cent', () => {
    const e = { id: 'e', what: 'Dinner', paidBy: 'Ravi', amount: 100, among: ['Me', 'Ravi', 'Asha'] };
    expect(sharedTxn(e, 'Me', '2026-01-01', 'z')).toMatchObject({ amount: 33.34, category: 'Food', note: 'Dinner (my share)' });
    expect(sharedTxn(e, 'Nobody', '2026-01-01', 'z')).toBeNull();
  });
});

describe('tax folder from the money log', () => {
  it('reads notes first, then the money log category', () => {
    expect(taxTypeOf(tx({ note: 'LIC premium', category: 'Bills' }))).toBe('Insurance premium');
    expect(taxTypeOf(tx({ note: 'Temple donation' }))).toBe('Donation');
    expect(taxTypeOf(tx({ category: 'Health' }))).toBe('Medical');
    expect(taxTypeOf(tx({ category: 'Rent' }))).toBe('Rent');
    expect(taxTypeOf(tx({ category: 'Food', note: 'lunch' }))).toBeNull();
    expect(taxTypeOf(tx({ kind: 'in', category: 'Health' }))).toBeNull();
  });
  it('keeps only the chosen year and skips entries already copied', () => {
    const txns = [tx({ id: '1', date: '2025-05-01', category: 'Health' }), tx({ id: '2', date: '2026-05-01', category: 'Health' }), tx({ id: '3', date: '2026-02-01', note: 'school fees' })];
    const c = taxCandidates(txns, [], 2025, 4);
    expect(c.map((x) => x.id)).toEqual(['log-1', 'log-3']);
    expect(c[0]).toMatchObject({ category: 'Medical', receipt: false });
    expect(taxCandidates(txns, [{ ...c[0] }], 2025, 4).map((x) => x.id)).toEqual(['log-3']);
  });
});

describe('net worth from goals', () => {
  it('adds one goals line and updates it in place later', () => {
    const a = withGoalsLine([{ id: 'a1', name: 'Bank', kind: 'asset', balance: 10 }], 500);
    expect(a).toHaveLength(2);
    expect(withGoalsLine(a, 750).find((x) => x.id === 'goals')?.balance).toBe(750);
    expect(withGoalsLine(a, 750)).toHaveLength(2);
  });
});
