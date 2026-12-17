/** A small shop's books on the device: supplier bills, stock, daily sales, cash drawer, credit book, product profit, discounts, price list, payroll slips, sales trends and a health score. */
const r2 = (n: number) => Math.round(n * 100) / 100;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---------------------------------------------------------------- supplier bills (money you owe)
export interface SupplierBill { id: string; supplier: string; ref: string; date: string; due: string; amount: number; paid: { date: string; amount: number }[] }
export const owing = (b: SupplierBill) => r2(Math.max(0, b.amount - b.paid.reduce((s, p) => s + p.amount, 0)));
export function supplierDue(list: SupplierBill[], todayISO: string) {
  const open = list.filter((b) => owing(b) > 0);
  const late = open.filter((b) => b.due < todayISO);
  const bySupplier = new Map<string, number>(); open.forEach((b) => bySupplier.set(b.supplier, r2((bySupplier.get(b.supplier) ?? 0) + owing(b))));
  return { total: r2(open.reduce((s, b) => s + owing(b), 0)), late: r2(late.reduce((s, b) => s + owing(b), 0)), lateCount: late.length, bySupplier: [...bySupplier.entries()].map(([supplier, total]) => ({ supplier, total })).sort((a, b) => b.total - a.total) };
}

// ---------------------------------------------------------------- stock
export interface Item { id: string; name: string; unit: string; qty: number; reorderAt: number; cost: number; price: number }
export const lowStock = (items: Item[]) => items.filter((i) => i.qty <= i.reorderAt).sort((a, b) => a.qty - b.qty);
export const stockValue = (items: Item[]) => r2(items.reduce((s, i) => s + Math.max(0, i.qty) * i.cost, 0));
/** Takes sold quantities off stock. Returns the new list and the names that could not be fully covered. */
export function sell(items: Item[], sold: { id: string; qty: number }[]) {
  const short: string[] = [];
  const next = items.map((i) => { const s = sold.find((x) => x.id === i.id); if (!s) return i; if (s.qty > i.qty) short.push(i.name); return { ...i, qty: Math.max(0, r2(i.qty - s.qty)) }; });
  return { items: next, short };
}

// ---------------------------------------------------------------- daily sales register and cash drawer
export interface Sale { date: string; cash: number; upi: number; card: number; credit: number; note?: string }
export const dayTotal = (s: Sale) => r2(s.cash + s.upi + s.card + s.credit);
/** What should be in the drawer: opening float + cash sales + cash taken from credit book − cash paid out. */
export const expectedCash = (opening: number, cashSales: number, collected: number, paidOut: number) => r2(opening + cashSales + collected - paidOut);
export function drawerCheck(expected: number, counted: number) { const diff = r2(counted - expected); return { diff, status: Math.abs(diff) < 0.5 ? 'matches' as const : diff < 0 ? 'short' as const : 'over' as const }; }
export function salesByMonth(sales: Sale[]) { const m = new Map<string, number>(); sales.forEach((s) => m.set(s.date.slice(0, 7), r2((m.get(s.date.slice(0, 7)) ?? 0) + dayTotal(s)))); return [...m.entries()].sort().map(([ym, total]) => ({ ym, total })); }
/** This month's sales against the same month last year. */
export function yearOnYear(sales: Sale[], ym: string) {
  const last = `${+ym.slice(0, 4) - 1}${ym.slice(4)}`; const m = new Map(salesByMonth(sales).map((x) => [x.ym, x.total]));
  const now = m.get(ym) ?? 0, prev = m.get(last) ?? 0;
  return { now, prev, pct: prev > 0 ? Math.round(((now - prev) / prev) * 100) : null };
}
export function bestWeekday(sales: Sale[]) {
  const t = new Map<number, { sum: number; days: Set<string> }>();
  for (const s of sales) { const d = new Date(utc(s.date)).getUTCDay(); const e = t.get(d) ?? { sum: 0, days: new Set<string>() }; e.sum += dayTotal(s); e.days.add(s.date); t.set(d, e); }
  const rows = [...t.entries()].map(([d, e]) => ({ day: WEEKDAYS[d], avg: r2(e.sum / e.days.size) })).sort((a, b) => b.avg - a.avg);
  return { best: rows[0] ?? null, rows };
}

// ---------------------------------------------------------------- credit (udhaar) book
export interface Udhaar { id: string; who: string; phone?: string; date: string; amount: number; kind: 'gave' | 'received'; note?: string }
/** Who owes the shop: credit given less payments received, per person. */
export function udhaarBalances(list: Udhaar[]) {
  const m = new Map<string, { who: string; phone?: string; balance: number; last: string }>();
  for (const e of [...list].sort((a, b) => a.date.localeCompare(b.date))) {
    const k = e.who.trim().toLowerCase(); const cur = m.get(k) ?? { who: e.who.trim(), phone: e.phone, balance: 0, last: e.date };
    cur.balance = r2(cur.balance + (e.kind === 'gave' ? e.amount : -e.amount)); cur.last = e.date; if (e.phone) cur.phone = e.phone; m.set(k, cur);
  }
  return [...m.values()].filter((x) => Math.abs(x.balance) >= 0.01).sort((a, b) => b.balance - a.balance);
}
export const udhaarTotal = (list: Udhaar[]) => r2(udhaarBalances(list).filter((x) => x.balance > 0).reduce((s, x) => s + x.balance, 0));
export function udhaarReminder(shop: string, who: string, amount: number, fmt: (n: number) => string) { return `Hello ${who}, a gentle reminder from ${shop || 'our shop'}: ${fmt(amount)} is pending on your account. Please pay when you can. Thank you!`; }

// ---------------------------------------------------------------- products, discounts, price list
export const margin = (price: number, cost: number) => price > 0 ? { profit: r2(price - cost), marginPct: r2(((price - cost) / price) * 100), markupPct: cost > 0 ? r2(((price - cost) / cost) * 100) : null } : { profit: 0, marginPct: 0, markupPct: null };
export function productProfit(items: Item[], soldQty: Record<string, number>) {
  return items.map((i) => { const q = soldQty[i.id] ?? 0; return { id: i.id, name: i.name, qty: q, revenue: r2(q * i.price), profit: r2(q * (i.price - i.cost)), marginPct: margin(i.price, i.cost).marginPct }; }).sort((a, b) => b.profit - a.profit);
}
/** What a discount does to profit, and how many more must sell to earn the same profit. */
export function discountImpact(price: number, cost: number, discountPct: number) {
  const before = price - cost, after = price * (1 - discountPct / 100) - cost;
  return { newPrice: r2(price * (1 - discountPct / 100)), profitBefore: r2(before), profitAfter: r2(after), moreUnitsNeededPct: before > 0 && after > 0 ? Math.round((before / after - 1) * 100) : null, losing: after <= 0 };
}
export function priceListText(shop: string, items: Item[], fmt: (n: number) => string, todayISO: string) {
  return [`${shop || 'Price list'} — ${todayISO}`, '', ...[...items].sort((a, b) => a.name.localeCompare(b.name)).map((i) => `${i.name} (${i.unit}): ${fmt(i.price)}`)].join('\n');
}

// ---------------------------------------------------------------- payroll slip
export interface Pay { name: string; month: string; base: number; days: number; workedDays: number; overtime: number; advance: number; other: number }
export function paySlip(p: Pay) {
  const earned = p.days > 0 ? r2((p.base * Math.min(p.workedDays, p.days)) / p.days) : 0;
  const gross = r2(earned + p.overtime), net = r2(gross - p.advance - p.other);
  return { earned, gross, net, text: [`Salary slip — ${p.name}, ${p.month}`, `Days worked: ${p.workedDays} of ${p.days}`, `Pay for days worked: ${earned}`, p.overtime ? `Overtime: ${p.overtime}` : '', p.advance ? `Less advance: ${p.advance}` : '', p.other ? `Other deductions: ${p.other}` : '', `Net pay: ${net}`].filter(Boolean).join('\n') };
}

// ---------------------------------------------------------------- health score
/** 0–100 from margin, cash cover, dues and stock. Each part is shown so the score is never a mystery. */
export function shopHealth(o: { revenue: number; costOfGoods: number; expenses: number; cashInHand: number; monthlyCosts: number; owedToShop: number; shopOwes: number; lowStockCount: number; itemCount: number }) {
  const parts: { name: string; score: number; max: number; note: string }[] = [];
  const gm = o.revenue > 0 ? (o.revenue - o.costOfGoods - o.expenses) / o.revenue : 0;
  parts.push({ name: 'Profit margin', max: 30, score: Math.round(Math.max(0, Math.min(30, (gm / 0.15) * 30))), note: `${Math.round(gm * 100)}% kept after costs` });
  const months = o.monthlyCosts > 0 ? o.cashInHand / o.monthlyCosts : 0;
  parts.push({ name: 'Cash cover', max: 25, score: Math.round(Math.max(0, Math.min(25, (months / 2) * 25))), note: `${r2(months)} months of costs in hand` });
  const duePct = o.revenue > 0 ? o.owedToShop / o.revenue : 0;
  parts.push({ name: 'Money owed to you', max: 20, score: Math.round(Math.max(0, 20 - (duePct / 0.25) * 20)), note: `${Math.round(duePct * 100)}% of a month's sales is still unpaid` });
  const owePct = o.revenue > 0 ? o.shopOwes / o.revenue : 0;
  parts.push({ name: 'Money you owe', max: 15, score: Math.round(Math.max(0, 15 - (owePct / 0.5) * 15)), note: `${Math.round(owePct * 100)}% of a month's sales is owed to suppliers` });
  const lowPct = o.itemCount > 0 ? o.lowStockCount / o.itemCount : 0;
  parts.push({ name: 'Stock levels', max: 10, score: Math.round(Math.max(0, 10 - lowPct * 20)), note: `${o.lowStockCount} of ${o.itemCount} items are low` });
  const total = parts.reduce((s, p) => s + p.score, 0);
  return { total, label: total >= 75 ? 'Healthy' : total >= 50 ? 'Fair' : 'Needs attention', parts };
}
