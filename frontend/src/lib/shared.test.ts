import { describe, expect, it } from 'vitest';
import { balances, migrateGroups, removePerson, settle, settlePayment, shareOf, splitEqually, splitFor, splitWeighted, summaryText, toCsv as sharedCsv, totalSpent, type Expense } from './shared';

const e = (o: Partial<Expense>): Expense => ({ id: 'x', what: 'Dinner', paidBy: 'Asha', amount: 300, among: ['Asha', 'Ravi', 'Meena'], ...o });
const sum = (r: Record<string, number>) => Math.round(Object.values(r).reduce((s, v) => s + v, 0) * 100) / 100;

describe('splitting', () => {
  it('splits evenly', () => { expect(splitEqually(300, ['a', 'b', 'c'])).toEqual({ a: 100, b: 100, c: 100 }); });
  it('hands leftover cents out one each so the parts add up exactly', () => {
    const r = splitEqually(100, ['a', 'b', 'c']);
    expect(r).toEqual({ a: 33.34, b: 33.33, c: 33.33 });
    expect(sum(r)).toBe(100);
    expect(sum(splitEqually(0.07, ['a', 'b', 'c', 'd']))).toBe(0.07);
  });
  it('returns nothing for nobody', () => { expect(splitEqually(50, [])).toEqual({}); });
});

describe('balances', () => {
  it('shows the payer as owed and the others as owing', () => {
    expect(balances(['Asha', 'Ravi', 'Meena'], [e({})])).toEqual({ Asha: 200, Ravi: -100, Meena: -100 });
  });
  it('always nets to zero, even with odd cents and several expenses', () => {
    const list = [e({ amount: 100 }), e({ paidBy: 'Ravi', amount: 55.55, among: ['Ravi', 'Meena'] }), e({ paidBy: 'Meena', amount: 10.01, among: ['Asha', 'Ravi', 'Meena'] })];
    expect(sum(balances(['Asha', 'Ravi', 'Meena'], list))).toBe(0);
  });
  it('lets the payer sit out of the split', () => {
    expect(balances(['Asha', 'Ravi'], [e({ amount: 100, among: ['Ravi'] })])).toEqual({ Asha: 100, Ravi: -100 });
  });
  it('ignores empty or non-positive expenses', () => {
    expect(balances(['Asha'], [e({ amount: 0 }), e({ among: [] }), e({ amount: -5 })])).toEqual({ Asha: 0 });
  });
});

describe('settling up', () => {
  it('pays the biggest creditor from the biggest debtor and clears everything', () => {
    const t = settle({ A: 200, B: -100, C: -100 });
    expect(t).toEqual([{ from: 'B', to: 'A', amount: 100 }, { from: 'C', to: 'A', amount: 100 }]);
  });
  it('uses fewer payments than people when debts chain', () => {
    const bal = { A: 50, B: 30, C: -40, D: -40 };
    const t = settle(bal);
    expect(t.length).toBeLessThanOrEqual(3);
    const after: Record<string, number> = { ...bal };
    for (const x of t) { after[x.from] += x.amount; after[x.to] -= x.amount; }
    for (const v of Object.values(after)) expect(Math.abs(v)).toBeLessThan(0.005);
  });
  it('returns nothing when everyone is square, and terminates', () => { expect(settle({ A: 0, B: 0 })).toEqual([]); expect(settle({})).toEqual([]); });
  it('settles odd cents exactly', () => {
    const bal = balances(['a', 'b', 'c'], [{ id: '1', what: 'x', paidBy: 'a', amount: 100, among: ['a', 'b', 'c'] }]);
    expect(settle(bal)).toEqual([{ from: 'b', to: 'a', amount: 33.33 }, { from: 'c', to: 'a', amount: 33.33 }]);
  });
});

describe('totals and people', () => {
  const list = [e({ amount: 100 }), e({ paidBy: 'Ravi', amount: 50.5, among: ['Ravi', 'Meena'] })];
  it('totals spend and each person’s own share', () => {
    expect(totalSpent(list)).toBe(150.5);
    expect(shareOf(['Asha', 'Ravi', 'Meena'], list)).toEqual({ Asha: 33.34, Ravi: 58.58, Meena: 58.58 });
  });
  it('will not remove someone who appears in an expense', () => {
    expect(removePerson(['Asha', 'Ravi', 'Zed'], list, 'Asha')).toBeNull();
    expect(removePerson(['Asha', 'Ravi', 'Zed'], list, 'Zed')).toEqual(['Asha', 'Ravi']);
  });
  it('writes a settle-up summary', () => {
    const t = summaryText(['Asha', 'Ravi', 'Meena'], [e({})], (n) => `Rs ${n}`);
    expect(t).toContain('Total spent: Rs 300 over 1 expense');
    expect(t).toContain('Ravi pays Asha Rs 100');
    expect(summaryText(['A'], [], (n) => `${n}`)).toContain('Everyone is settled up.');
  });
});


describe('uneven splits', () => {
  it('splits by weight and always adds back to the total', () => {
    expect(splitWeighted(300, { A: 2, B: 1 })).toEqual({ A: 200, B: 100 });
    const r = splitWeighted(100, { A: 1, B: 1, C: 1 });
    expect(sum(r)).toBe(100);
    expect(r).toEqual({ A: 33.34, B: 33.33, C: 33.33 });
    expect(sum(splitWeighted(10, { A: 1.5, B: 2.25, C: 0.25 }))).toBe(10);
    expect(splitWeighted(10, { A: 0 })).toEqual({});
  });
  it('drives balances when an expense has shares', () => {
    const x = e({ amount: 300, paidBy: 'Asha', among: ['Asha', 'Ravi'], shares: { Asha: 1, Ravi: 2 } });
    expect(splitFor(x)).toEqual({ Asha: 100, Ravi: 200 });
    expect(balances(['Asha', 'Ravi'], [x])).toEqual({ Asha: 200, Ravi: -200 });
    expect(removePerson(['Asha', 'Ravi', 'Zed'], [{ ...x, among: [] }], 'Ravi')).toBeNull();
  });
});

describe('repayments and groups', () => {
  it('a recorded repayment clears the debt and is not counted as spending', () => {
    const list = [e({}), settlePayment('s', 'Ravi', 'Asha', 100)];
    expect(balances(['Asha', 'Ravi', 'Meena'], list)).toEqual({ Asha: 100, Ravi: 0, Meena: -100 });
    expect(totalSpent(list)).toBe(300);
    expect(shareOf(['Asha', 'Ravi', 'Meena'], list)).toEqual({ Asha: 100, Ravi: 100, Meena: 100 });
    expect(settle(balances(['Asha', 'Ravi', 'Meena'], list))).toEqual([{ from: 'Meena', to: 'Asha', amount: 100 }]);
  });
  it('moves single-group data into the first group and keeps existing groups', () => {
    const g = migrateGroups(null, { title: 'Goa', people: ['A'], expenses: [e({})], me: 'A' });
    expect(g).toEqual([{ id: 'g1', name: 'Goa', people: ['A'], expenses: [e({})], me: 'A' }]);
    expect(migrateGroups([], {})[0].name).toBe('My group');
    expect(migrateGroups(g, {})).toBe(g);
  });
  it('exports csv with the split and the type', () => {
    const c = sharedCsv([e({ what: 'Dinner, late' }), settlePayment('s', 'Ravi', 'Asha', 100)]).split('\r\n');
    expect(c[1]).toBe('"Dinner, late",Asha,300,Asha 100; Ravi 100; Meena 100,expense');
    expect(c[2]).toBe('Ravi paid Asha,Ravi,100,Asha 100,repayment');
  });
});
