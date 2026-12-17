import { describe, expect, it } from 'vitest';
import { bestWeekday, discountImpact, drawerCheck, expectedCash, lowStock, margin, owing, paySlip, priceListText, productProfit, sell, shopHealth, stockValue, supplierDue, udhaarBalances, udhaarReminder, udhaarTotal, yearOnYear, salesByMonth, type Item, type Sale } from './shop';

const item = (o: Partial<Item> = {}): Item => ({ id: 'a', name: 'Rice', unit: 'kg', qty: 10, reorderAt: 5, cost: 40, price: 50, ...o });
const sale = (date: string, cash: number, o: Partial<Sale> = {}): Sale => ({ date, cash, upi: 0, card: 0, credit: 0, ...o });

describe('supplier bills', () => {
  it('totals what you owe and what is late', () => {
    const l = [{ id: '1', supplier: 'A', ref: '', date: '2026-03-01', due: '2026-03-10', amount: 1000, paid: [{ date: '2026-03-05', amount: 400 }] }, { id: '2', supplier: 'B', ref: '', date: '2026-03-01', due: '2026-04-01', amount: 500, paid: [] }, { id: '3', supplier: 'A', ref: '', date: '2026-03-01', due: '2026-03-02', amount: 100, paid: [{ date: '2026-03-02', amount: 100 }] }];
    expect(owing(l[0])).toBe(600);
    expect(supplierDue(l, '2026-03-20')).toEqual({ total: 1100, late: 600, lateCount: 1, bySupplier: [{ supplier: 'A', total: 600 }, { supplier: 'B', total: 500 }] });
  });
});

describe('stock', () => {
  it('finds low items, values stock and sells', () => {
    const l = [item(), item({ id: 'b', name: 'Oil', qty: 2, cost: 100 })];
    expect(lowStock(l).map((i) => i.name)).toEqual(['Oil']);
    expect(stockValue(l)).toBe(600);
    const r = sell(l, [{ id: 'a', qty: 4 }, { id: 'b', qty: 3 }]);
    expect(r.items.map((i) => i.qty)).toEqual([6, 0]); expect(r.short).toEqual(['Oil']);
  });
});

describe('sales register and drawer', () => {
  it('checks the cash drawer', () => {
    expect(expectedCash(500, 3000, 200, 700)).toBe(3000);
    expect(drawerCheck(3000, 2950)).toEqual({ diff: -50, status: 'short' }); expect(drawerCheck(3000, 3000).status).toBe('matches'); expect(drawerCheck(3000, 3010).status).toBe('over');
  });
  it('compares months and weekdays', () => {
    const s = [sale('2025-03-05', 1000), sale('2026-03-05', 1500, { upi: 500 }), sale('2026-03-09', 400)]; // 5 Mar 2026 Thursday, 9 Mar Monday
    expect(salesByMonth(s)).toEqual([{ ym: '2025-03', total: 1000 }, { ym: '2026-03', total: 2400 }]);
    expect(yearOnYear(s, '2026-03')).toEqual({ now: 2400, prev: 1000, pct: 140 });
    expect(bestWeekday(s).best).toEqual({ day: 'Thursday', avg: 2000 });
  });
});

describe('credit book', () => {
  it('nets credit and payments per person', () => {
    const l = [{ id: '1', who: 'Ravi', date: '2026-03-01', amount: 300, kind: 'gave' as const }, { id: '2', who: 'ravi', date: '2026-03-05', amount: 100, kind: 'received' as const }, { id: '3', who: 'Sita', date: '2026-03-02', amount: 50, kind: 'gave' as const }, { id: '4', who: 'Sita', date: '2026-03-03', amount: 50, kind: 'received' as const }];
    expect(udhaarBalances(l).map((x) => [x.who, x.balance])).toEqual([['Ravi', 200]]);
    expect(udhaarTotal(l)).toBe(200);
    expect(udhaarReminder('Raj Stores', 'Ravi', 200, (n) => `₹${n}`)).toContain('₹200 is pending');
  });
});

describe('products and pricing', () => {
  it('works out margin, profit and discounts', () => {
    expect(margin(50, 40)).toEqual({ profit: 10, marginPct: 20, markupPct: 25 });
    const l = [item(), item({ id: 'b', name: 'Oil', cost: 100, price: 120 })];
    expect(productProfit(l, { a: 10, b: 20 }).map((p) => [p.name, p.profit])).toEqual([['Oil', 400], ['Rice', 100]]);
    expect(discountImpact(50, 40, 10)).toMatchObject({ newPrice: 45, profitAfter: 5, moreUnitsNeededPct: 100, losing: false });
    expect(discountImpact(50, 40, 20).losing).toBe(true);
    expect(priceListText('Raj', [item(), item({ name: 'Atta', price: 30 })], (n) => `₹${n}`, '2026-03-20')).toBe('Raj — 2026-03-20\n\nAtta (kg): ₹30\nRice (kg): ₹50');
  });
});

describe('payroll and health', () => {
  it('prepares a slip', () => {
    const s = paySlip({ name: 'Lata', month: '2026-03', base: 9000, days: 30, workedDays: 27, overtime: 300, advance: 1000, other: 0 });
    expect(s).toMatchObject({ earned: 8100, gross: 8400, net: 7400 }); expect(s.text).toContain('Net pay: 7400');
  });
  it('scores shop health with reasons', () => {
    const good = shopHealth({ revenue: 100000, costOfGoods: 70000, expenses: 10000, cashInHand: 80000, monthlyCosts: 70000, owedToShop: 5000, shopOwes: 10000, lowStockCount: 1, itemCount: 20 });
    expect(good.total).toBeGreaterThanOrEqual(75); expect(good.label).toBe('Healthy'); expect(good.parts).toHaveLength(5);
    const bad = shopHealth({ revenue: 100000, costOfGoods: 95000, expenses: 10000, cashInHand: 0, monthlyCosts: 50000, owedToShop: 40000, shopOwes: 80000, lowStockCount: 10, itemCount: 10 });
    expect(bad.total).toBe(0); expect(bad.label).toBe('Needs attention');
  });
});
