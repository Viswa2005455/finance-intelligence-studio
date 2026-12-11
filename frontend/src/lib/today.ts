/** One list of what needs attention today, drawn from the pages that keep data on this device. */
import { upcoming, type Bill } from './bills';
import { budgetRows, type Limits } from './budgetVs';
import { statusOf, type Goal } from './goals';
import { balance, daysOverdue, stateOf, type Invoice } from './invoices';
import type { Txn } from './ledger';

export type Level = 'urgent' | 'soon' | 'note';
export interface Alert { level: Level; page: string; text: string; amount?: number; sort: number }

export interface Sources { bills: Bill[]; invoices: Invoice[]; goals: Goal[]; txns: Txn[]; limits: Limits }

/** Alerts ordered urgent first, then by how pressing each one is. `fmt` formats money. */
export function todayAlerts(s: Sources, todayISO: string, fmt: (n: number) => string): Alert[] {
  const out: Alert[] = [];
  for (const b of upcoming(s.bills, todayISO, 3)) {
    if (b.status === 'overdue') out.push({ level: 'urgent', page: '/bills', text: `${b.name} bill is ${-b.days} day${b.days === -1 ? '' : 's'} overdue (${fmt(b.amount)})`, amount: b.amount, sort: b.days });
    else if (b.status === 'today') out.push({ level: 'urgent', page: '/bills', text: `${b.name} bill is due today (${fmt(b.amount)})${b.autopay ? ', autopay is on' : ''}`, amount: b.amount, sort: 0 });
    else if (b.status === 'soon') out.push({ level: 'soon', page: '/bills', text: `${b.name} bill is due in ${b.days} day${b.days === 1 ? '' : 's'} (${fmt(b.amount)})`, amount: b.amount, sort: b.days });
  }
  for (const i of s.invoices) {
    const st = stateOf(i, todayISO, 3);
    if (st === 'overdue') { const d = daysOverdue(i, todayISO); out.push({ level: d > 30 ? 'urgent' : 'soon', page: '/invoices', text: `${i.customer} owes ${fmt(balance(i))}, ${d} day${d === 1 ? '' : 's'} late`, amount: balance(i), sort: -d }); }
    else if (st === 'due-soon') out.push({ level: 'note', page: '/invoices', text: `${i.customer} should pay ${fmt(balance(i))} by ${i.due}`, amount: balance(i), sort: 0 });
  }
  const ym = todayISO.slice(0, 7);
  for (const r of budgetRows(s.txns, s.limits, ym)) {
    if (r.status === 'over') out.push({ level: 'urgent', page: '/budget-vs-actual', text: `${r.category} is ${fmt(r.spent - r.limit)} over this month's limit`, sort: -r.pct });
    else if (r.status === 'near') out.push({ level: 'soon', page: '/budget-vs-actual', text: `${r.category} has used ${Math.round(r.pct)}% of this month's limit`, sort: -r.pct });
  }
  for (const g of s.goals) if (!(g as { paused?: boolean }).paused && statusOf(g, todayISO) === 'behind') out.push({ level: 'note', page: '/goals', text: `${g.name} goal is behind plan`, sort: 0 });
  const rank: Record<Level, number> = { urgent: 0, soon: 1, note: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level] || a.sort - b.sort || a.text.localeCompare(b.text));
}

export interface Hit { page: string; label: string; text: string; date?: string }
/** Finds a word across the money log, bills, invoices, goals and shared expenses. Case does not matter; needs at least 2 characters. */
export function searchAll(q: string, s: Sources & { shared?: { what: string; paidBy: string; amount: number }[] }, fmt: (n: number) => string, limit = 50): Hit[] {
  const n = q.trim().toLowerCase();
  if (n.length < 2) return [];
  const has = (...parts: (string | undefined)[]) => parts.some((p) => (p ?? '').toLowerCase().includes(n));
  const out: Hit[] = [];
  for (const t of s.txns) if (has(t.note, t.category)) out.push({ page: '/money-log', label: 'Money log', text: `${t.note || t.category} · ${t.kind === 'in' ? '+' : '-'}${fmt(t.amount)}`, date: t.date });
  for (const b of s.bills) if (has(b.name)) out.push({ page: '/bills', label: 'Bills', text: `${b.name} · ${fmt(b.amount)}`, date: b.due });
  for (const i of s.invoices) if (has(i.customer, i.ref)) out.push({ page: '/invoices', label: 'Invoices', text: `${i.customer}${i.ref ? ` ${i.ref}` : ''} · ${fmt(i.amount)}`, date: i.due });
  for (const g of s.goals) if (has(g.name)) out.push({ page: '/goals', label: 'Savings goals', text: `${g.name} · target ${fmt(g.target)}` });
  for (const e of s.shared ?? []) if (has(e.what, e.paidBy)) out.push({ page: '/shared', label: 'Shared expenses', text: `${e.what} · paid by ${e.paidBy} · ${fmt(e.amount)}` });
  return out.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).slice(0, limit);
}
