import { describe, expect, it } from 'vitest';
import { FOLDED_AT_FIRST, NAV } from '../nav';
import { MAX_ROWS, depreciation, lease, prepaymentSchedule } from './accounting';
import { csvText } from './format';

describe('schedules stay a sensible size', () => {
  it('a mistyped huge count gives a capped schedule instead of freezing the page', () => {
    const huge = 999999999999;
    expect(depreciation(100000, 0, huge, 'straight')).toHaveLength(MAX_ROWS);
    expect(prepaymentSchedule(1200, huge)).toHaveLength(MAX_ROWS);
    expect(lease({ payment: 100, annualRatePct: 8, years: 5, paymentsPerYear: huge, advance: false, initialCosts: 0 }).rows).toHaveLength(MAX_ROWS);
    expect(lease({ payment: 100, annualRatePct: 8, years: huge, paymentsPerYear: 12, advance: true, initialCosts: 0 }).rows).toHaveLength(MAX_ROWS);
  });
  it('an empty payments-a-year box still gives real numbers', () => {
    const r = lease({ payment: 100, annualRatePct: 8, years: 3, paymentsPerYear: 0, advance: false, initialCosts: 0 });
    expect(r.rows).toHaveLength(3);
    expect(r.liability).toBeCloseTo(257.71, 2); // 100/1.08 + 100/1.08^2 + 100/1.08^3
  });
  it('ordinary schedules are unchanged', () => {
    expect(depreciation(1000, 100, 9, 'straight').map((x) => x.expense)).toEqual(Array(9).fill(100));
    expect(prepaymentSchedule(1200, 12)[11].remaining).toBe(0);
  });
});

describe('text in CSV files', () => {
  it('quotes commas and quotes, and stops a spreadsheet running text as a formula', () => {
    expect(csvText('a, "b"')).toBe('"a, ""b"""');
    expect(csvText('=1+1')).not.toMatch(/^"?=/);
  });
});

describe('the short menu', () => {
  it('opens with one short group and keeps every group together', () => {
    const groups = NAV.map((n) => n.group).filter((g, i, a) => g !== a[i - 1]);
    expect(new Set(groups).size).toBe(groups.length);
    expect(groups[0]).toBe('Most used');
    expect(NAV.filter((n) => !FOLDED_AT_FIRST.includes(n.group)).length).toBeLessThanOrEqual(12);
    expect(new Set(NAV.map((n) => n.to)).size).toBe(NAV.length);
  });
});
