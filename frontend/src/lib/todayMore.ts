/** More for the Today page: alerts from the newer pages, unusual spends, late income, wins to celebrate, a weekly digest and settings per alert type. */
import type { Alert } from './today';
import { monthOf, type Txn } from './ledger';
import { balances, type Account, type Transfer } from './ledgerPlus';
import { medStatus, feesDue, endingSoon, warrantyEnds, type Med, type Fee, type Appliance } from './household';
import { maturing, emiCalendar, type Holding, type DebtItem } from './portfolio';
import { milestones, type Goal } from './goals';

const r2 = (n: number) => Math.round(n * 100) / 100;
const MS = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / MS);

/** Each alert's type, from the page it links to. Used for on/off settings and the user's priority order. */
export const ALERT_TYPES: { key: string; label: string; pages: string[] }[] = [
  { key: 'bills', label: 'Bills', pages: ['/bills'] },
  { key: 'invoices', label: 'Invoices', pages: ['/invoices'] },
  { key: 'budgets', label: 'Budgets', pages: ['/budget-vs-actual'] },
  { key: 'goals', label: 'Savings goals', pages: ['/goals'] },
  { key: 'spending', label: 'Unusual spending and logging', pages: ['/money-log'] },
  { key: 'household', label: 'Household (medicines, fees, warranties)', pages: ['/household'] },
  { key: 'holdings', label: 'Investments and loans', pages: ['/holdings'] },
];
export const typeOf = (a: Pick<Alert, 'page'>) => ALERT_TYPES.find((t) => t.pages.includes(a.page))?.key ?? 'other';
/** Drops switched-off types and orders the rest by the user's type order, keeping urgency first inside it. */
export function arrange(alerts: Alert[], off: string[], order: string[]): Alert[] {
  const rank = (a: Alert) => { const i = order.indexOf(typeOf(a)); return i < 0 ? order.length : i; };
  const lv = { urgent: 0, soon: 1, note: 2 } as const;
  return alerts.filter((a) => !off.includes(typeOf(a))).sort((a, b) => lv[a.level] - lv[b.level] || rank(a) - rank(b));
}
export function move(order: string[], key: string, dir: -1 | 1): string[] {
  const full = [...order, ...ALERT_TYPES.map((t) => t.key).filter((k) => !order.includes(k))];
  const i = full.indexOf(key), j = i + dir;
  if (i < 0 || j < 0 || j >= full.length) return full;
  [full[i], full[j]] = [full[j], full[i]];
  return full;
}

/** Spends in the last 3 days that are over 3 times the usual (median) for their category in the 90 days before. */
export function unusualSpends(txns: Txn[], todayISO: string, floor = 1000) {
  const recentFrom = iso(utc(todayISO) - 3 * MS), baseFrom = iso(utc(todayISO) - 93 * MS);
  const out: Txn[] = [];
  for (const t of txns) {
    if (t.kind !== 'out' || t.date < recentFrom || t.date > todayISO || t.amount < floor) continue;
    const base = txns.filter((x) => x.kind === 'out' && x.category === t.category && x.date >= baseFrom && x.date < recentFrom).map((x) => x.amount).sort((a, b) => a - b);
    if (base.length < 3) continue;
    const med = base[Math.floor(base.length / 2)];
    if (t.amount > 3 * med) out.push(t);
  }
  return out;
}

/** Income that usually arrives by a day of the month but has not come this month. Needs 3 past months. */
export function lateIncome(txns: Txn[], todayISO: string, graceDays = 3) {
  const ym = monthOf(todayISO), day = +todayISO.slice(8, 10);
  const cats = new Map<string, number[]>();
  for (const t of txns) if (t.kind === 'in' && monthOf(t.date) < ym) { const a = cats.get(t.category) ?? []; a.push(+t.date.slice(8, 10)); cats.set(t.category, a); }
  const late: { category: string; usualDay: number }[] = [];
  for (const [category, days] of cats) {
    const months = new Set(txns.filter((t) => t.kind === 'in' && t.category === category && monthOf(t.date) < ym).map((t) => monthOf(t.date)));
    if (months.size < 3) continue;
    const s = [...days].sort((a, b) => a - b), usual = s[Math.floor(s.length / 2)];
    if (day > usual + graceDays && !txns.some((t) => t.kind === 'in' && t.category === category && monthOf(t.date) === ym)) late.push({ category, usualDay: usual });
  }
  return late;
}

/** Days since anything was logged. Null when nothing ever was. */
export function daysSinceLastEntry(txns: Txn[], todayISO: string) {
  if (!txns.length) return null;
  const last = txns.map((t) => t.date).filter((d) => d <= todayISO).sort().at(-1);
  return last ? daysBetween(last, todayISO) : null;
}
/** True in the evening when nothing has been logged today. */
export const eveningNudge = (txns: Txn[], todayISO: string, hour: number) => hour >= 18 && !txns.some((t) => t.date === todayISO);

/** Alerts from the newer pages: medicines, fees, warranties, deposits, EMIs, low account balances, unusual spends, late income, unlogged days. */
export interface MoreSources { txns: Txn[]; meds: Med[]; fees: Fee[]; appliances: Appliance[]; holdings: Holding[]; debts: DebtItem[]; accounts: Account[]; transfers: Transfer[]; lowBalance: number | null }
export function moreAlerts(s: MoreSources, todayISO: string, fmt: (n: number) => string): Alert[] {
  const out: Alert[] = [];
  for (const m of s.meds) { const st = medStatus(m, todayISO); if (st.days !== null && st.days <= 5) out.push({ level: st.days <= 2 ? 'urgent' : 'soon', page: '/household', text: `${m.person ? `${m.person}'s ` : ''}${m.name}: ${st.days} day${st.days === 1 ? '' : 's'} of tablets left`, sort: st.days }); }
  for (const f of feesDue(s.fees, todayISO, 7)) { const d = daysBetween(todayISO, f.due); out.push({ level: d <= 0 ? 'urgent' : 'soon', page: '/household', text: `${f.child ? `${f.child} ` : ''}${f.what} fee ${d < 0 ? `was due ${-d} days ago` : d === 0 ? 'is due today' : `due in ${d} days`} (${fmt(f.amount)})`, amount: f.amount, sort: d }); }
  for (const a of endingSoon(s.appliances, todayISO, 30)) out.push({ level: 'note', page: '/household', text: `${a.name} warranty ends on ${warrantyEnds(a)}`, sort: 0 });
  for (const h of maturing(s.holdings, todayISO, 14)) out.push({ level: 'soon', page: '/holdings', text: `${h.name} matures on ${h.maturity}`, sort: daysBetween(todayISO, h.maturity!) });
  const day = +todayISO.slice(8, 10);
  for (const e of emiCalendar(s.debts)) { const d = e.day - day; if (d >= 0 && d <= 3) out.push({ level: d === 0 ? 'urgent' : 'soon', page: '/holdings', text: `${e.name} payment ${d === 0 ? 'is due today' : `due in ${d} day${d === 1 ? '' : 's'}`} (${fmt(e.emi)})`, amount: e.emi, sort: d }); }
  if (s.lowBalance !== null && s.accounts.length) for (const b of balances(s.accounts, s.txns, s.transfers)) if (b.balance < s.lowBalance) out.push({ level: b.balance < 0 ? 'urgent' : 'soon', page: '/money-log', text: `${b.name} is down to ${fmt(b.balance)}`, amount: b.balance, sort: b.balance });
  for (const t of unusualSpends(s.txns, todayISO)) out.push({ level: 'note', page: '/money-log', text: `Large spend: ${t.note || t.category} ${fmt(t.amount)} on ${t.date}, much more than usual for ${t.category}`, amount: t.amount, sort: -t.amount });
  for (const l of lateIncome(s.txns, todayISO)) out.push({ level: 'soon', page: '/money-log', text: `${l.category} usually arrives by the ${l.usualDay}${['th', 'st', 'nd', 'rd'][l.usualDay % 10 > 3 || [11, 12, 13].includes(l.usualDay) ? 0 : l.usualDay % 10]} but has not been logged this month`, sort: 0 });
  const since = daysSinceLastEntry(s.txns, todayISO);
  if (since !== null && since >= 3) out.push({ level: 'note', page: '/money-log', text: `Nothing logged for ${since} days`, sort: 0 });
  return out;
}

/** Good news worth a smile: goal milestones this week, a no-spend streak, a month under budget. */
export function wins(txns: Txn[], goals: Goal[], todayISO: string): string[] {
  const out: string[] = [];
  const weekAgo = iso(utc(todayISO) - 7 * MS);
  for (const g of goals) {
    const before = { ...g, deposits: g.deposits.filter((d) => d.date < weekAgo) };
    const newOnes = milestones(g).filter((m) => !milestones(before).includes(m));
    if (newOnes.length) out.push(`${g.name} passed ${newOnes.at(-1)}% this week.`);
  }
  let streak = 0;
  for (let k = 1; k <= 60; k++) { const d = iso(utc(todayISO) - k * MS); if (txns.some((t) => t.kind === 'out' && t.date === d)) break; if (txns.some((t) => t.date < d)) streak++; else break; }
  if (streak >= 2) out.push(`${streak} days in a row with no spending.`);
  return out;
}

/** On Mondays: last week's spending against the week before, and where most of it went. */
export function weeklyDigest(txns: Txn[], todayISO: string) {
  if (new Date(utc(todayISO)).getUTCDay() !== 1) return null;
  const a = iso(utc(todayISO) - 7 * MS), b = iso(utc(todayISO) - 14 * MS);
  const sum = (from: string, to: string) => txns.filter((t) => t.kind === 'out' && t.date >= from && t.date < to);
  const last = sum(a, todayISO), prev = sum(b, a);
  if (!last.length && !prev.length) return null;
  const cats = new Map<string, number>(); last.forEach((t) => cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount));
  const top = [...cats.entries()].sort((x, y) => y[1] - x[1])[0];
  return { last: r2(last.reduce((x, t) => x + t.amount, 0)), prev: r2(prev.reduce((x, t) => x + t.amount, 0)), top: top ? { name: top[0], total: r2(top[1]) } : null };
}

/** One helpful thing to do when nothing is urgent. */
export function helpfulTask(o: { txns: number; budgets: number; goals: number; bills: number; lastBackup: string | null; todayISO: string }): { text: string; page: string } {
  if (!o.txns) return { text: 'Log what you spent today. It takes ten seconds.', page: '/money-log' };
  if (!o.budgets) return { text: 'Set a monthly limit for your biggest spending category.', page: '/budget-vs-actual' };
  if (!o.bills) return { text: 'Add your rent, phone or electricity bill so nothing is missed.', page: '/bills' };
  if (!o.goals) return { text: 'Start an emergency fund goal.', page: '/goals' };
  if (!o.lastBackup || daysBetween(o.lastBackup, o.todayISO) > 30) return { text: 'Download a backup of your data on this device.', page: '/device-data' };
  return { text: 'Look at last month in the Monthly report.', page: '/monthly-report' };
}
