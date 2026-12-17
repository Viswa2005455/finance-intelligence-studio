import { describe, expect, it } from 'vitest';
import type { Bill } from './bills';
import type { Txn } from './ledger';
import { beforePayday, byAccount, cancelSavings, clashes, estimate, myShare, paidThisMonth, payBill, priceRise, runAutopay, shareOfIncome, suggestFromLog, yearlyCosts } from './billsPlus';

const B = (o: Partial<Bill>): Bill => ({ id: Math.random().toString(36).slice(2), name: 'Phone', amount: 300, freq: 'monthly', due: '2026-03-10', autopay: false, ...o });
const T = (date: string, note: string, amount: number): Txn => ({ id: date + note, date, kind: 'out', amount, category: 'Bills', note });

describe('subscriptions from the log', () => {
  it('suggests repeating charges not already listed', () => {
    const tx = ['2026-01-05', '2026-02-05', '2026-03-05'].flatMap((d) => [T(d, 'Netflix', 199), T(d, 'Phone recharge', 299)]);
    expect(suggestFromLog(tx, [B({ name: 'Phone recharge' })]).map((s) => s.name)).toEqual(['netflix']);
  });
});

describe('costs', () => {
  it('works out yearly costs and cancel savings', () => {
    const l = [B({ name: 'A', amount: 100 }), B({ name: 'B', amount: 1200, freq: 'yearly', cancel: true }), B({ name: 'C', amount: 50, freq: 'quarterly', cancel: true }), B({ name: 'D', freq: 'once' })];
    expect(yearlyCosts(l).map((x) => [x.name, x.yearly])).toEqual([['A', 1200], ['B', 1200], ['C', 200]]);
    expect(cancelSavings(l)).toBe(1400);
    expect(shareOfIncome(l, 10000)).toBe(2.17);
    expect(shareOfIncome(l, 0)).toBeNull();
  });
});

describe('paying and history', () => {
  it('records the paid amount, moves the date and spots a price rise', () => {
    const b = payBill(B({ history: [{ date: '2026-02-10', amount: 300 }] }), '2026-03-10', 350)!;
    expect(b.due).toBe('2026-04-10'); expect(b.amount).toBe(350); expect(b.lastPaid).toBe('2026-03-10');
    expect(priceRise(b)).toEqual({ from: 300, to: 350, pct: 16.67 });
    expect(payBill(B({ freq: 'once' }), '2026-03-10')).toBeNull();
  });
  it('estimates variable bills from the last three amounts', () => {
    const v = payBill(B({ variable: true, history: [{ date: '1', amount: 100 }, { date: '2', amount: 200 }] }), '3', 600)!;
    expect(v.amount).toBe(300); expect(estimate(B({}))).toBeNull();
  });
});

describe('planning', () => {
  it('finds weeks with three or more bills', () => {
    const l = [B({ name: 'A', due: '2026-03-02' }), B({ name: 'B', due: '2026-03-04' }), B({ name: 'C', due: '2026-03-07' }), B({ name: 'D', due: '2026-03-20' })];
    expect(clashes(l, '2026-03-01')).toEqual([{ from: '2026-03-02', count: 3, total: 900, names: ['A', 'B', 'C'] }]);
  });
  it('lists bills due before the next payday', () => {
    const l = [B({ name: 'A', due: '2026-03-25' }), B({ name: 'B', due: '2026-04-02' }), B({ name: 'C', due: '2026-03-31' })];
    const r = beforePayday(l, '2026-03-20', 1);
    expect(r.payday).toBe('2026-04-01'); expect(r.bills.map((b) => b.name)).toEqual(['A', 'C']); expect(r.total).toBe(600);
    expect(beforePayday(l, '2026-03-20', 31).payday).toBe('2026-03-31');
  });
  it('logs autopay bills that came due, catching up missed months', () => {
    let n = 0;
    const r = runAutopay([B({ name: 'Net', autopay: true, due: '2026-01-15' }), B({ name: 'Manual', due: '2026-01-01' })], '2026-03-01', () => `x${++n}`, () => 'Bills');
    expect(r.txns.map((t) => t.date)).toEqual(['2026-01-15', '2026-02-15']);
    expect(r.bills.find((b) => b.name === 'Net')!.due).toBe('2026-03-15');
    expect(r.bills.length).toBe(2);
  });
  it('groups by account, tracks paid this month and shares', () => {
    expect(byAccount([B({ account: 'a' }), B({ amount: 1200, freq: 'yearly' })], { a: 'Bank' })).toEqual([{ account: 'Bank', monthly: 300 }, { account: 'Not set', monthly: 100 }]);
    expect(paidThisMonth([B({ lastPaid: '2026-03-02' }), B({ lastPaid: '2026-02-02' })], '2026-03-20').length).toBe(1);
    expect(myShare(B({ amount: 900, people: 3 }))).toBe(300);
  });
});
