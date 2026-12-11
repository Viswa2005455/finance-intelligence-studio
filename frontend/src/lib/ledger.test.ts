import { describe, expect, it } from 'vitest';
import { allTags, editTxn, filterTxns, restore, tagTotals, tagsOf, findRecurring, guessCategory, importCsv, mileageClaim, monthSummary, monthlyTrend, normDate, parseCsv, sinkingFund, toCsv, type Txn } from './ledger';

let n = 0;
const id = () => `t${++n}`;
const t = (date: string, kind: 'in' | 'out', amount: number, category: string, note = ''): Txn => ({ id: id(), date, kind, amount, category, note });

describe('dates and csv', () => {
  it('normalises dates and rejects impossible ones', () => {
    expect(normDate('2026-03-05')).toBe('2026-03-05');
    expect(normDate('05/03/2026')).toBe('2026-03-05');
    expect(normDate('5-3-2026')).toBe('2026-03-05');
    expect(normDate('31/02/2026')).toBeNull();
    expect(normDate('hello')).toBeNull();
  });
  it('parses quotes, commas and blank lines', () => {
    expect(parseCsv('a,b\n"x, y","he said ""hi"""\n\n1,2\r\n')).toEqual([['a', 'b'], ['x, y', 'he said "hi"'], ['1', '2']]);
  });
});

describe('import', () => {
  it('reads signed amounts', () => {
    const r = importCsv('Date,Description,Amount\n2026-01-02,Swiggy order,-450.50\n2026-01-03,Salary,50000\nbad,x,1\n', [], id);
    expect(r.error).toBeNull();
    expect(r.txns).toHaveLength(2);
    expect(r.txns[0]).toMatchObject({ kind: 'out', amount: 450.5, category: 'Food' });
    expect(r.txns[1]).toMatchObject({ kind: 'in', amount: 50000 });
    expect(r.skipped).toBe(1);
  });
  it('reads debit and credit columns with thousands separators', () => {
    const r = importCsv('Date,Narration,Debit,Credit\n02/01/2026,Rent,"12,000",\n03/01/2026,Refund,,"1,500.25"\n', [], id);
    expect(r.txns.map((x) => [x.kind, x.amount])).toEqual([['out', 12000], ['in', 1500.25]]);
    expect(r.txns[0].category).toBe('Rent');
  });
  it('skips duplicates of existing entries and within the file', () => {
    const first = importCsv('date,description,amount\n2026-01-02,Coffee,-100\n2026-01-02,Coffee,-100\n', [], id);
    expect(first.txns).toHaveLength(1);
    expect(first.duplicates).toBe(1);
    const again = importCsv('date,description,amount\n2026-01-02,Coffee,-100\n', first.txns, id);
    expect(again.txns).toHaveLength(0);
    expect(again.duplicates).toBe(1);
  });
  it('explains a file it cannot read', () => {
    expect(importCsv('', [], id).error).toMatch(/empty/);
    expect(importCsv('foo,bar\n1,2\n', [], id).error).toMatch(/date column/);
  });
  it('categorises by keyword', () => {
    expect(guessCategory('UBER trip')).toBe('Transport');
    expect(guessCategory('???')).toBe('Other');
  });
  it('export then import round trips with direction and category kept', () => {
    const src = [t('2026-02-01', 'out', 99.99, 'Shopping', 'Lunch, with "friends"'), t('2026-02-02', 'in', 1000, 'Other', 'Pay')];
    const back = importCsv(toCsv(src), [], id);
    expect(back.error).toBeNull();
    expect(back.txns.map((x) => [x.date, x.kind, x.amount, x.category, x.note])).toEqual(src.map((x) => [x.date, x.kind, x.amount, x.category, x.note]));
  });
});

describe('summaries', () => {
  const data = [t('2026-01-05', 'in', 50000, 'Other'), t('2026-01-06', 'out', 12000, 'Rent'), t('2026-01-10', 'out', 3000, 'Food'), t('2026-01-20', 'out', 1000, 'Food'), t('2026-02-05', 'in', 50000, 'Other'), t('2026-02-07', 'out', 20000, 'Shopping')];
  it('month totals, categories and savings rate', () => {
    const s = monthSummary(data, '2026-01');
    expect(s).toMatchObject({ income: 50000, spending: 16000, saved: 34000, count: 4 });
    expect(s.savingsRatePct).toBeCloseTo(68);
    expect(s.categories[0]).toMatchObject({ name: 'Rent', total: 12000 });
    expect(s.categories[1]).toMatchObject({ name: 'Food', total: 4000 });
    expect(s.categories.reduce((a, c) => a + c.pct, 0)).toBeCloseTo(100);
  });
  it('trend lists months in order, empty month is safe', () => {
    expect(monthlyTrend(data).map((m) => m.ym)).toEqual(['2026-01', '2026-02']);
    expect(monthSummary(data, '2030-01')).toMatchObject({ income: 0, spending: 0, savingsRatePct: 0 });
  });
});

describe('recurring and plans', () => {
  it('finds a monthly charge but not a one-off or a varying one', () => {
    const d = [
      t('2026-01-03', 'out', 499, 'Bills', 'Netflix 1234'), t('2026-02-03', 'out', 499, 'Bills', 'Netflix 5678'), t('2026-03-03', 'out', 499, 'Bills', 'NETFLIX'),
      t('2026-01-09', 'out', 250, 'Food', 'Cafe'), t('2026-02-09', 'out', 900, 'Food', 'Cafe'), t('2026-03-09', 'out', 40, 'Food', 'Cafe'),
      t('2026-03-01', 'out', 5000, 'Other', 'Once'),
    ];
    const r = findRecurring(d);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ name: 'netflix', months: 3, typical: 499, yearly: 5988 });
  });
  it('sinking fund monthly amount and edge cases', () => {
    expect(sinkingFund(12000, '2026-12-15', 0, '2026-06-10')).toMatchObject({ months: 6, monthly: 2000, status: 'saving' });
    expect(sinkingFund(12000, '2026-12-15', 12000, '2026-06-10').status).toBe('funded');
    expect(sinkingFund(12000, '2026-05-01', 2000, '2026-06-10')).toMatchObject({ monthly: 10000, status: 'due' });
  });
  it('mileage', () => { expect(mileageClaim(120, 8.5)).toBe(1020); expect(mileageClaim(-5, 8)).toBe(0); });
});

describe('tags, search, edit and undo', () => {
  const T = (o: Partial<Txn>): Txn => ({ id: 'x', date: '2026-01-05', kind: 'out', amount: 100, category: 'Food', note: '', ...o });
  const list = [T({ id: '1', note: 'Dinner #Trip #goa #trip' }), T({ id: '2', note: 'Bus #trip', category: 'Transport', amount: 50 }), T({ id: '3', note: 'Refund #trip', kind: 'in', amount: 30 }), T({ id: '4', note: 'Rent', category: 'Rent' })];
  it('reads hashtags from notes, lower case and without repeats', () => {
    expect(tagsOf('Dinner #Trip #goa #trip')).toEqual(['trip', 'goa']);
    expect(tagsOf('no tags here, just a # sign')).toEqual([]);
    expect(allTags(list)).toEqual([{ tag: 'trip', count: 3 }, { tag: 'goa', count: 1 }]);
  });
  it('totals a tag across months', () => {
    expect(tagTotals(list, '#Trip')).toEqual({ count: 3, income: 30, spending: 150 });
  });
  it('filters by text, tag, category and type together', () => {
    expect(filterTxns(list, { q: 'bus' }).map((t) => t.id)).toEqual(['2']);
    expect(filterTxns(list, { q: 'rent' }).map((t) => t.id)).toEqual(['4']);
    expect(filterTxns(list, { tag: 'trip', kind: 'out' }).map((t) => t.id)).toEqual(['1', '2']);
    expect(filterTxns(list, { category: 'Transport' }).map((t) => t.id)).toEqual(['2']);
    expect(filterTxns(list, {}).length).toBe(4);
  });
  it('edits an entry but refuses a bad amount or date', () => {
    expect(editTxn(list, '4', { amount: 900, note: ' Rent Jan ' }).find((t) => t.id === '4')).toMatchObject({ amount: 900, note: 'Rent Jan' });
    expect(editTxn(list, '4', { amount: 0 })).toBe(list);
    expect(editTxn(list, '4', { date: 'nope' })).toBe(list);
  });
  it('restores deleted entries without duplicating', () => {
    const left = list.filter((t) => t.id !== '2');
    expect(restore(left, [list[1]]).map((t) => t.id).sort()).toEqual(['1', '2', '3', '4']);
    expect(restore(list, [list[1]]).length).toBe(4);
  });
});
