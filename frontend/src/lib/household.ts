/** Household records kept on this device: family members, pocket money, prices, staff, fuel, warranties, gifts, medicines and more. */
import { monthOf, monthSummary, tagsOf, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;
const MS = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(utc(d) + n * MS);
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / MS);
const norm = (s: string) => s.trim().toLowerCase();

export interface Member { id: string; name: string; role: 'adult' | 'child' | 'elder' | 'pet' }
export const tagFor = (name: string) => norm(name).replace(/[^\p{L}\p{N}_-]+/gu, '');

/** A child's savings jar: deposits (pocket money, chores) and spends. */
export interface JarEntry { id: string; memberId: string; date: string; amount: number; why: string }
export const jarBalance = (list: JarEntry[], memberId: string) => r2(list.filter((j) => j.memberId === memberId).reduce((a, j) => a + j.amount, 0));
export function choreEarnings(list: JarEntry[], memberId: string, ym: string) {
  return r2(list.filter((j) => j.memberId === memberId && j.amount > 0 && j.date.slice(0, 7) === ym && /^chore:/i.test(j.why)).reduce((a, j) => a + j.amount, 0));
}

/** Prices seen for an item at different shops. */
export interface PriceNote { id: string; item: string; shop: string; price: number; date: string }
export function priceMemory(list: PriceNote[], item: string) {
  const mine = list.filter((p) => norm(p.item) === norm(item)).sort((a, b) => a.date.localeCompare(b.date));
  if (!mine.length) return null;
  const latestByShop = new Map<string, PriceNote>();
  for (const p of mine) latestByShop.set(norm(p.shop), p);
  const shops = [...latestByShop.values()].sort((a, b) => a.price - b.price);
  const last = mine[mine.length - 1], prev = mine.length > 1 ? mine[mine.length - 2] : null;
  return { last, cheapest: shops[0], shops, change: prev ? r2(last.price - prev.price) : null };
}
export const items = (list: PriceNote[]) => [...new Set(list.map((p) => p.item.trim()))].sort((a, b) => a.localeCompare(b));

/** Gas cylinder or other refills: average gap and the next expected date. */
export function refillForecast(dates: string[]) {
  const d = [...dates].sort();
  if (d.length < 2) return null;
  const gaps = d.slice(1).map((x, k) => daysBetween(d[k], x));
  const avg = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length);
  return { avgDays: avg, next: addDays(d[d.length - 1], avg), bookBy: addDays(d[d.length - 1], Math.max(0, avg - 7)) };
}

/** Household staff: salary, leaves and advances. Advances are taken off the next pay. */
export interface Staff { id: string; name: string; salary: number; leavesAllowed: number }
export interface StaffEvent { id: string; staffId: string; date: string; kind: 'leave' | 'advance' | 'paid'; amount?: number }
export function staffMonth(s: Staff, events: StaffEvent[], ym: string) {
  const mine = events.filter((e) => e.staffId === s.id);
  const leaves = mine.filter((e) => e.kind === 'leave' && e.date.slice(0, 7) === ym).length;
  const advances = r2(mine.filter((e) => e.kind === 'advance').reduce((a, e) => a + (e.amount ?? 0), 0));
  const recovered = r2(mine.filter((e) => e.kind === 'paid').reduce((a, e) => a + Math.max(0, s.salary - (e.amount ?? s.salary)), 0));
  const owedAdvance = r2(Math.max(0, advances - recovered));
  const paid = mine.some((e) => e.kind === 'paid' && e.date.slice(0, 7) === ym);
  return { leaves, extraLeaves: Math.max(0, leaves - s.leavesAllowed), owedAdvance, payDue: r2(Math.max(0, s.salary - owedAdvance)), paid };
}

/** Fuel fills with odometer readings: distance per litre between fills and cost per km. */
export interface Fill { id: string; date: string; odo: number; litres: number; cost: number }
export function mileage(fills: Fill[]) {
  const f = [...fills].sort((a, b) => a.odo - b.odo);
  const legs = f.slice(1).map((x, k) => ({ date: x.date, km: x.odo - f[k].odo, kmpl: x.litres > 0 ? r2((x.odo - f[k].odo) / x.litres) : null, perKm: x.odo > f[k].odo ? r2(x.cost / (x.odo - f[k].odo)) : null }));
  const km = f.length > 1 ? f[f.length - 1].odo - f[0].odo : 0;
  const litres = f.slice(1).reduce((a, x) => a + x.litres, 0), cost = f.slice(1).reduce((a, x) => a + x.cost, 0);
  return { legs, avgKmpl: litres > 0 ? r2(km / litres) : null, avgPerKm: km > 0 ? r2(cost / km) : null };
}

/** Appliances and gadgets with warranty months: when cover ends. */
export interface Appliance { id: string; name: string; bought: string; price: number; warrantyMonths: number; room?: string }
export function warrantyEnds(a: Appliance) {
  const [y, m, d] = a.bought.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + a.warrantyMonths, 1));
  const dim = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return iso(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), Math.min(d, dim)));
}
export const endingSoon = (list: Appliance[], todayISO: string, days = 45) => list.filter((a) => { const e = warrantyEnds(a); return e >= todayISO && daysBetween(todayISO, e) <= days; });
export const inventoryValue = (list: Appliance[]) => r2(list.reduce((a, x) => a + x.price, 0));

/** Gifts given and received per person, so returns stay fair. */
export interface Gift { id: string; date: string; person: string; occasion: string; given: boolean; amount: number }
export function giftBalance(list: Gift[]) {
  const m = new Map<string, { person: string; given: number; received: number }>();
  for (const g of list) { const k = norm(g.person); const c = m.get(k) ?? { person: g.person.trim(), given: 0, received: 0 }; if (g.given) c.given = r2(c.given + g.amount); else c.received = r2(c.received + g.amount); m.set(k, c); }
  return [...m.values()].sort((a, b) => a.person.localeCompare(b.person));
}

/** An event budget: planned vs spent per line. */
export interface EventLine { id: string; what: string; planned: number; spent: number }
export function eventTotals(lines: EventLine[]) {
  const planned = r2(lines.reduce((a, l) => a + l.planned, 0)), spent = r2(lines.reduce((a, l) => a + l.spent, 0));
  return { planned, spent, left: r2(planned - spent), over: lines.filter((l) => l.spent > l.planned) };
}

/** Medicines: days of stock left and the date to refill. */
export interface Med { id: string; person: string; name: string; perDay: number; stock: number; counted: string; times: string }
export function medStatus(m: Med, todayISO: string) {
  const used = Math.max(0, daysBetween(m.counted, todayISO)) * m.perDay;
  const left = Math.max(0, m.stock - used);
  const days = m.perDay > 0 ? Math.floor(left / m.perDay) : null;
  return { left, days, refillBy: days === null ? null : addDays(todayISO, Math.max(0, days - 3)) };
}

/** School or tuition fees by due date. */
export interface Fee { id: string; child: string; what: string; due: string; amount: number; paid: boolean }
export const feesDue = (list: Fee[], todayISO: string, days = 30) => list.filter((f) => !f.paid && daysBetween(todayISO, f.due) <= days).sort((a, b) => a.due.localeCompare(b.due));
export const feesForYear = (list: Fee[], year: string) => r2(list.filter((f) => f.due.startsWith(year)).reduce((a, f) => a + f.amount, 0));

/** Spending tagged with each member's name (#asha), for a year: medical, school, pets and more. */
export function costsPerMember(txns: Txn[], members: Member[], year: string) {
  return members.map((m) => {
    const tag = tagFor(m.name);
    const mine = txns.filter((t) => t.kind === 'out' && t.date.startsWith(year) && tagsOf(t.note).includes(tag));
    const byCat = new Map<string, number>(); for (const t of mine) byCat.set(t.category, r2((byCat.get(t.category) ?? 0) + t.amount));
    return { member: m, total: r2(mine.reduce((a, t) => a + t.amount, 0)), categories: [...byCat.entries()].map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total) };
  });
}

/** Couples view: money out tagged #mine, #yours or #ours (untagged counts as ours) for a month. */
export function yoursMineOurs(txns: Txn[], ym: string) {
  const out = { mine: 0, yours: 0, ours: 0 };
  for (const t of txns) if (t.kind === 'out' && monthOf(t.date) === ym) { const tags = tagsOf(t.note); const k = tags.includes('mine') ? 'mine' : tags.includes('yours') ? 'yours' : 'ours'; out[k] = r2(out[k] + t.amount); }
  return { ...out, eachOurs: r2(out.ours / 2) };
}
/** Personal allowance left for each partner this month. */
export const allowanceLeft = (allowance: number, spent: number) => r2(allowance - spent);

/** Home maintenance: things due again soon. */
export interface Fix { id: string; date: string; what: string; cost: number; everyMonths: number | null }
export function maintenanceDue(list: Fix[], todayISO: string) {
  const latest = new Map<string, Fix>(); for (const f of [...list].sort((a, b) => a.date.localeCompare(b.date))) latest.set(norm(f.what), f);
  return [...latest.values()].filter((f) => f.everyMonths).map((f) => { const [y, m, d] = f.date.split('-').map(Number); const nx = iso(Date.UTC(y, m - 1 + f.everyMonths!, Math.min(d, 28))); return { ...f, next: nx, overdue: nx < todayISO }; }).sort((a, b) => a.next.localeCompare(b.next));
}

/** A plain-text family summary for the month, for a meeting or the fridge. */
export function familySummary(txns: Txn[], ym: string, fmt: (n: number) => string, extras: string[] = []) {
  const s = monthSummary(txns, ym);
  const lines = [`Family money summary — ${ym}`, '', `Came in: ${fmt(s.income)}`, `Went out: ${fmt(s.spending)}`, `Saved: ${fmt(s.saved)} (${s.savingsRatePct.toFixed(0)}%)`, '', 'Biggest spending:'];
  for (const c of s.categories.slice(0, 5)) lines.push(`- ${c.name}: ${fmt(c.total)}`);
  if (extras.length) lines.push('', ...extras);
  lines.push('', 'Talk about: one thing to cut, one thing to save for, and anything coming up next month.');
  return lines.join('\n');
}
