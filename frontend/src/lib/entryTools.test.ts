import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { applyRules, bulkCategory, bulkDelete, bulkTag, calcAmount, findTxns, groupTxns, inr, likelyDuplicate, mergeCategories, needsSorting, parseAmount, parseBulk, parseSentence, previewRules, rupeesInWords, similarCategories, sortTxns, unusuallyLarge } from './entryTools';

const T = (id: string, date: string, amount: number, o: Partial<Txn> = {}): Txn => ({ id, date, kind: 'out', amount, category: 'Food', note: '', ...o });

describe('amounts', () => {
  it('reads short forms and Indian grouping', () => {
    expect(parseAmount('1,23,456.50')).toBe(123456.5); expect(parseAmount('₹ 2k')).toBe(2000); expect(parseAmount('1.5L')).toBe(150000); expect(parseAmount('2cr')).toBe(20000000);
    expect(parseAmount('tea')).toBeNull(); expect(parseAmount('')).toBeNull();
  });
  it('calculates safely', () => {
    expect(calcAmount('250+80*2')).toBe(410); expect(calcAmount('(100+50)/3')).toBe(50); expect(calcAmount('-5+10')).toBe(5);
    expect(calcAmount('1/0')).toBeNull(); expect(calcAmount('alert(1)')).toBeNull(); expect(calcAmount('2+')).toBeNull();
  });
  it('formats and speaks rupees', () => {
    expect(inr(1234567.5)).toBe('12,34,567.50'); expect(inr(999)).toBe('999.00'); expect(inr(-1500)).toBe('-1,500.00');
    expect(rupeesInWords(125000)).toBe('one lakh twenty five thousand rupees'); expect(rupeesInWords(0)).toBe('zero rupees');
    expect(rupeesInWords(10.5)).toBe('ten rupees and fifty paise'); expect(rupeesInWords(20000000)).toBe('two crore rupees');
  });
});

describe('sentences and bulk', () => {
  it('parses a typed sentence', () => {
    expect(parseSentence('tea 20 yesterday', '2026-03-10')).toMatchObject({ amount: 20, date: '2026-03-09', kind: 'out', note: 'tea' });
    expect(parseSentence('salary 50k', '2026-03-10')).toMatchObject({ amount: 50000, kind: 'in' });
    expect(parseSentence('just words', '2026-03-10')).toBeNull(); expect(parseSentence('0 nothing', '2026-03-10')).toBeNull();
  });
  it('uses your rules before guessing', () => {
    expect(parseSentence('chai stall 30', '2026-03-10', [{ contains: 'chai', category: 'Fun' }])?.category).toBe('Fun');
  });
  it('reports bad lines instead of dropping them', () => {
    const r = parseBulk('rent 12000\n\nnonsense line\nzomato 450 2026-03-01', '2026-03-10');
    expect(r.rows).toHaveLength(2); expect(r.errors).toEqual([{ line: 3, text: 'nonsense line' }]); expect(r.rows[1].date).toBe('2026-03-01');
  });
});

describe('rules and warnings', () => {
  const rules = [{ contains: 'swiggy', category: 'Fun' }, { contains: 'swi', category: 'Other' }];
  it('first rule wins and previews without changing', () => {
    expect(applyRules('Swiggy order', rules)).toBe('Fun');
    const tx = [T('1', '2026-03-01', 100, { note: 'swiggy', category: 'Food' }), T('2', '2026-03-01', 5, { note: 'bus', category: 'Transport' })];
    expect(previewRules(tx, rules)).toEqual([{ id: '1', from: 'Food', to: 'Fun' }]); expect(tx[0].category).toBe('Food');
  });
  it('warns about duplicates and giant amounts', () => {
    const tx = [T('1', '2026-03-01', 100)];
    expect(likelyDuplicate(tx, { date: '2026-03-01', kind: 'out', amount: 100 })?.id).toBe('1'); expect(likelyDuplicate(tx, { date: '2026-03-02', kind: 'out', amount: 100 })).toBeNull();
    const hist = [50, 60, 55, 45, 52].map((a, i) => T(String(i), '2026-03-01', a));
    expect(unusuallyLarge(hist, 'Food', 800)).toBe(true); expect(unusuallyLarge(hist, 'Food', 100)).toBe(false); expect(unusuallyLarge(hist.slice(0, 2), 'Food', 9999)).toBe(false);
  });
});

describe('finding, grouping and bulk edits', () => {
  const tx = [T('1', '2026-03-01', 100, { note: 'lunch #work' }), T('2', '2026-03-02', 900, { category: 'Rent', note: 'rent' }), T('3', '2026-02-20', 50, { kind: 'in', category: 'Other', note: 'refund' })];
  it('filters on several things at once', () => {
    expect(findTxns(tx, { min: 100, max: 500 }).map((t) => t.id)).toEqual(['1']); expect(findTxns(tx, { tag: 'work' }).map((t) => t.id)).toEqual(['1']);
    expect(findTxns(tx, { q: 'RENT', from: '2026-03-01' }).map((t) => t.id)).toEqual(['2']); expect(findTxns(tx, { kind: 'in' })).toHaveLength(1);
  });
  it('sorts and groups', () => {
    expect(sortTxns(tx, 'amount', 'desc').map((t) => t.id)).toEqual(['2', '1', '3']);
    const g = groupTxns(tx, 'month'); expect(g.map((x) => x.key)).toEqual(['2026-03', '2026-02']); expect(g[0].spending).toBe(1000); expect(g[1].income).toBe(50);
  });
  it('flags entries to sort out', () => { expect(needsSorting([...tx, T('4', '1999-01-01', 5), T('5', '2030-01-01', 5)], '2026-03-10').map((x) => x.id)).toEqual(['3', '4', '5']); });
  it('bulk edits return new lists', () => {
    expect(bulkCategory(tx, ['1', '2'], 'Fun').filter((t) => t.category === 'Fun')).toHaveLength(2); expect(bulkDelete(tx, ['1'])).toHaveLength(2);
    const tagged = bulkTag(tx, ['2'], 'home'); expect(tagged[1].note).toBe('rent #home'); expect(bulkTag(tagged, ['2'], '#home')[1].note).toBe('rent #home');
    expect(mergeCategories(tx, 'Rent', 'Bills')[1].category).toBe('Bills'); expect(similarCategories(['Gift', 'Gifts', 'Food'])).toEqual([['Gift', 'Gifts']]);
  });
});
