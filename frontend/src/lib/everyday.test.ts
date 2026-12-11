import { describe, expect, it } from 'vitest';
import { friendLoanPlan, rentByRoom, splitBill, tipSplit, unitPrices } from './everyday';

describe('splitBill', () => {
  it('settles with the fewest payments and everyone ends even', () => {
    const r = splitBill([{ name: 'A', paid: 900, weight: 1 }, { name: 'B', paid: 0, weight: 1 }, { name: 'C', paid: 300, weight: 1 }]);
    expect(r.total).toBe(1200);
    expect(r.transfers).toEqual([{ from: 'B', to: 'A', amount: 400 }, { from: 'C', to: 'A', amount: 100 }]);
  });
  it('weights change shares', () => {
    const r = splitBill([{ name: 'A', paid: 100, weight: 1 }, { name: 'B', paid: 0, weight: 3 }]);
    expect(r.rows[1].share).toBeCloseTo(75);
    expect(r.transfers[0]).toMatchObject({ from: 'B', to: 'A', amount: 75 });
  });
});

describe('unitPrices', () => {
  it('finds the cheapest per unit and how much more the others cost', () => {
    const r = unitPrices([{ name: 'Small', price: 50, amount: 100 }, { name: 'Big', price: 90, amount: 250 }]);
    expect(r[0]).toMatchObject({ name: 'Big', best: true });
    expect(r[1].moreThanBestPct).toBeCloseTo((0.5 / 0.36 - 1) * 100);
  });
});

describe('rent, tip and friend loan', () => {
  it('rent shares add up and bigger rooms pay more', () => {
    const r = rentByRoom(30000, [{ name: 'Big', size: 200, extra: 20 }, { name: 'Small', size: 100, extra: 0 }]);
    expect(r[0].share + r[1].share).toBeCloseTo(30000);
    expect(r[0].share).toBeGreaterThan(r[1].share * 2);
  });
  it('tip and service charge are on the bill', () => {
    const t = tipSplit(2000, 10, 5, 4);
    expect(t.total).toBe(2300);
    expect(t.each).toBe(575);
  });
  it('friend loan plan repays the amount exactly', () => {
    const p = friendLoanPlan(12000, 0, 12);
    expect(p.payment).toBe(1000);
    expect(p.rows.at(-1)!.balance).toBeCloseTo(0);
    expect(friendLoanPlan(10000, 12, 12).totalInterest).toBeGreaterThan(0);
  });
});
