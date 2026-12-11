/** A one-page personal money report for a month, built from the Money log and budget limits. */
import { budgetRows, type Limits } from './budgetVs';
import { monthOf, monthSummary, tagsOf, type Txn } from './ledger';

export type Money = (v: number) => string;
const r2 = (n: number) => Math.round(n * 100) / 100;
const prevMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
export const monthName = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }); };

/** Percent change from a to b; null when there is nothing to compare against. */
export const changePct = (a: number, b: number) => (a > 0 ? ((b - a) / a) * 100 : null);

export function topExpenses(txns: Txn[], ym: string, n = 5): Txn[] {
  return txns.filter((t) => t.kind === 'out' && monthOf(t.date) === ym).sort((a, b) => b.amount - a.amount || a.date.localeCompare(b.date)).slice(0, n);
}

export function buildReport(txns: Txn[], limits: Limits, ym: string) {
  const cur = monthSummary(txns, ym), prev = monthSummary(txns, prevMonth(ym));
  const hasPrev = prev.count > 0;
  const rows = budgetRows(txns, limits, ym);
  const over = rows.filter((r) => r.status === 'over');
  const biggest = cur.categories[0] ?? null;
  const risers = hasPrev
    ? cur.categories.map((c) => { const p = prev.categories.find((x) => x.name === c.name)?.total ?? 0; return { name: c.name, change: r2(c.total - p), pct: changePct(p, c.total) }; })
        .filter((x) => x.change > 0).sort((a, b) => b.change - a.change)
    : [];
  return {
    ym, cur, prev: hasPrev ? prev : null, over, biggest, risers: risers.slice(0, 3), top: topExpenses(txns, ym),
    spendingChangePct: hasPrev ? changePct(prev.spending, cur.spending) : null,
    savedChangePct: hasPrev && prev.saved > 0 ? changePct(prev.saved, cur.saved) : null,
  };
}
export type Report = ReturnType<typeof buildReport>;

/** Plain-text version for copying or sharing in a message. */
export function reportText(r: Report, fmt: Money): string {
  const L: string[] = [`Money report, ${monthName(r.ym)}`, ''];
  if (r.cur.count === 0) return [...L, 'Nothing was logged this month.'].join('\n');
  L.push(`Money in: ${fmt(r.cur.income)}`, `Money out: ${fmt(r.cur.spending)}`, `Left over: ${fmt(r.cur.saved)}${r.cur.income > 0 ? ` (${r.cur.savingsRatePct.toFixed(0)}% of income)` : ''}`);
  if (r.spendingChangePct !== null) L.push(`Spending vs last month: ${r.spendingChangePct >= 0 ? '+' : ''}${r.spendingChangePct.toFixed(0)}%`);
  if (r.cur.categories.length) { L.push('', 'Where it went:'); r.cur.categories.slice(0, 6).forEach((c) => L.push(`- ${c.name}: ${fmt(c.total)} (${c.pct.toFixed(0)}%)`)); }
  if (r.over.length) { L.push('', 'Over budget:'); r.over.forEach((o) => L.push(`- ${o.category}: ${fmt(-o.left)} over a limit of ${fmt(o.limit)}`)); }
  if (r.top.length) { L.push('', 'Biggest expenses:'); r.top.forEach((t) => L.push(`- ${t.date} ${t.note || t.category}: ${fmt(t.amount)}`)); }
  return L.join('\n');
}

/** A few plain-language observations, only ones the data supports. */
export function highlights(r: Report, fmt: Money): string[] {
  const out: string[] = [];
  if (r.cur.count === 0) return out;
  if (r.cur.income > 0) out.push(r.cur.saved >= 0 ? `You kept ${fmt(r.cur.saved)}, which is ${r.cur.savingsRatePct.toFixed(0)}% of what came in.` : `You spent ${fmt(-r.cur.saved)} more than came in this month.`);
  if (r.biggest) out.push(`${r.biggest.name} was the biggest category at ${r.biggest.pct.toFixed(0)}% of spending.`);
  if (r.spendingChangePct !== null && Math.abs(r.spendingChangePct) >= 5) out.push(`Spending ${r.spendingChangePct > 0 ? 'rose' : 'fell'} ${Math.abs(r.spendingChangePct).toFixed(0)}% compared with last month.`);
  if (r.risers[0]) out.push(`${r.risers[0].name} rose the most, by ${fmt(r.risers[0].change)}.`);
  if (r.over.length) out.push(`${r.over.length === 1 ? 'One category is' : `${r.over.length} categories are`} over budget: ${r.over.map((o) => o.category).join(', ')}.`);
  return out;
}

// ---------------------------------------------------------------- extra sections

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Money out by day of the week for the month, Monday first. */
export function byWeekday(txns: Txn[], ym: string): { day: string; total: number }[] {
  const t = [0, 0, 0, 0, 0, 0, 0];
  for (const x of txns) {
    if (x.kind !== 'out' || monthOf(x.date) !== ym) continue;
    const d = new Date(`${x.date}T00:00:00Z`).getUTCDay();
    t[(d + 6) % 7] += x.amount;
  }
  return WEEKDAYS.map((day, i) => ({ day, total: r2(t[i]) }));
}

/** Money out by #tag for the month, biggest first. An entry with two tags counts under both. */
export function tagSummary(txns: Txn[], ym: string): { tag: string; total: number; count: number }[] {
  const m = new Map<string, { total: number; count: number }>();
  for (const x of txns) {
    if (x.kind !== 'out' || monthOf(x.date) !== ym) continue;
    for (const g of tagsOf(x.note)) { const c = m.get(g) ?? { total: 0, count: 0 }; c.total += x.amount; c.count++; m.set(g, c); }
  }
  return [...m.entries()].map(([tag, c]) => ({ tag, total: r2(c.total), count: c.count })).sort((a, b) => b.total - a.total || a.tag.localeCompare(b.tag));
}

/** Totals from January up to and including this month. */
export function yearToDate(txns: Txn[], ym: string) {
  const y = ym.slice(0, 4);
  const mine = txns.filter((t) => t.date.slice(0, 4) === y && monthOf(t.date) <= ym);
  const income = r2(mine.filter((t) => t.kind === 'in').reduce((s, t) => s + t.amount, 0));
  const spending = r2(mine.filter((t) => t.kind === 'out').reduce((s, t) => s + t.amount, 0));
  const months = new Set(mine.map((t) => monthOf(t.date))).size;
  return { income, spending, saved: r2(income - spending), months, avgSpending: months ? r2(spending / months) : 0 };
}

/** The same month a year earlier, when anything was logged then. */
export function lastYearSame(txns: Txn[], ym: string) {
  const ly = `${Number(ym.slice(0, 4)) - 1}${ym.slice(4)}`;
  const a = monthSummary(txns, ly), b = monthSummary(txns, ym);
  return a.count === 0 ? null : { ym: ly, spending: a.spending, income: a.income, spendingChangePct: changePct(a.spending, b.spending) };
}

type Dated = { date: string; amount: number };
/** Money put into savings goals during the month, by goal. */
export function goalsInMonth(goals: { name: string; deposits: Dated[] }[], ym: string) {
  return goals.map((g) => ({ name: g.name, amount: r2(g.deposits.filter((d) => monthOf(d.date) === ym).reduce((s, d) => s + d.amount, 0)) })).filter((g) => g.amount > 0);
}
/** Payments received on invoices during the month. */
export function invoicesInMonth(list: { customer: string; payments: Dated[] }[], ym: string) {
  let total = 0, count = 0;
  for (const i of list) for (const p of i.payments) if (monthOf(p.date) === ym) { total += p.amount; count++; }
  return { total: r2(total), count };
}

export type SectionKey = 'weekday' | 'tags' | 'ytd' | 'lastyear' | 'goals' | 'invoices';
export const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: 'weekday', label: 'Spending by weekday' }, { key: 'tags', label: 'Tags' }, { key: 'ytd', label: 'Year so far' },
  { key: 'lastyear', label: 'Same month last year' }, { key: 'goals', label: 'Savings goals' }, { key: 'invoices', label: 'Invoices paid to you' },
];
export interface Extras { weekday: ReturnType<typeof byWeekday>; tags: ReturnType<typeof tagSummary>; ytd: ReturnType<typeof yearToDate>; lastyear: ReturnType<typeof lastYearSame>; goals: ReturnType<typeof goalsInMonth>; invoices: ReturnType<typeof invoicesInMonth> }
export function buildExtras(txns: Txn[], ym: string, goals: { name: string; deposits: Dated[] }[], invoices: { customer: string; payments: Dated[] }[]): Extras {
  return { weekday: byWeekday(txns, ym), tags: tagSummary(txns, ym), ytd: yearToDate(txns, ym), lastyear: lastYearSame(txns, ym), goals: goalsInMonth(goals, ym), invoices: invoicesInMonth(invoices, ym) };
}
/** Text lines for the chosen extra sections, skipping any with nothing to say. */
export function extrasText(e: Extras, on: SectionKey[], fmt: Money): string {
  const L: string[] = [];
  const has = (k: SectionKey) => on.includes(k);
  if (has('weekday') && e.weekday.some((d) => d.total > 0)) {
    const top = [...e.weekday].sort((a, b) => b.total - a.total)[0];
    L.push('', `Busiest spending day: ${top.day} (${fmt(top.total)})`);
  }
  if (has('tags') && e.tags.length) { L.push('', 'By tag:'); e.tags.slice(0, 6).forEach((t) => L.push(`- #${t.tag}: ${fmt(t.total)}`)); }
  if (has('ytd') && e.ytd.months > 0) L.push('', `Year so far (${e.ytd.months} month${e.ytd.months === 1 ? '' : 's'}): in ${fmt(e.ytd.income)}, out ${fmt(e.ytd.spending)}, left over ${fmt(e.ytd.saved)}`);
  if (has('lastyear') && e.lastyear && e.lastyear.spendingChangePct !== null) L.push('', `Spending vs ${monthName(e.lastyear.ym)}: ${e.lastyear.spendingChangePct >= 0 ? '+' : ''}${e.lastyear.spendingChangePct.toFixed(0)}%`);
  if (has('goals') && e.goals.length) { L.push('', 'Put into goals:'); e.goals.forEach((g) => L.push(`- ${g.name}: ${fmt(g.amount)}`)); }
  if (has('invoices') && e.invoices.count > 0) L.push('', `Invoice payments received: ${fmt(e.invoices.total)} (${e.invoices.count})`);
  return L.join('\n');
}
