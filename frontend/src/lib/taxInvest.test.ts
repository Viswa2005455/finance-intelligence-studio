import { describe, expect, it } from 'vitest';
import { ageAllocation, daysLeft, feeImpact, interestIncome, journalDue, nextOccurrence, noticeState, riskReading } from './taxInvest';

const n = { id: '1', from: 'IT dept', about: 'x', received: '2026-12-01', replyBy: '2026-12-20', replied: false, note: '' };
describe('taxInvest', () => {
  it('counts days and notice states', () => {
    expect(daysLeft('2026-12-14', '2026-12-20')).toBe(6);
    expect(noticeState(n, '2026-12-14')).toBe('soon'); expect(noticeState(n, '2026-12-25')).toBe('overdue'); expect(noticeState(n, '2026-12-01')).toBe('open'); expect(noticeState({ ...n, replied: true }, '2027-01-01')).toBe('replied');
  });
  it('finds the next monthly date', () => { expect(nextOccurrence(15, '2026-12-10')).toBe('2026-12-15'); expect(nextOccurrence(7, '2026-12-10')).toBe('2027-01-07'); });
  it('sums interest entries only', () => {
    const t = [{ id: 'a', date: '2026-06-01', kind: 'in' as const, amount: 500, category: 'Other', note: 'FD interest' }, { id: 'b', date: '2026-06-02', kind: 'in' as const, amount: 9000, category: 'Salary', note: 'pay' }, { id: 'c', date: '2026-06-03', kind: 'out' as const, amount: 5, category: 'Bills', note: 'interest charge' }];
    expect(interestIncome(t, '2026-04-01', '2027-03-31').total).toBe(500);
  });
  it('splits by age', () => { expect(ageAllocation(30)).toEqual({ equity: 70, safe: 30 }); expect(ageAllocation(120).equity).toBe(0); });
  it('reads risk answers without recommending', () => { expect(riskReading([0, 0, 0, 0]).level).toBe('low'); expect(riskReading([2, 2, 2, 2]).level).toBe('high'); expect(riskReading([1, 1, 1, 1]).text).toContain('does not recommend'); });
  it('shows fee impact', () => { const f = feeImpact(100000, 20, 10, 1.5); expect(f.lost).toBeGreaterThan(50000); expect(feeImpact(1, 1, 10, 0).lost).toBe(0); });
  it('lists journal entries ready to revisit', () => expect(journalDue([{ id: 'a', date: '2026-01-01', what: '', why: '', wouldRegret: '' }, { id: 'b', date: '2026-12-01', what: '', why: '', wouldRegret: '' }], '2026-12-14').map((e) => e.id)).toEqual(['a']));
});
