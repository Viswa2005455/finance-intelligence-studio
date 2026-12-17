import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { compareMonths, incomeLetter, incomeSummary, lastMonths, plainSummary, savingsRateTrend, shareFormatter } from './reportsFor';

const t = (id: string, date: string, kind: 'in' | 'out', amount: number, category = 'Food'): Txn => ({ id, date, kind, amount, category, note: '' });
const data = [
  t('1', '2026-01-05', 'in', 50000, 'Salary'), t('2', '2026-01-10', 'out', 20000),
  t('3', '2026-02-05', 'in', 60000, 'Salary'), t('4', '2026-02-10', 'out', 30000, 'Rent'),
  t('5', '2026-03-05', 'in', 40000, 'Salary'), t('6', '2026-03-10', 'out', 10000),
];

describe('reportsFor', () => {
  it('finds earlier months newest first', () => expect(lastMonths(data, '2026-03', 6)).toEqual(['2026-02', '2026-01']));
  it('averages income over earlier months', () => {
    const s = incomeSummary(data, '2026-03', 6);
    expect(s.months).toBe(2); expect(s.avgIncome).toBe(55000); expect(s.lowest).toBe(50000); expect(s.highest).toBe(60000);
  });
  it('writes a letter and is honest when there is no data', () => {
    expect(incomeLetter(incomeSummary(data, '2026-03'), (v) => `₹${v}`, 'Asha')).toContain('Average monthly income: ₹55000');
    expect(incomeLetter(incomeSummary([], '2026-03'), (v) => `${v}`)).toContain('Not enough entries');
  });
  it('compares two months by category', () => {
    const c = compareMonths(data, '2026-01', '2026-02');
    expect(c.incomeChange).toBe(10000); expect(c.cats[0].change).toBeGreaterThan(0);
  });
  it('gives savings rate per month', () => expect(savingsRateTrend(data).map((x) => x.ratePct)).toEqual([60, 50, 75]));
  it('rounds or hides for sharing', () => {
    const f = (v: number) => `${v}`;
    expect(shareFormatter('round', f)(12345)).toBe('12000'); expect(shareFormatter('hide', f)(1)).toBe('••••'); expect(shareFormatter('exact', f)(12345)).toBe('12345');
  });
  it('writes a plain paragraph', () => expect(plainSummary(data, '2026-01', (v) => `${v}`)).toContain('You kept 30000'));
});
