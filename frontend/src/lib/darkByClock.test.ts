import { describe, expect, it } from 'vitest';
import { darkByClock } from './settings';

describe('dark mode by time of day', () => {
  it('is dark from 7 pm to 7 am', () => {
    expect(darkByClock(new Date(2026, 0, 1, 19, 0))).toBe(true);
    expect(darkByClock(new Date(2026, 0, 1, 6, 59))).toBe(true);
    expect(darkByClock(new Date(2026, 0, 1, 7, 0))).toBe(false);
    expect(darkByClock(new Date(2026, 0, 1, 18, 59))).toBe(false);
  });
});
