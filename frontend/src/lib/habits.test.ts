import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { hoursOfWork, loggingStreak, reviewDone, savedByWaiting, upsertReview, waitLeft, wishlistTotal, yearProgress } from './habits';

const T = (date: string): Txn => ({ id: date, date, kind: 'out', amount: 1, category: 'Food', note: '' });

describe('streak', () => {
  it('counts back from today or yesterday', () => {
    expect(loggingStreak([T('2026-03-18'), T('2026-03-19'), T('2026-03-20')], '2026-03-20')).toBe(3);
    expect(loggingStreak([T('2026-03-18'), T('2026-03-19')], '2026-03-20')).toBe(2); // today still open
    expect(loggingStreak([T('2026-03-17')], '2026-03-20')).toBe(0);
  });
  it('is not broken by a pause', () => {
    const tx = [T('2026-03-10'), T('2026-03-11'), T('2026-03-19'), T('2026-03-20')];
    expect(loggingStreak(tx, '2026-03-20')).toBe(2);
    expect(loggingStreak(tx, '2026-03-20', [{ from: '2026-03-12', to: '2026-03-18' }])).toBe(4);
  });
});

describe('review, wishlist and hours', () => {
  it('knows when a review is done and replaces by month', () => {
    expect(reviewDone({ month: '2026-03', answers: ['a', 'b', '', '', ''], note: '' })).toBe(false);
    expect(reviewDone({ month: '2026-03', answers: ['a', 'b', 'c', '', ''], note: '' })).toBe(true);
    const l = upsertReview([{ month: '2026-02', answers: [], note: 'x' }], { month: '2026-03', answers: [], note: 'y' });
    expect(l.map((r) => r.month)).toEqual(['2026-03', '2026-02']); expect(upsertReview(l, { month: '2026-03', answers: [], note: 'z' })).toHaveLength(2);
  });
  it('counts the waiting days and what waiting saved', () => {
    const w = { id: '1', name: 'Shoes', price: 3000, added: '2026-03-01' };
    expect(waitLeft(w, '2026-03-11')).toBe(20); expect(waitLeft(w, '2026-05-01')).toBe(0);
    expect(wishlistTotal([w, { ...w, id: '2', price: 500, dropped: true }, { ...w, id: '3', price: 700, bought: true }])).toBe(3000);
    expect(savedByWaiting([{ ...w, dropped: true }, w])).toBe(3000);
  });
  it('turns a price into hours of work', () => {
    expect(hoursOfWork(3000, 40000, 160)).toEqual({ rate: 250, hours: 12, days: 1.5 });
    expect(hoursOfWork(3000, 0, 160)).toBeNull();
  });
  it('tracks yearly goals', () => { expect(yearProgress([{ id: '1', year: '2026', text: 'a', done: true }, { id: '2', year: '2026', text: 'b', done: false }, { id: '3', year: '2025', text: 'c', done: true }], '2026')).toEqual({ total: 2, done: 1 }); });
});
