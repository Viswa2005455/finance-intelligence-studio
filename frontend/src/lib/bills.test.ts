import { describe, expect, it } from 'vitest';
import { addMonths, diffDays, dueWithin, monthlyCost, nextDue, toIcs, upcoming, validDate, type Bill } from './bills';

const b = (id: string, name: string, amount: number, freq: Bill['freq'], due: string, autopay = false): Bill => ({ id, name, amount, freq, due, autopay });

describe('dates', () => {
  it('validates real calendar dates only', () => {
    expect(validDate('2026-02-28')).toBe(true);
    expect(validDate('2026-02-30')).toBe(false);
    expect(validDate('2026-2-3')).toBe(false);
  });
  it('differences cross month and year ends', () => {
    expect(diffDays('2026-12-30', '2027-01-02')).toBe(3);
    expect(diffDays('2026-03-10', '2026-03-05')).toBe(-5);
  });
  it('adds months, clamping to a short month and restoring the anchor day', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-02-28', 1, 31)).toBe('2026-03-31');
    expect(addMonths('2026-11-15', 3)).toBe('2027-02-15');
    expect(addMonths('2026-01-15', 12)).toBe('2027-01-15');
  });
  it('next due by frequency; one-off has none', () => {
    expect(nextDue({ due: '2026-03-10', freq: 'monthly' })).toBe('2026-04-10');
    expect(nextDue({ due: '2026-03-10', freq: 'quarterly' })).toBe('2026-06-10');
    expect(nextDue({ due: '2026-03-10', freq: 'yearly' })).toBe('2027-03-10');
    expect(nextDue({ due: '2026-03-10', freq: 'once' })).toBeNull();
    expect(nextDue({ due: '2026-02-28', freq: 'monthly', anchor: 31 })).toBe('2026-03-31');
    expect(nextDue({ due: '2026-02-28', freq: 'monthly' })).toBe('2026-03-28');
  });
});

describe('upcoming and totals', () => {
  const bills = [b('1', 'Rent', 12000, 'monthly', '2026-03-01'), b('2', 'Phone', 500, 'monthly', '2026-03-10'), b('3', 'Insurance', 24000, 'yearly', '2026-03-12'), b('4', 'Course', 3000, 'once', '2026-04-20'), b('5', 'Water', 300, 'quarterly', '2026-03-10')];
  const u = upcoming(bills, '2026-03-10');
  it('sorts by date and labels status', () => {
    expect(u.map((x) => x.name)).toEqual(['Rent', 'Phone', 'Water', 'Insurance', 'Course']);
    expect(u.map((x) => x.status)).toEqual(['overdue', 'today', 'today', 'soon', 'later']);
    expect(u[0].days).toBe(-9);
  });
  it('monthly cost averages other frequencies and ignores one-offs', () => {
    expect(monthlyCost(bills)).toBe(12000 + 500 + 2000 + 100);
  });
  it('due within counts today but not overdue', () => {
    expect(dueWithin(bills, '2026-03-10', 7)).toBe(500 + 300 + 24000);
    expect(dueWithin(bills, '2026-03-10', 0)).toBe(800);
  });
});

describe('calendar export', () => {
  const ics = toIcs([b('a1', 'Rent, flat; main', 12000, 'monthly', '2026-03-01', true), b('a2', 'Once', 10, 'once', '2026-12-31'), b('bad', 'Broken', 1, 'monthly', '2026-02-31')], new Date('2026-03-01T10:20:30Z'), (n) => `Rs ${n}`);
  it('is a well formed calendar with CRLF endings', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.split('\r\n').every((l) => !l.includes('\n'))).toBe(true);
    expect((ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(2);
    expect((ics.match(/END:VEVENT/g) ?? []).length).toBe(2);
    expect(ics).toContain('DTSTAMP:20260301T102030Z');
  });
  it('escapes text, repeats monthly bills and adds a day-before alarm', () => {
    expect(ics).toContain('SUMMARY:Rent\\, flat\\; main due\\, Rs 12000 (autopay)');
    expect(ics).toContain('RRULE:FREQ=MONTHLY');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260301');
    expect(ics).toContain('DTEND;VALUE=DATE:20260302');
    expect(ics).toContain('TRIGGER:-P1D');
  });
  it('one-off bills do not repeat, and invalid dates are skipped', () => {
    const once = ics.split('BEGIN:VEVENT').find((e) => e.includes('UID:a2@'))!;
    expect(once).not.toContain('RRULE');
    expect(ics).not.toContain('Broken');
    expect(toIcs([b('y', 'Y', 1, 'yearly', '2026-12-31')]).includes('DTEND;VALUE=DATE:20270101')).toBe(true);
  });
  it('folds long lines to 75 bytes', () => {
    const long = toIcs([b('l', 'A'.repeat(200), 1, 'monthly', '2026-03-01')]);
    long.split('\r\n').forEach((l) => expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75));
  });
});
