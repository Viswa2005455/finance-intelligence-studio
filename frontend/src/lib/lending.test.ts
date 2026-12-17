import { describe, expect, it } from 'vitest';
import { debtToIncome, goldLoan, interestPaidSoFar, lowerRateScript, missedTotal, outstanding, overdue, payoffMilestones, reminderText, totalOutstanding } from './lending';

const l = { id: '1', person: 'Ravi', amount: 5000, date: '2026-01-01', due: '2026-03-01', repaid: 2000, note: '' };
describe('lending', () => {
  it('tracks what is left and what is overdue', () => {
    expect(outstanding(l)).toBe(3000); expect(totalOutstanding([l, { ...l, id: '2', repaid: 5000 }])).toBe(3000);
    expect(overdue(l, '2026-04-01')).toBe(true); expect(overdue(l, '2026-02-01')).toBe(false);
  });
  it('writes soft and firm reminders', () => {
    expect(reminderText(l, (v) => `₹${v}`)).toContain('gentle reminder'); expect(reminderText(l, (v) => `₹${v}`, 'firm')).toContain('still pending');
  });
  it('works out a gold loan', () => { const g = goldLoan({ grams: 50, pricePerGram: 7000, loan: 200000, ratePct: 12, months: 6 }); expect(g.value).toBe(350000); expect(g.interest).toBe(12000); expect(g.ltvPct).toBe(57.1); });
  it('adds up missed-payment costs', () => expect(missedTotal([{ id: 'a', date: '', what: '', cost: 500 }, { id: 'b', date: '', what: '', cost: 250.5 }])).toBe(750.5));
  it('bands debt to income', () => { expect(debtToIncome(100000, 15000).band).toBe('comfortable'); expect(debtToIncome(100000, 60000).band).toBe('risky'); expect(debtToIncome(0, 5).pct).toBe(0); });
  it('splits interest paid so far', () => { const r = interestPaidSoFar(1000000, 10, 5, 12); expect(r.emi).toBe(21247); expect(r.interestPaid).toBeGreaterThan(90000); expect(r.balance).toBeLessThan(1000000); });
  it('flags payoff milestones', () => expect(payoffMilestones(1000, 400)).toEqual([25, 50]));
  it('writes a script', () => expect(lowerRateScript('', 11, 1)).toContain('1 year '));
});
