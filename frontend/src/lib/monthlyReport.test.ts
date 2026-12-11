import { describe, expect, it } from 'vitest';
import { buildExtras, byWeekday, extrasText, goalsInMonth, invoicesInMonth, lastYearSame, tagSummary, yearToDate, buildReport, changePct, highlights, monthName, reportText, topExpenses } from './monthlyReport';
import type { Txn } from './ledger';

let n = 0;
const tx = (date: string, kind: 'in' | 'out', amount: number, category: string, note = ''): Txn => ({ id: `t${++n}`, date, kind, amount, category, note });
const data = [
  tx('2026-02-01', 'in', 50000, 'Other', 'Salary'), tx('2026-02-03', 'out', 11000, 'Rent', 'Rent'), tx('2026-02-10', 'out', 4000, 'Food', 'Groceries'),
  tx('2026-03-01', 'in', 50000, 'Other', 'Salary'), tx('2026-03-03', 'out', 11000, 'Rent', 'Rent'), tx('2026-03-10', 'out', 6000, 'Food', 'Groceries'), tx('2026-03-15', 'out', 3000, 'Fun', 'Concert'),
];
const fmt = (v: number) => `₹${v}`;

describe('helpers', () => {
  it('month name and percent change', () => {
    expect(monthName('2026-03')).toBe('March 2026');
    expect(changePct(100, 150)).toBe(50);
    expect(changePct(200, 100)).toBe(-50);
    expect(changePct(0, 100)).toBeNull();
  });
  it('top expenses are the largest first and only that month', () => {
    const t = topExpenses(data, '2026-03', 2);
    expect(t.map((x) => x.amount)).toEqual([11000, 6000]);
    expect(topExpenses(data, '2030-01')).toEqual([]);
  });
});

describe('report', () => {
  const r = buildReport(data, { Food: 5000, Rent: 12000 }, '2026-03');
  it('totals, comparison and risers', () => {
    expect(r.cur).toMatchObject({ income: 50000, spending: 20000, saved: 30000 });
    expect(r.prev).not.toBeNull();
    expect(r.spendingChangePct).toBeCloseTo(((20000 - 15000) / 15000) * 100);
    expect(r.risers.map((x) => x.name)).toEqual(['Fun', 'Food']);
    expect(r.risers[0].change).toBe(3000);
    expect(r.risers[0].pct).toBeNull();
    expect(r.biggest?.name).toBe('Rent');
  });
  it('lists categories over budget', () => { expect(r.over.map((o) => o.category)).toEqual(['Food']); });
  it('has no comparison when the previous month is empty', () => {
    const first = buildReport(data, {}, '2026-02');
    expect(first.prev).toBeNull();
    expect(first.spendingChangePct).toBeNull();
    expect(first.risers).toEqual([]);
  });
  it('text report includes the key facts', () => {
    const t = reportText(r, fmt);
    expect(t).toContain('Money report, March 2026');
    expect(t).toContain('Money in: ₹50000');
    expect(t).toContain('Left over: ₹30000 (60% of income)');
    expect(t).toContain('Spending vs last month: +33%');
    expect(t).toContain('- Food: ₹1000 over a limit of ₹5000');
    expect(t).toContain('Biggest expenses:');
  });
  it('an empty month says so instead of printing zeros', () => {
    const e = buildReport(data, {}, '2030-01');
    expect(reportText(e, fmt)).toMatch(/Nothing was logged/);
    expect(highlights(e, fmt)).toEqual([]);
  });
  it('highlights only state what the data supports', () => {
    const h = highlights(r, fmt);
    expect(h[0]).toBe('You kept ₹30000, which is 60% of what came in.');
    expect(h.some((x) => x.includes('Rent was the biggest category'))).toBe(true);
    expect(h.some((x) => x.includes('rose 33%'))).toBe(true);
    expect(h.some((x) => x.includes('One category is over budget: Food'))).toBe(true);
    const deficit = buildReport([tx('2026-03-01', 'in', 100, 'Other'), tx('2026-03-02', 'out', 250, 'Food')], {}, '2026-03');
    expect(highlights(deficit, fmt)[0]).toBe('You spent ₹150 more than came in this month.');
  });
});

describe('extra report sections', () => {
  const X = (date: string, amount: number, note = '', kind: 'in' | 'out' = 'out'): Txn => ({ id: date + note + amount, date, kind, amount, category: 'Food', note });
  const tx = [X('2026-03-02', 100, 'Lunch #work'), X('2026-03-07', 300, 'Movie #fun #work'), X('2026-03-08', 50), X('2026-03-01', 5000, 'Pay', 'in'),
    X('2026-01-10', 200), X('2026-01-01', 4000, 'Pay', 'in'), X('2025-03-05', 900), X('2025-12-31', 9999)];
  it('splits the month’s spending by weekday, Monday first', () => {
    const w = byWeekday(tx, '2026-03');
    expect(w[0]).toEqual({ day: 'Mon', total: 100 }); expect(w[5]).toEqual({ day: 'Sat', total: 300 }); expect(w[6]).toEqual({ day: 'Sun', total: 50 });
  });
  it('totals tags for the month only, counting multi-tag entries under each', () => {
    expect(tagSummary(tx, '2026-03')).toEqual([{ tag: 'work', total: 400, count: 2 }, { tag: 'fun', total: 300, count: 1 }]);
  });
  it('adds up the year so far and ignores other years', () => {
    expect(yearToDate(tx, '2026-03')).toEqual({ income: 9000, spending: 650, saved: 8350, months: 2, avgSpending: 325 });
    expect(yearToDate(tx, '2026-02').spending).toBe(200);
  });
  it('compares with the same month last year when there is one', () => {
    expect(lastYearSame(tx, '2026-03')).toMatchObject({ ym: '2025-03', spending: 900 });
    expect(lastYearSame(tx, '2026-03')!.spendingChangePct).toBeCloseTo(-50, 5);
    expect(lastYearSame(tx, '2026-04')).toBeNull();
  });
  it('picks goal deposits and invoice payments made in the month', () => {
    expect(goalsInMonth([{ name: 'Bike', deposits: [{ date: '2026-03-04', amount: 500 }, { date: '2026-02-01', amount: 1 }] }, { name: 'Trip', deposits: [] }], '2026-03')).toEqual([{ name: 'Bike', amount: 500 }]);
    expect(invoicesInMonth([{ customer: 'A', payments: [{ date: '2026-03-10', amount: 700 }, { date: '2026-04-01', amount: 5 }] }], '2026-03')).toEqual({ total: 700, count: 1 });
  });
  it('writes only the chosen sections that have something to say', () => {
    const e = buildExtras(tx, '2026-03', [], []);
    const f = (n: number) => `Rs ${n}`;
    const all = extrasText(e, ['weekday', 'tags', 'ytd', 'lastyear', 'goals', 'invoices'], f);
    expect(all).toContain('Busiest spending day: Sat (Rs 300)');
    expect(all).toContain('- #work: Rs 400');
    expect(all).toContain('Year so far (2 months)');
    expect(all).toContain('Spending vs March 2025: -50%');
    expect(all).not.toContain('goals'); expect(all).not.toContain('Invoice');
    expect(extrasText(e, [], f)).toBe('');
  });
});
