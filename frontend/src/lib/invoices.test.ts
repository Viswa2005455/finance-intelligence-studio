import { describe, expect, it } from 'vitest';
import { customerHabits, expectedByWeek, groupedReminder, lateFee, nextRepeat, printHtml, writeOffRest, writtenOffTotal } from './invoices';
import { addDays, addPayment, ageing, averageDaysToPay, balance, byCustomer, daysOverdue, reminderText, stateOf, toCsv, totalOutstanding, totalOverdue, validDate, type Invoice } from './invoices';

const inv = (o: Partial<Invoice> = {}): Invoice => ({ id: 'a', customer: 'Asha Traders', ref: 'INV-1', issued: '2026-01-01', due: '2026-01-31', amount: 1000, payments: [], ...o });
const fmt = (n: number) => `Rs ${n}`;

describe('balances and state', () => {
  it('subtracts part payments and never goes below zero', () => {
    expect(balance(inv({ payments: [{ date: '2026-01-10', amount: 400 }] }))).toBe(600);
    expect(balance(inv({ payments: [{ date: '2026-01-10', amount: 1500 }] }))).toBe(0);
  });
  it('classifies open, due soon, overdue and settled', () => {
    expect(stateOf(inv(), '2026-01-10')).toBe('open');
    expect(stateOf(inv(), '2026-01-25')).toBe('due-soon');
    expect(stateOf(inv(), '2026-02-01')).toBe('overdue');
    expect(stateOf(inv({ payments: [{ date: '2026-01-05', amount: 1000 }] }), '2026-03-01')).toBe('settled');
  });
  it('counts overdue days from the due date and treats the due day itself as not late', () => {
    expect(daysOverdue(inv(), '2026-01-31')).toBe(0);
    expect(daysOverdue(inv(), '2026-02-10')).toBe(10);
    expect(daysOverdue(inv({ payments: [{ date: '2026-02-01', amount: 1000 }] }), '2026-03-01')).toBe(0);
  });
  it('rejects bad payments and impossible dates', () => {
    const i = inv();
    expect(addPayment(i, '2026-01-10', 0)).toBe(i);
    expect(addPayment(i, '2026-02-30', 100)).toBe(i);
    expect(addPayment(i, '2026-01-10', 99.999).payments[0].amount).toBe(100);
    expect(validDate('2026-02-29')).toBe(false);
    expect(validDate('2028-02-29')).toBe(true);
  });
  it('adds days across month ends', () => { expect(addDays('2026-01-31', 30)).toBe('2026-03-02'); });
});

describe('ageing and totals', () => {
  const list = [
    inv({ id: '1', due: '2026-03-10', amount: 100 }),                                   // not yet due on 2026-03-01
    inv({ id: '2', due: '2026-02-20', amount: 200 }),                                   // 9 days
    inv({ id: '3', due: '2026-01-20', amount: 300, payments: [{ date: '2026-02-01', amount: 100 }] }), // 40 days, owes 200
    inv({ id: '4', due: '2025-12-01', amount: 400 }),                                   // 90 days exactly
    inv({ id: '5', due: '2025-10-01', amount: 500 }),                                   // 151 days
    inv({ id: '6', due: '2025-10-01', amount: 999, payments: [{ date: '2025-11-01', amount: 999 }] }), // settled, ignored
  ];
  it('puts each unpaid balance in the right bucket and skips settled invoices', () => {
    const a = ageing(list, '2026-03-01');
    expect(a.map((b) => b.total)).toEqual([100, 200, 200, 400, 500]);
    expect(a.map((b) => b.count)).toEqual([1, 1, 1, 1, 1]);
  });
  it('totals outstanding and overdue separately', () => {
    expect(totalOutstanding(list)).toBe(1400);
    expect(totalOverdue(list, '2026-03-01')).toBe(1300);
  });
  it('ranks customers by what they owe and uses the oldest overdue days', () => {
    const r = byCustomer([
      inv({ id: '1', customer: 'Ravi', due: '2026-02-01', amount: 100 }),
      inv({ id: '2', customer: 'ravi ', due: '2026-01-01', amount: 150 }),
      inv({ id: '3', customer: 'Meena', due: '2026-02-20', amount: 500 }),
    ], '2026-03-01');
    expect(r.map((x) => x.customer)).toEqual(['Meena', 'Ravi']);
    expect(r[1]).toMatchObject({ owed: 250, oldest: 59, count: 2 });
  });
});

describe('days to pay', () => {
  it('averages issue-to-last-payment over settled invoices only', () => {
    const list = [
      inv({ issued: '2026-01-01', payments: [{ date: '2026-01-11', amount: 1000 }] }),
      inv({ issued: '2026-01-01', payments: [{ date: '2026-01-05', amount: 500 }, { date: '2026-01-31', amount: 500 }] }),
      inv({ issued: '2026-01-01', payments: [{ date: '2026-01-02', amount: 10 }] }),
    ];
    expect(averageDaysToPay(list)).toBe(20);
  });
  it('is null when nothing is settled', () => { expect(averageDaysToPay([inv()])).toBeNull(); });
});

describe('reminder text', () => {
  it('is gentle before the due date, names part payments and firms up when asked', () => {
    expect(reminderText(inv(), '2026-01-20', fmt)).toContain('is due on 2026-01-31');
    const late = inv({ payments: [{ date: '2026-01-10', amount: 400 }] });
    const f = reminderText(late, '2026-02-10', fmt, 'friendly');
    expect(f).toContain('Rs 600'); expect(f).toContain('already received'); expect(f).toContain('10 days overdue'); expect(f).toContain('gentle');
    const h = reminderText(late, '2026-02-10', fmt, 'firm');
    expect(h).toContain('within 7 days'); expect(h).not.toContain('gentle');
    expect(reminderText(inv({ payments: [{ date: '2026-01-10', amount: 1000 }] }), '2026-02-10', fmt)).toContain('fully paid');
  });
  it('uses singular for one day', () => { expect(reminderText(inv(), '2026-02-01', fmt)).toContain('1 day overdue'); });
});

describe('csv', () => {
  it('quotes awkward fields and reports balance and status', () => {
    const c = toCsv([inv({ customer: 'Shah, Mehta & "Co"', payments: [{ date: '2026-01-05', amount: 250 }] })], '2026-02-10').split('\r\n');
    expect(c[0]).toBe('customer,reference,issued,due,amount,paid,balance,status');
    expect(c[1]).toBe('"Shah, Mehta & ""Co""",INV-1,2026-01-01,2026-01-31,1000,250,750,overdue');
  });
});


describe('invoice upgrades', () => {
  it('works out simple-interest late fees and nothing for bad inputs', () => {
    expect(lateFee(10000, 18, 30)).toBe(147.95);
    expect(lateFee(10000, 0, 30)).toBe(0);
    expect(lateFee(0, 18, 30)).toBe(0);
    expect(lateFee(10000, 18, -1)).toBe(0);
  });
  it('writes off the rest so the invoice counts as settled', () => {
    const w = writeOffRest(inv({ payments: [{ date: '2026-01-10', amount: 400 }] }));
    expect(balance(w)).toBe(0); expect(stateOf(w, '2026-06-01')).toBe('settled'); expect(writtenOffTotal([w])).toBe(600);
  });
  it('makes next month’s copy of a repeating invoice with the number bumped', () => {
    const n = nextRepeat(inv({ ref: 'INV-009', issued: '2026-01-31', due: '2026-02-28', repeat: 'monthly', payments: [{ date: 'x', amount: 1 }] }), 'n');
    expect(n).toEqual({ id: 'n', customer: 'Asha Traders', ref: 'INV-010', issued: '2026-02-28', due: '2026-03-28', amount: 1000, payments: [], repeat: 'monthly' });
    expect(nextRepeat(inv({ ref: 'Retainer' }), 'm').ref).toBe('Retainer');
    expect(nextRepeat(inv({ ref: 'A1-B9' }), 'm').ref).toBe('A1-B10');
  });
  it('learns how late each customer pays from settled invoices only', () => {
    const h = customerHabits([
      inv({ customer: 'Ravi', due: '2026-01-31', payments: [{ date: '2026-02-10', amount: 1000 }] }),
      inv({ customer: 'Ravi', due: '2026-02-28', payments: [{ date: '2026-03-02', amount: 1000 }] }),
      inv({ customer: 'Meena', due: '2026-01-31', payments: [{ date: '2026-01-29', amount: 1000 }] }),
      inv({ customer: 'Open', payments: [{ date: '2026-03-01', amount: 10 }] }),
    ]);
    expect(h).toEqual([{ customer: 'Ravi', invoices: 2, avgLate: 6 }, { customer: 'Meena', invoices: 1, avgLate: -2 }]);
  });
  it('spreads money still to come over weeks, overdue in the first', () => {
    const w = expectedByWeek([inv({ due: '2026-01-01', amount: 100 }), inv({ due: '2026-03-09', amount: 200 }), inv({ due: '2026-03-20', amount: 300 }), inv({ due: '2027-01-01', amount: 999 })], '2026-03-01', 4);
    expect(w.map((x) => x.total)).toEqual([100, 200, 300, 0]);
    expect(w[1].start).toBe('2026-03-08');
  });
  it('writes one reminder listing every open invoice for a customer', () => {
    const t = groupedReminder([inv({ ref: 'A1', due: '2026-01-31' }), inv({ ref: 'A2', due: '2026-03-31', amount: 500 }), inv({ customer: 'Other' })], 'asha traders', '2026-02-10', fmt);
    expect(t).toContain('- A1 dated 2026-01-01: Rs 1000, 10 days overdue');
    expect(t).toContain('- A2 dated 2026-01-01: Rs 500, due 2026-03-31');
    expect(t).toContain('Total: Rs 1500.');
    expect(groupedReminder([], 'X', '2026-01-01', fmt)).toContain('everything is paid');
  });
  it('prints a page with escaped text', () => {
    const h = printHtml(inv({ customer: '<Asha & Co>' }), 'My Shop\nPhone 1', fmt);
    expect(h).toContain('&lt;Asha &amp; Co&gt;'); expect(h).toContain('My Shop'); expect(h).toContain('Balance due'); expect(h).not.toContain('<Asha');
  });
});
