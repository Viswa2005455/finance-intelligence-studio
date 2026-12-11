import { describe, expect, it } from 'vitest';
import { DEFAULT_SCHEDULE, compareYears, copyLimits, instalmentPlan, limitsFor, byCategory, countedTotal, inYear, missingReceipts, receiptCoverage, summaryText, toCsv, total, validDate, yearLabel, yearOf, yearsPresent, type Item } from './taxFolder';

const it_ = (o: Partial<Item> = {}): Item => ({ id: 'a', date: '2025-06-01', category: 'Medical', amount: 100, note: '', receipt: true, ...o });
const fmt = (n: number) => `Rs ${n}`;

describe('years', () => {
  it('puts January to March in the year that started the previous April', () => {
    expect(yearOf('2026-02-10', 4)).toBe(2025);
    expect(yearOf('2026-04-01', 4)).toBe(2026);
    expect(yearOf('2026-03-31', 4)).toBe(2025);
    expect(yearOf('2026-02-10', 1)).toBe(2026);
  });
  it('labels years', () => {
    expect(yearLabel(2025, 4)).toBe('2025-26');
    expect(yearLabel(2099, 4)).toBe('2099-00');
    expect(yearLabel(2025, 1)).toBe('2025');
  });
  it('lists years present, newest first, and filters', () => {
    const l = [it_({ date: '2024-05-01' }), it_({ date: '2026-01-01' }), it_({ date: '2025-08-01' })];
    expect(yearsPresent(l, 4)).toEqual([2025, 2024]);
    expect(inYear(l, 2025, 4)).toHaveLength(2);
  });
  it('validates dates', () => { expect(validDate('2025-02-29')).toBe(false); expect(validDate('2024-02-29')).toBe(true); });
});

describe('categories and limits', () => {
  const l = [
    it_({ id: '1', category: 'Insurance premium', amount: 30000 }),
    it_({ id: '2', category: 'Insurance premium', amount: 30000, receipt: false }),
    it_({ id: '3', category: 'Medical', amount: 5000 }),
  ];
  it('sums per category with counts and missing receipts, largest first', () => {
    const r = byCategory(l);
    expect(r.map((x) => x.category)).toEqual(['Insurance premium', 'Medical']);
    expect(r[0]).toMatchObject({ total: 60000, count: 2, noReceipt: 1, limit: null });
  });
  it('shows room under a limit and the excess over it', () => {
    const r = byCategory(l, { 'Insurance premium': 50000, Medical: 25000 });
    expect(r.find((x) => x.category === 'Insurance premium')).toMatchObject({ over: 10000, room: 0 });
    expect(r.find((x) => x.category === 'Medical')).toMatchObject({ over: 0, room: 20000 });
  });
  it('lists a category that has a limit but no entries yet, and ignores empty or zero limits', () => {
    const r = byCategory(l, { Donation: 10000, Rent: 0, Education: null });
    expect(r.find((x) => x.category === 'Donation')).toMatchObject({ total: 0, room: 10000 });
    expect(r.find((x) => x.category === 'Rent')).toBeUndefined();
    expect(r.find((x) => x.category === 'Education')).toBeUndefined();
  });
  it('counts only up to the limit for capped categories', () => {
    expect(countedTotal(byCategory(l, { 'Insurance premium': 50000 }))).toBe(55000);
    expect(countedTotal(byCategory(l))).toBe(65000);
  });
});

describe('receipts', () => {
  it('finds entries without receipts and the coverage by amount', () => {
    const l = [it_({ amount: 300 }), it_({ amount: 100, receipt: false })];
    expect(missingReceipts(l)).toHaveLength(1);
    expect(receiptCoverage(l)).toBe(75);
    expect(receiptCoverage([])).toBe(100);
    expect(total(l)).toBe(400);
  });
});

describe('exports', () => {
  it('writes CSV in date order and quotes notes', () => {
    const c = toCsv([it_({ id: '2', date: '2025-09-01', note: 'Dr. Rao, clinic' }), it_({ id: '1', date: '2025-05-01', receipt: false })]).split('\r\n');
    expect(c[0]).toBe('date,category,amount,note,receipt kept');
    expect(c[1]).toBe('2025-05-01,Medical,100,,no');
    expect(c[2]).toBe('2025-09-01,Medical,100,"Dr. Rao, clinic",yes');
  });
  it('writes a text summary with limits and missing receipts', () => {
    const s = summaryText([it_({ amount: 60000, receipt: false })], '2025-26', fmt, { Medical: 50000 });
    expect(s).toContain('Tax folder, year 2025-26');
    expect(s).toContain('Medical: Rs 60000 (1 entry), limit Rs 50000, Rs 10000 over');
    expect(s).toContain('1 entry has no receipt kept.');
    expect(summaryText([it_()], 'x', fmt)).toContain('Every entry has a receipt.');
  });
});

describe('tax folder upgrades', () => {
  it('keeps limits per year, falls back to the old single set, and copies forward without overwriting', () => {
    expect(limitsFor({}, 2025, { Medical: 100 })).toEqual({ Medical: 100 });
    const by = { '2024': { Medical: 25000, Donation: 5000 }, '2025': { Medical: 30000 } };
    expect(copyLimits(by, 2024, 2025)['2025']).toEqual({ Medical: 30000, Donation: 5000 });
    expect(copyLimits({}, 2024, 2025, { Rent: 1 })['2025']).toEqual({ Rent: 1 });
  });
  it('plans instalments by cumulative share, after what is paid, with dates in the right year', () => {
    const p = instalmentPlan(100000, 20000, DEFAULT_SCHEDULE, 2025, 4);
    expect(p.map((x) => x.date)).toEqual(['2025-06-15', '2025-09-15', '2025-12-15', '2026-03-15']);
    expect(p.map((x) => x.dueBy)).toEqual([15000, 45000, 75000, 100000]);
    expect(p.map((x) => x.pay)).toEqual([0, 25000, 30000, 25000]);
    expect(instalmentPlan(1000, 0, [{ md: '03-15', cumPct: 100 }], 2025, 1)[0].date).toBe('2025-03-15');
  });
  it('compares two years by type, largest change first', () => {
    const c = compareYears([it_({ category: 'Medical', amount: 500 }), it_({ category: 'Donation', amount: 50 })], [it_({ category: 'Medical', amount: 100 }), it_({ category: 'Rent', amount: 1000 })]);
    expect(c).toEqual([
      { category: 'Rent', now: 0, before: 1000, change: -1000 },
      { category: 'Medical', now: 500, before: 100, change: 400 },
      { category: 'Donation', now: 50, before: 0, change: 50 },
    ]);
  });
});
