import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { CHALLENGE, GUIDES, MYTHS, SCAMS, personalLessons, searchHelp } from './lessons';

const T = (date: string, amount: number, o: Partial<Txn> = {}): Txn => ({ id: Math.random().toString(36), date, kind: 'out', amount, category: 'Shopping', note: '', ...o });

describe('content', () => {
  it('has a full 30-day challenge and complete guides', () => {
    expect(CHALLENGE).toHaveLength(30); expect(new Set(CHALLENGE).size).toBe(30);
    expect(GUIDES.length).toBeGreaterThanOrEqual(7); GUIDES.forEach((g) => expect(g.points.length).toBeGreaterThanOrEqual(5));
    expect(MYTHS.length).toBeGreaterThan(5); expect(SCAMS.length).toBeGreaterThan(5);
  });
});

describe('help search', () => {
  it('finds lessons by words and ignores tiny queries', () => {
    expect(searchHelp('ab')).toEqual([]); // too short
    expect(searchHelp('upi pin')[0].kind).toBe('Scam');
    expect(searchHelp('minimum card')[0].kind).toBe('Myth');
    expect(searchHelp('emergency fund').some((h) => h.kind === 'Guide')).toBe(true);
    expect(searchHelp('zzzz nothing')).toEqual([]);
  });
});

describe('lessons from your own month', () => {
  it('speaks about savings rate and a heavy category', () => {
    const tx = [T('2026-03-01', 50000, { kind: 'in', category: 'Salary' }), T('2026-03-05', 46000, { category: 'Rent' }), T('2026-03-06', 2000, { category: 'Food' })];
    const l = personalLessons(tx, '2026-03');
    expect(l[0].title).toBe('You kept 4% of your income'); expect(l[0].guide).toBe('first-salary');
    expect(l.some((x) => x.title.startsWith('Rent took'))).toBe(true);
  });
  it('says so when nothing is logged', () => { expect(personalLessons([], '2026-03')[0].title).toMatch(/No entries/); });
});
