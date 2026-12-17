import { describe, expect, it } from 'vitest';
import { advanceBalances, cashToCollect, deadStock, expiring, festivalPlan, monthPnl, monthlyRecovery, nextStatus, tagSheet, tagSheetHtml } from './shopPlus';

const item = (name: string, qty: number) => ({ id: name, name, unit: 'kg', qty, reorderAt: 1, cost: 10, price: 15 });
describe('shopPlus', () => {
  it('lists expiring stock soonest first', () => expect(expiring([{ id: 'a', item: 'Milk', date: '2026-12-20', qty: 2 }, { id: 'b', item: 'Rice', date: '2027-06-01', qty: 5 }, { id: 'c', item: 'Curd', date: '2026-12-16', qty: 1 }], '2026-12-14').map((e) => e.item)).toEqual(['Curd', 'Milk']));
  it('finds dead stock including never-sold', () => {
    const r = deadStock([item('Tea', 10), item('Soap', 5), item('Salt', 0)], [{ id: '1', item: 'tea', date: '2026-12-01' }, { id: '2', item: 'Soap', date: '2026-08-01' }], '2026-12-14');
    expect(r.map((x) => x.item.name)).toEqual(['Soap']);
    expect(deadStock([item('Oil', 3)], [], '2026-12-14')[0].idleDays).toBeNull();
  });
  it('tracks cash to collect', () => { const l = [{ id: '1', customer: 'A', address: '', amount: 500, status: 'out' as const }, { id: '2', customer: 'B', address: '', amount: 300, status: 'collected' as const }]; expect(cashToCollect(l)).toBe(500); expect(nextStatus('out')).toBe('delivered'); expect(nextStatus('delivered')).toBe('collected'); });
  it('tracks staff advances', () => { expect(advanceBalances([{ id: '1', who: 'Raju', date: '', amount: 3000, recovered: 1000 }, { id: '2', who: 'Sita', date: '', amount: 500, recovered: 500 }])).toEqual([{ who: 'Raju', left: 2000 }]); expect(monthlyRecovery(2000, 3)).toBe(667); });
  it('keeps drawings apart from profit', () => {
    const p = monthPnl([{ date: '2026-12-01', cash: 10000, upi: 0, card: 0, credit: 0 }], [{ id: '1', date: '2026-12-02', what: 'rent', amount: 2000 }], [{ id: '1', date: '2026-12-05', amount: 9000 }], '2026-12', 5000);
    expect(p.profit).toBe(3000); expect(p.leftInBusiness).toBe(-6000); expect(p.overdrawn).toBe(true);
  });
  it('plans festival stock', () => expect(festivalPlan(100000, 10, 70)).toEqual({ expected: 110000, stockBudget: 77000 }));
  it('makes price tags', () => { expect(tagSheet([item('Tea', 1)], (v) => `₹${v}`)).toBe('Tea  ₹15 / kg'); expect(tagSheetHtml('A&B', [item('Tea', 1)], (v) => `${v}`)).toContain('A&amp;B'); });
});
