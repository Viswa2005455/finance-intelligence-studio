import { describe, expect, it } from 'vitest';
import { dataScan } from './dataScan';

const store = (o: Record<string, unknown>) => {
  const m = new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const t = (note: string, date = '2026-12-01') => ({ id: note, date, kind: 'out', amount: 10, category: 'Food', note });

describe('dataScan', () => {
  it('finds nothing in empty or broken data', () => {
    expect(dataScan(store({}), '2026-12-17')).toEqual([]);
    expect(dataScan(store({ 'fis.ledger.txns': '{bad' }), '2026-12-17')).toEqual([]);
  });
  it('reports each kind of oddity without changing the data', () => {
    const s = store({
      'fis.ledger.txns': [t('tea'), t('Tea '), t('x', '2027-01-01')],
      'fis.bills.list': [{ due: '2026-01-01' }],
      'fis.goals.list': [{ deadline: null, monthly: null }],
      'fis.invoices.list': [{ ref: '', amount: 100, payments: [{ amount: 150 }] }],
      'fis.shop.items': [{ qty: -2 }],
      'fis.holdings.debts': [{ balance: 0 }],
    });
    const before = s.getItem('fis.ledger.txns');
    expect(dataScan(s, '2026-12-17').map((n) => n.what)).toEqual([
      '1 entry looks like a duplicate', '1 entry is dated in the future', '1 bill has a due date in the past',
      '1 goal has no date and no monthly amount', '1 invoice has no number', '1 invoice is paid more than its amount',
      '1 stock item is below zero', '1 debt with nothing left is still listed',
    ]);
    expect(s.getItem('fis.ledger.txns')).toBe(before);
  });
});
