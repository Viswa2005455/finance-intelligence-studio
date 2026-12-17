import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import {
  allowanceLeft, choreEarnings, costsPerMember, endingSoon, eventTotals, familySummary, feesDue, feesForYear, giftBalance, inventoryValue, items, jarBalance, maintenanceDue,
  medStatus, mileage, priceMemory, refillForecast, staffMonth, warrantyEnds, yoursMineOurs,
} from './household';

const T = (o: Partial<Txn>): Txn => ({ id: Math.random().toString(36), date: '2026-03-05', kind: 'out', amount: 100, category: 'Food', note: '', ...o });

describe('kids', () => {
  it('keeps a jar and counts chore money', () => {
    const j = [{ id: '1', memberId: 'k', date: '2026-03-01', amount: 100, why: 'Pocket money' }, { id: '2', memberId: 'k', date: '2026-03-03', amount: 20, why: 'Chore: dishes' }, { id: '3', memberId: 'k', date: '2026-03-04', amount: -30, why: 'Sweets' }, { id: '4', memberId: 'o', date: '2026-03-04', amount: 5, why: 'x' }];
    expect(jarBalance(j, 'k')).toBe(90); expect(choreEarnings(j, 'k', '2026-03')).toBe(20);
  });
});

describe('home', () => {
  it('remembers prices and the cheapest shop', () => {
    const p = [{ id: '1', item: 'Rice 5kg', shop: 'A', price: 400, date: '2026-01-01' }, { id: '2', item: 'rice 5kg', shop: 'B', price: 380, date: '2026-02-01' }, { id: '3', item: 'Rice 5kg', shop: 'A', price: 420, date: '2026-03-01' }];
    const m = priceMemory(p, 'RICE 5KG')!;
    expect(m.last.price).toBe(420); expect(m.cheapest.shop).toBe('B'); expect(m.change).toBe(40); expect(m.shops.length).toBe(2);
    expect(items(p)).toEqual(['rice 5kg', 'Rice 5kg']);
    expect(priceMemory(p, 'Oil')).toBeNull();
  });
  it('forecasts the next gas refill', () => {
    expect(refillForecast(['2026-01-01', '2026-02-15', '2026-03-31'])).toEqual({ avgDays: 45, next: '2026-05-15', bookBy: '2026-05-08' });
    expect(refillForecast(['2026-01-01'])).toBeNull();
  });
  it('works out staff pay after advances and extra leave', () => {
    const s = { id: 's', name: 'Lata', salary: 8000, leavesAllowed: 2 };
    const ev = [{ id: '1', staffId: 's', date: '2026-03-02', kind: 'leave' as const }, { id: '2', staffId: 's', date: '2026-03-03', kind: 'leave' as const }, { id: '3', staffId: 's', date: '2026-03-04', kind: 'leave' as const }, { id: '4', staffId: 's', date: '2026-03-10', kind: 'advance' as const, amount: 2000 }];
    expect(staffMonth(s, ev, '2026-03')).toEqual({ leaves: 3, extraLeaves: 1, owedAdvance: 2000, payDue: 6000, paid: false });
    const after = [...ev, { id: '5', staffId: 's', date: '2026-03-31', kind: 'paid' as const, amount: 6000 }];
    expect(staffMonth(s, after, '2026-03')).toMatchObject({ owedAdvance: 0, payDue: 8000, paid: true });
  });
  it('works out mileage', () => {
    const m = mileage([{ id: '1', date: 'a', odo: 1000, litres: 30, cost: 3000 }, { id: '2', date: 'b', odo: 1450, litres: 30, cost: 3000 }, { id: '3', date: 'c', odo: 1900, litres: 25, cost: 2600 }]);
    expect(m.legs.map((l) => l.kmpl)).toEqual([15, 18]); expect(m.avgKmpl).toBe(16.36); expect(m.avgPerKm).toBe(6.22);
  });
  it('finds warranty end dates', () => {
    const a = { id: 'a', name: 'Fridge', bought: '2025-01-31', price: 30000, warrantyMonths: 13 };
    expect(warrantyEnds(a)).toBe('2026-02-28');
    expect(endingSoon([a], '2026-02-01').length).toBe(1); expect(endingSoon([a], '2026-03-01').length).toBe(0);
    expect(inventoryValue([a, { ...a, price: 500 }])).toBe(30500);
  });
  it('lists maintenance coming due', () => {
    const m = maintenanceDue([{ id: '1', date: '2025-09-10', what: 'Water purifier service', cost: 800, everyMonths: 6 }, { id: '2', date: '2026-01-05', what: 'AC service', cost: 600, everyMonths: 12 }, { id: '3', date: '2026-02-01', what: 'Paint', cost: 9000, everyMonths: null }], '2026-03-20');
    expect(m.map((x) => [x.what, x.next, x.overdue])).toEqual([['Water purifier service', '2026-03-10', true], ['AC service', '2027-01-05', false]]);
  });
});

describe('people and events', () => {
  it('balances gifts per person', () => {
    expect(giftBalance([{ id: '1', date: 'd', person: 'Meena', occasion: 'Wedding', given: true, amount: 2000 }, { id: '2', date: 'd', person: 'meena ', occasion: 'Diwali', given: false, amount: 500 }])).toEqual([{ person: 'Meena', given: 2000, received: 500 }]);
  });
  it('totals an event budget', () => {
    expect(eventTotals([{ id: '1', what: 'Food', planned: 1000, spent: 1200 }, { id: '2', what: 'Lights', planned: 500, spent: 100 }])).toMatchObject({ planned: 1500, spent: 1300, left: 200, over: [{ what: 'Food' }] });
  });
  it('counts medicine stock', () => {
    expect(medStatus({ id: 'm', person: 'Dad', name: 'BP tablet', perDay: 2, stock: 60, counted: '2026-03-01', times: '8am, 8pm' }, '2026-03-11')).toEqual({ left: 40, days: 20, refillBy: '2026-03-28' });
  });
  it('lists fees due and the yearly total', () => {
    const f = [{ id: '1', child: 'Riya', what: 'Term 1', due: '2026-04-10', amount: 20000, paid: false }, { id: '2', child: 'Riya', what: 'Bus', due: '2026-06-01', amount: 5000, paid: false }, { id: '3', child: 'Riya', what: 'Old', due: '2026-03-01', amount: 1, paid: true }];
    expect(feesDue(f, '2026-03-20').map((x) => x.what)).toEqual(['Term 1']); expect(feesForYear(f, '2026')).toBe(25001);
  });
  it('totals costs per member from tags', () => {
    const r = costsPerMember([T({ note: 'Doctor #dad', category: 'Health', amount: 500 }), T({ note: 'Medicines #Dad', category: 'Health', amount: 200 }), T({ note: 'Food #rex', amount: 300, category: 'Pets' })], [{ id: '1', name: 'Dad', role: 'elder' }, { id: '2', name: 'Rex', role: 'pet' }], '2026');
    expect(r.map((x) => x.total)).toEqual([700, 300]);
  });
  it('splits yours, mine and ours', () => {
    expect(yoursMineOurs([T({ note: 'Book #mine' }), T({ note: 'Shoes #yours', amount: 50 }), T({ amount: 300 }), T({ amount: 7, kind: 'in' })], '2026-03')).toEqual({ mine: 100, yours: 50, ours: 300, eachOurs: 150 });
    expect(allowanceLeft(2000, 2500)).toBe(-500);
  });
  it('writes a family summary', () => {
    const s = familySummary([T({ kind: 'in', amount: 1000, category: 'Salary' }), T({ amount: 400 })], '2026-03', (n) => `Rs ${n}`, ['Goal: Holiday 40%']);
    expect(s).toContain('Came in: Rs 1000'); expect(s).toContain('- Food: Rs 400'); expect(s).toContain('Goal: Holiday 40%');
  });
});
