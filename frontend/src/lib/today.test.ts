import { describe, expect, it } from 'vitest';
import { searchAll, todayAlerts, type Sources } from './today';

const fmt = (n: number) => `Rs ${n}`;
const T = '2026-03-15';
const base: Sources = { bills: [], invoices: [], goals: [], txns: [], limits: {} };

describe('today alerts', () => {
  it('is empty with no data', () => { expect(todayAlerts(base, T, fmt)).toEqual([]); });
  it('collects overdue and due bills, late invoices, budget overruns and goals behind, urgent first', () => {
    const a = todayAlerts({
      bills: [
        { id: '1', name: 'Phone', amount: 500, freq: 'monthly', due: '2026-03-10', autopay: false },
        { id: '2', name: 'Rent', amount: 9000, freq: 'monthly', due: '2026-03-15', autopay: true },
        { id: '3', name: 'Gym', amount: 800, freq: 'monthly', due: '2026-03-17', autopay: false },
        { id: '4', name: 'Car', amount: 100, freq: 'yearly', due: '2026-09-01', autopay: false },
      ],
      invoices: [
        { id: 'a', customer: 'Asha', ref: '', issued: '2026-01-01', due: '2026-01-31', amount: 1000, payments: [] },
        { id: 'b', customer: 'Ravi', ref: '', issued: '2026-03-01', due: '2026-03-10', amount: 300, payments: [] },
        { id: 'c', customer: 'Meena', ref: '', issued: '2026-03-01', due: '2026-03-17', amount: 200, payments: [] },
      ],
      goals: [{ id: 'g', name: 'Bike', target: 12000, deadline: '2026-09-15', monthly: 100, deposits: [], start: '2026-01-01' }],
      txns: [{ id: 't', date: '2026-03-02', kind: 'out', amount: 6000, category: 'Food', note: '' }, { id: 'u', date: '2026-03-03', kind: 'out', amount: 900, category: 'Fun', note: '' }],
      limits: { Food: 5000, Fun: 1000 },
    }, T, fmt);
    expect(a.map((x) => x.level)).toEqual(['urgent', 'urgent', 'urgent', 'urgent', 'soon', 'soon', 'soon', 'note', 'note']);
    const text = a.map((x) => x.text).join(' | ');
    expect(text).toContain('Phone bill is 5 days overdue');
    expect(text).toContain('Rent bill is due today (Rs 9000), autopay is on');
    expect(text).toContain('Asha owes Rs 1000, 43 days late');
    expect(text).toContain('Food is Rs 1000 over');
    expect(text).toContain('Gym bill is due in 2 days');
    expect(text).toContain('Ravi owes Rs 300, 5 days late');
    expect(text).toContain('Fun has used 90%');
    expect(text).toContain('Meena should pay Rs 200 by 2026-03-17');
    expect(text).toContain('Bike goal is behind plan');
    expect(text).not.toContain('Car');
  });
});

describe('search everywhere', () => {
  const s = {
    ...base,
    txns: [{ id: 't', date: '2026-03-02', kind: 'out' as const, amount: 50, category: 'Food', note: 'Goa lunch' }],
    bills: [{ id: '1', name: 'Goa hotel', amount: 4000, freq: 'once' as const, due: '2026-04-01', autopay: false }],
    invoices: [{ id: 'a', customer: 'GoaTours', ref: 'INV-1', issued: '2026-01-01', due: '2026-01-31', amount: 1000, payments: [] }],
    goals: [{ id: 'g', name: 'Goa trip', target: 20000, deadline: null, monthly: null, deposits: [], start: '2026-01-01' }],
    shared: [{ what: 'Taxi', paidBy: 'Goa Ravi', amount: 300 }],
  };
  it('finds matches on every page, ignoring case, newest dated first', () => {
    const h = searchAll('goa', s, fmt);
    expect(h.map((x) => x.label)).toEqual(['Bills', 'Money log', 'Invoices', 'Savings goals', 'Shared expenses']);
  });
  it('needs two characters and respects the limit', () => {
    expect(searchAll('g', s, fmt)).toEqual([]);
    expect(searchAll('goa', s, fmt, 2)).toHaveLength(2);
  });
});
