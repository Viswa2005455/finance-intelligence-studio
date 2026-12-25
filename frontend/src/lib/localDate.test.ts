import { describe, expect, it } from 'vitest';
import { parseChangeLines } from './insights';
import { localMonth, localToday } from './localDate';

describe('local dates', () => {
  it('uses the local calendar day, not the UTC one', () => {
    const justAfterMidnight = new Date(2026, 0, 1, 0, 30);
    expect(localToday(justAfterMidnight)).toBe('2026-01-01');
    expect(localMonth(justAfterMidnight)).toBe('2026-01');
    expect(localToday(new Date(2026, 8, 5, 23, 59))).toBe('2026-09-05');
  });
});

describe('what changed lines', () => {
  it('keeps amounts written with thousands commas whole', () => {
    expect(parseChangeLines('Rent, 10,000, 12,000')).toEqual([{ name: 'Rent', before: 10000, after: 12000 }]);
    expect(parseChangeLines('Food,500,650')).toEqual([{ name: 'Food', before: 500, after: 650 }]);
  });
});
