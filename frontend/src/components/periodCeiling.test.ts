import { describe, expect, it } from 'vitest';
import { periodCeiling } from './ui';
import { addDays } from '../lib/invoices';

describe('length-of-time inputs', () => {
  it('caps years, months, days and periods', () => {
    for (const l of ['Years', 'Life (years)', 'Years you will use it', 'Months to repay', 'Loan years', 'For how many years', 'Number of payments', 'Periods to forecast', 'Term (years)', 'Compare after (years)', 'RD months', 'Number of instalments']) expect(periodCeiling(l), l).toBe(1200);
    expect(periodCeiling('Days to pay')).toBe(36500);
  });
  it('leaves money alone', () => {
    for (const l of ['Amount each month', 'Monthly salary', 'Tax expected for the year', "Last year's sales that month", 'Fixed costs for the period', 'Money in each month']) expect(periodCeiling(l), l).toBeUndefined();
  });
  it('does not mistake a numbered or calendar year for a length of time', () => {
    for (const l of ['Year 1', 'Year 4', 'Year 1 revenue', 'Year', 'Cash in year 1']) expect(periodCeiling(l), l).toBeUndefined();
  });
  it('never crashes on an absurd number of days', () => { expect(addDays('2026-12-22', 999999999999999)).toBe('2026-12-22'); });
});
