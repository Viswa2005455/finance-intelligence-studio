import { describe, expect, it } from 'vitest';
import type { Goal } from './goals';
import { giftPerMonth, goalCard, goalsLine, paceNote, recentSavings, retirement } from './goalsPlus';

const g: Goal = { id: '1', name: 'Phone', target: 20000, deadline: '2027-06-01', monthly: 2000, deposits: [{ date: '2026-12-01', amount: 5000 }], start: '2026-12-01' };
describe('goalsPlus', () => {
  it('works out a gift plan', () => { expect(giftPerMonth({ id: 'a', who: 'Mum', budget: 6000, date: '2027-04-01', put: 0 }, '2026-12-01')).toBe(1500); expect(giftPerMonth({ id: 'a', who: 'Mum', budget: 6000, date: '2026-11-01', put: 6000 }, '2026-12-01')).toBe(0); });
  it('works out a retirement corpus and shows years', () => { const r = retirement({ age: 30, retireAge: 60, monthlyCost: 50000, inflationPct: 6, yearsAfter: 25, returnPct: 10 }); expect(r.years).toBe(30); expect(r.corpus).toBeGreaterThan(50_000_000); expect(r.monthlyNeeded).toBeGreaterThan(0); });
  it('averages recent savings', () => { const t = [{ id: 'a', date: '2026-10-01', kind: 'in' as const, amount: 100, category: 'x', note: '' }, { id: 'b', date: '2026-11-01', kind: 'in' as const, amount: 300, category: 'x', note: '' }]; expect(recentSavings(t, '2026-12')).toBe(200); expect(recentSavings([], '2026-12')).toBeNull(); });
  it('describes pace in words', () => { expect(paceNote(2000, 2500)).toContain('cover'); expect(paceNote(2000, 0)).toContain('left nothing'); expect(paceNote(2000, null)).toContain('Add a few'); });
  it('writes a card and a Today line', () => { expect(goalCard(g, (v) => `${v}`)).toContain('Saved: 5000 (25%)'); expect(goalsLine([g])).toContain('Phone at 25%'); expect(goalsLine([])).toBe('No open goals.'); });
});
