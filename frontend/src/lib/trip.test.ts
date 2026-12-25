import { describe, expect, it } from 'vitest';
import { cleanTag, tripStatus, type Trip } from './trip';
import type { Txn } from './ledger';

const trip: Trip = { id: 't', name: 'Goa', tag: '#Goa', start: '2026-12-10', end: '2026-12-14', budget: 10000 };
const x = (date: string, amount: number, note: string, kind: Txn['kind'] = 'out') => ({ id: date + amount, date, kind, amount, category: 'Fun', note }) as Txn;

describe('trip budget', () => {
  it('counts only tagged spending inside the dates', () => {
    const s = tripStatus(trip, [x('2026-12-10', 1000, 'beach #goa'), x('2026-12-11', 500, 'lunch #GOA'), x('2026-12-11', 700, 'lunch'), x('2026-12-20', 900, 'late #goa'), x('2026-12-11', 50, 'refund #goa', 'in')], '2026-12-11');
    expect(s.spent).toBe(1500);
    expect(s.left).toBe(8500);
    expect(s.byDay).toEqual([{ date: '2026-12-10', spent: 1000 }, { date: '2026-12-11', spent: 500 }]);
  });
  it('works out a daily limit for the days left, today included', () => {
    const s = tripStatus(trip, [x('2026-12-10', 1000, '#goa'), x('2026-12-11', 500, '#goa')], '2026-12-11');
    expect(s.dayNumber).toBe(2); expect(s.daysLeft).toBe(4);
    expect(s.dailyLimit).toBe(2250);
    expect(s.perDay).toBe(750); expect(s.projected).toBe(3750);
  });
  it('handles before and after the trip, and going over', () => {
    expect(tripStatus(trip, [], '2026-12-01')).toMatchObject({ state: 'upcoming', daysLeft: 5, dailyLimit: 2000, perDay: null });
    const over = tripStatus({ ...trip, budget: 100 }, [x('2026-12-10', 500, '#goa')], '2026-12-15');
    expect(over).toMatchObject({ state: 'over-dates', over: true, dailyLimit: null });
  });
  it('cleans tags', () => { expect(cleanTag(' #Goa Trip! ')).toBe('goatrip'); });
});
