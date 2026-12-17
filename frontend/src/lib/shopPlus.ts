import { dayTotal, type Item, type Sale } from './shop';

const r2 = (n: number) => Math.round(n * 100) / 100;
const ms = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 86400000);

export interface Expiry { id: string; item: string; date: string; qty: number }
export function expiring(list: Expiry[], todayISO: string, within = 30) {
  return list.map((e) => ({ ...e, days: daysBetween(todayISO, e.date) })).filter((e) => e.days <= within).sort((a, b) => a.days - b.days);
}

export interface SoldLog { id: string; item: string; date: string }
/** Items with stock that have not been recorded as sold for `days` days. */
export function deadStock(items: Item[], log: SoldLog[], todayISO: string, days = 90) {
  const last = new Map<string, string>();
  log.forEach((l) => { const k = l.item.trim().toLowerCase(); if ((last.get(k) ?? '') < l.date) last.set(k, l.date); });
  return items.filter((i) => i.qty > 0).map((i) => { const d = last.get(i.name.trim().toLowerCase()); return { item: i, lastSold: d ?? null, idleDays: d ? daysBetween(d, todayISO) : null, tiedUp: r2(i.qty * i.cost) }; })
    .filter((x) => x.idleDays === null || x.idleDays >= days).sort((a, b) => b.tiedUp - a.tiedUp);
}

export interface Delivery { id: string; customer: string; address: string; amount: number; status: 'out' | 'delivered' | 'collected' }
export const cashToCollect = (list: Delivery[]) => r2(list.filter((d) => d.status !== 'collected').reduce((s, d) => s + d.amount, 0));
export const nextStatus = (s: Delivery['status']): Delivery['status'] => (s === 'out' ? 'delivered' : 'collected');

export interface Advance { id: string; who: string; date: string; amount: number; recovered: number }
export function advanceBalances(list: Advance[]) {
  const m = new Map<string, number>();
  list.forEach((a) => m.set(a.who, r2((m.get(a.who) ?? 0) + a.amount - a.recovered)));
  return [...m.entries()].map(([who, left]) => ({ who, left })).filter((x) => x.left > 0);
}
export const monthlyRecovery = (left: number, months: number) => (months > 0 ? Math.ceil(left / months) : left);

export interface ShopExpense { id: string; date: string; what: string; amount: number }
export interface Drawing { id: string; date: string; amount: number }
/** Simple monthly profit: sales minus cost of goods and expenses. Owner drawings are kept apart. */
export function monthPnl(sales: Sale[], expenses: ShopExpense[], drawings: Drawing[], ym: string, costOfGoods: number) {
  const revenue = r2(sales.filter((s) => s.date.startsWith(ym)).reduce((t, s) => t + dayTotal(s), 0));
  const spent = r2(expenses.filter((e) => e.date.startsWith(ym)).reduce((t, e) => t + e.amount, 0));
  const drawn = r2(drawings.filter((d) => d.date.startsWith(ym)).reduce((t, d) => t + d.amount, 0));
  const profit = r2(revenue - costOfGoods - spent);
  return { revenue, costOfGoods, expenses: spent, profit, drawn, leftInBusiness: r2(profit - drawn), overdrawn: drawn > profit };
}

/** Stock money to set aside for a festival month: last year's sales times expected growth, times the cost share of sales. */
export function festivalPlan(lastYearSales: number, growthPct: number, costSharePct: number) {
  const expected = r2(lastYearSales * (1 + growthPct / 100));
  return { expected, stockBudget: r2(expected * costSharePct / 100) };
}

/** Plain text for a price tag sheet: one line per tag. */
export function tagSheet(items: Item[], fmt: (v: number) => string): string {
  return items.map((i) => `${i.name}  ${fmt(i.price)} / ${i.unit}`).join('\n');
}
export function tagSheetHtml(shop: string, items: Item[], fmt: (v: number) => string): string {
  const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));
  const tags = items.map((i) => `<div style="border:1px dashed #666;padding:8px;width:150px;display:inline-block;margin:4px;text-align:center"><div style="font-size:12px">${esc(shop)}</div><div style="font-weight:700">${esc(i.name)}</div><div style="font-size:18px">${esc(fmt(i.price))}</div><div style="font-size:11px">per ${esc(i.unit)}</div></div>`).join('');
  return `<!doctype html><meta charset="utf-8"><title>Price tags</title><body style="font-family:sans-serif">${tags}</body>`;
}
