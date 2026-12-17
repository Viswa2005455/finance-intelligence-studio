import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import type { Alert } from './today';
import { arrange, daysSinceLastEntry, eveningNudge, helpfulTask, lateIncome, moreAlerts, move, typeOf, unusualSpends, weeklyDigest, wins } from './todayMore';

const T = (date: string, amount: number, o: Partial<Txn> = {}): Txn => ({ id: Math.random().toString(36), date, kind: 'out', amount, category: 'Food', note: '', ...o });
const A = (page: string, level: Alert['level'] = 'soon'): Alert => ({ level, page, text: page, sort: 0 });

describe('alert settings', () => {
  it('types alerts by page and arranges them', () => {
    expect(typeOf(A('/bills'))).toBe('bills'); expect(typeOf(A('/x'))).toBe('other');
    const l = [A('/bills'), A('/goals'), A('/invoices', 'urgent')];
    expect(arrange(l, ['bills'], ['goals', 'invoices']).map((a) => a.page)).toEqual(['/invoices', '/goals']);
    expect(arrange(l, [], ['goals']).map((a) => a.page)).toEqual(['/invoices', '/goals', '/bills']);
  });
  it('moves a type up or down', () => {
    const o = move([], 'invoices', -1);
    expect(o.slice(0, 2)).toEqual(['invoices', 'bills']);
    expect(move(o, 'invoices', -1)).toEqual(o);
  });
});

describe('spending signals', () => {
  it('spots a spend far above usual', () => {
    const tx = [T('2026-02-01', 300), T('2026-02-10', 400), T('2026-02-20', 350), T('2026-03-19', 2500, { note: 'Party' }), T('2026-03-19', 900)];
    expect(unusualSpends(tx, '2026-03-20').map((t) => t.note)).toEqual(['Party']);
  });
  it('notices income that has not come', () => {
    const pay = (d: string) => T(d, 50000, { kind: 'in', category: 'Salary' });
    const tx = [pay('2025-12-01'), pay('2026-01-02'), pay('2026-02-01')];
    expect(lateIncome(tx, '2026-03-06')).toEqual([{ category: 'Salary', usualDay: 1 }]);
    expect(lateIncome(tx, '2026-03-03')).toEqual([]);
    expect(lateIncome([...tx, pay('2026-03-02')], '2026-03-06')).toEqual([]);
  });
  it('counts days since the last entry and nudges in the evening', () => {
    expect(daysSinceLastEntry([T('2026-03-15', 1)], '2026-03-20')).toBe(5); expect(daysSinceLastEntry([], '2026-03-20')).toBeNull();
    expect(eveningNudge([], '2026-03-20', 19)).toBe(true); expect(eveningNudge([T('2026-03-20', 1)], '2026-03-20', 19)).toBe(false); expect(eveningNudge([], '2026-03-20', 9)).toBe(false);
  });
});

describe('alerts from other pages', () => {
  it('gathers medicines, fees, EMIs, low balances and quiet days', () => {
    const a = moreAlerts({
      txns: [T('2026-03-10', 100, { account: 'a' })],
      meds: [{ id: 'm', person: 'Dad', name: 'BP', perDay: 2, stock: 4, counted: '2026-03-20', times: '' }],
      fees: [{ id: 'f', child: 'Riya', what: 'Term 1', due: '2026-03-22', amount: 5000, paid: false }],
      appliances: [], holdings: [],
      debts: [{ id: 'd', name: 'Car loan', kind: 'loan', balance: 1, ratePct: 9, emi: 9000, dueDay: 21 }],
      accounts: [{ id: 'a', name: 'Bank', opening: 500 }], transfers: [], lowBalance: 1000,
    }, '2026-03-20', (n) => `${n}`);
    expect(a.map((x) => x.text)).toEqual(["Dad's BP: 2 days of tablets left", 'Riya Term 1 fee due in 2 days (5000)', 'Car loan payment due in 1 day (9000)', 'Bank is down to 400', 'Nothing logged for 10 days']);
  });
});

describe('wins, digest and a helpful task', () => {
  it('celebrates milestones and no-spend streaks', () => {
    const g = { id: 'g', name: 'Trip', target: 1000, deadline: null, monthly: null, start: '2026-01-01', deposits: [{ date: '2026-01-01', amount: 200 }, { date: '2026-03-18', amount: 400 }] };
    expect(wins([T('2026-03-10', 5)], [g], '2026-03-20')).toEqual(['Trip passed 50% this week.', '9 days in a row with no spending.']);
  });
  it('gives a Monday digest', () => {
    // 2026-03-16 is a Monday
    expect(weeklyDigest([T('2026-03-10', 300), T('2026-03-12', 100, { category: 'Travel' }), T('2026-03-05', 200)], '2026-03-16')).toEqual({ last: 400, prev: 200, top: { name: 'Food', total: 300 } });
    expect(weeklyDigest([T('2026-03-10', 300)], '2026-03-17')).toBeNull();
  });
  it('suggests one useful thing', () => {
    expect(helpfulTask({ txns: 0, budgets: 0, goals: 0, bills: 0, lastBackup: null, todayISO: '2026-03-20' }).page).toBe('/money-log');
    expect(helpfulTask({ txns: 5, budgets: 1, goals: 1, bills: 1, lastBackup: '2026-03-01', todayISO: '2026-03-20' }).page).toBe('/monthly-report');
  });
});
