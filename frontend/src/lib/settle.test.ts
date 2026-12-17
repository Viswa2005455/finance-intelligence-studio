import { describe, expect, it } from 'vitest';
import { balances, expiring, missingNominee, settle, type Paper, type Share } from './settle';

const S = (paidBy: string, amount: number, among: string[]): Share => ({ id: Math.random().toString(), what: 'x', paidBy, amount, among });
describe('settle up', () => {
  it('balances an even split', () => {
    const b = balances([S('A', 300, ['A', 'B', 'C'])]); expect(b).toEqual({ A: 200, B: -100, C: -100 });
  });
  it('the odd paisa stays with the payer, and balances always sum to zero', () => {
    const b = balances([S('A', 100, ['A', 'B', 'C'])]); expect(b.B).toBe(-33.33); expect(b.C).toBe(-33.33); expect(Math.round(Object.values(b).reduce((s, x) => s + x, 0) * 100)).toBe(0);
  });
  it('settles with the fewest payments', () => {
    const b = balances([S('A', 300, ['A', 'B', 'C']), S('B', 90, ['A', 'B', 'C'])]);
    const p = settle(b); expect(p.length).toBeLessThanOrEqual(2); const net: Record<string, number> = {}; p.forEach((x) => { net[x.from] = (net[x.from] ?? 0) - x.amount; net[x.to] = (net[x.to] ?? 0) + x.amount; });
    expect(net.A).toBe(b.A); expect(net.B).toBe(b.B); expect(net.C).toBe(b.C);
  });
  it('ignores empty shares and nothing to settle', () => { expect(balances([S('A', 0, ['A']), S('A', 5, [])])).toEqual({}); expect(settle({ A: 0, B: 0 })).toEqual([]); });
});
describe('papers', () => {
  const P = (name: string, expires: string, nominee: string): Paper => ({ id: name, name, where: 'locker', nominee, expires });
  it('finds papers expiring soon and those missing a nominee', () => {
    const ps = [P('car insurance', '2026-04-01', 'Sam'), P('passport', '2030-01-01', ''), P('old', '2026-01-01', 'x')];
    expect(expiring(ps, '2026-03-10', 60).map((p) => p.name)).toEqual(['old', 'car insurance']); expect(missingNominee(ps).map((p) => p.name)).toEqual(['passport']);
  });
});
