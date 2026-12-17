import { describe, expect, it } from 'vitest';
import { NAV } from '../nav';
import { RELATED, byGroup, matchActions, navCounts, relatedFor, toggle, visiblePages } from './navMore';

describe('menu helpers', () => {
  it('hides pages but never the safe ones', () => {
    const v = visiblePages(NAV, ['/', '/bills', '/settings']);
    expect(v.some((p) => p.to === '/bills')).toBe(false);
    expect(v.some((p) => p.to === '/')).toBe(true);
    expect(toggle(['a'], 'a')).toEqual([]); expect(toggle([], 'a')).toEqual(['a']);
  });
  it('groups pages in menu order', () => {
    const g = byGroup(NAV);
    expect(g[0].group).toBe('Workspace');
    expect(g.reduce((n, x) => n + x.pages.length, 0)).toBe(NAV.length);
  });
  it('every related link points at a real page', () => {
    for (const [from, tos] of Object.entries(RELATED)) {
      expect(NAV.some((p) => p.to === from)).toBe(true);
      for (const to of tos) expect(NAV.some((p) => p.to === to), `${from} -> ${to}`).toBe(true);
    }
    expect(relatedFor('/money-log', NAV).map((p) => p.to)).toContain('/review');
  });
  it('counts bills due and late invoices', () => {
    const bills = [{ id: 'a', name: 'Rent', amount: 1, due: '2026-03-21', repeat: 'monthly', autopay: false }, { id: 'b', name: 'Gym', amount: 1, due: '2026-04-30', repeat: 'monthly', autopay: false }] as never;
    const inv = [{ id: 'i', customer: 'A', amount: 100, issued: '2026-01-01', due: '2026-02-01', payments: [] }] as never;
    expect(navCounts(bills, inv, '2026-03-20')).toEqual({ '/bills': 1, '/invoices': 1 });
  });
  it('matches quick actions', () => {
    expect(matchActions('add').map((a) => a.label)).toContain('Add a bill');
    expect(matchActions('backup')[0].to).toBe('/device-data');
    expect(matchActions('a')).toEqual([]);
  });
});
