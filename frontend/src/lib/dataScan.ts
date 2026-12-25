/** Advisory checks on saved data: things that look wrong but are usable. Nothing here deletes anything. */
import type { Store } from './deviceData';

export interface Note { what: string; page: string }
type Row = Record<string, any>;

function read(s: Store, key: string): Row[] {
  try { const v = JSON.parse(s.getItem(key) ?? '[]'); return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []; } catch { return []; }
}
const sum = (a: unknown) => (Array.isArray(a) ? a.reduce((t: number, p: Row) => t + (Number(p?.amount) || 0), 0) : 0);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function dataScan(s: Store, todayISO: string): Note[] {
  const out: Note[] = [];
  const add = (n: number, one: string, many: string, page: string) => { if (n > 0) out.push({ what: plural(n, one, many), page }); };

  const txns = read(s, 'fis.ledger.txns');
  const seen = new Set<string>();
  let dup = 0, future = 0;
  const uses = new Map<string, number>();
  for (const t of txns) {
    const k = `${t.date}|${t.kind}|${t.amount}|${t.category}|${String(t.note ?? '').trim().toLowerCase()}`;
    if (seen.has(k)) dup++; else seen.add(k);
    if (String(t.date) > todayISO) future++;
    uses.set(t.category, (uses.get(t.category) ?? 0) + 1);
  }
  add(dup, 'entry looks like a duplicate', 'entries look like duplicates', '/money-log');
  add(future, 'entry is dated in the future', 'entries are dated in the future', '/money-log');
  if (txns.length >= 20) add([...uses.values()].filter((n) => n === 1).length, 'category is used only once', 'categories are used only once', '/money-log');

  add(read(s, 'fis.bills.list').filter((b) => String(b.due) < todayISO).length, 'bill has a due date in the past', 'bills have due dates in the past', '/bills');
  add(read(s, 'fis.goals.list').filter((g) => !g.deadline && !g.monthly).length, 'goal has no date and no monthly amount', 'goals have no date and no monthly amount', '/goals');

  const inv = read(s, 'fis.invoices.list');
  add(inv.filter((i) => !String(i.ref ?? '').trim()).length, 'invoice has no number', 'invoices have no number', '/invoices');
  add(inv.filter((i) => sum(i.payments) > Number(i.amount) + 0.005).length, 'invoice is paid more than its amount', 'invoices are paid more than their amount', '/invoices');

  add(read(s, 'fis.shop.items').filter((i) => Number(i.qty) < 0).length, 'stock item is below zero', 'stock items are below zero', '/shop');
  add(read(s, 'fis.holdings.debts').filter((d) => Number(d.balance) === 0).length, 'debt with nothing left is still listed', 'debts with nothing left are still listed', '/holdings');
  return out;
}
