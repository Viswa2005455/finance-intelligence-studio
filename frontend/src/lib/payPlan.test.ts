import { describe, expect, it } from 'vitest';
import { payments, plan } from './payPlan';
import type { Bill } from './bills';
import type { DebtItem } from './portfolio';

const bill = (o: Partial<Bill>) => ({ id: 'b', name: 'Rent', amount: 1000, freq: 'monthly', due: '2026-12-20', autopay: false, ...o }) as Bill;
const debt = (o: Partial<DebtItem>) => ({ id: 'd', name: 'Car loan', kind: 'loan', balance: 1, ratePct: 9, emi: 500, dueDay: 5, ...o }) as DebtItem;

describe('90-day payment plan', () => {
  it('repeats monthly bills and EMIs inside the window only', () => {
    const p = payments([bill({})], [debt({})], '2026-12-18', 90);
    expect(p.filter((x) => x.name === 'Rent').map((x) => x.date)).toEqual(['2026-12-20', '2027-01-20', '2027-02-20']);
    expect(p.filter((x) => x.name === 'Car loan').map((x) => x.date)).toEqual(['2027-01-05', '2027-02-05', '2027-03-05']);
  });
  it('treats an overdue bill as due today and a one-off only once', () => {
    const p = payments([bill({ due: '2026-12-01', freq: 'once' })], [], '2026-12-18');
    expect(p).toEqual([{ date: '2026-12-18', name: 'Rent', amount: 1000, source: 'bill' }]);
  });
  it('finds the first day the money runs short, and salary helps', () => {
    const pay = payments([bill({ amount: 1500 })], [], '2026-12-18', 90);
    const short = plan(pay, '2026-12-18', { cash: 2000, salary: 0, salaryDay: null });
    expect(short.firstShort?.date).toBe('2027-01-20');
    const fine = plan(pay, '2026-12-18', { cash: 2000, salary: 1500, salaryDay: 1 });
    expect(fine.firstShort).toBeNull();
  });
  it('handles no data', () => {
    expect(plan([], '2026-12-18', { cash: 0, salary: 0, salaryDay: null })).toMatchObject({ days: [], firstShort: null, total: 0 });
  });
});
