/** Money log extras: accounts and transfers, category rules, quick-add, split and repeating entries, duplicates and no-spend days. */
import { monthOf, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;
const dayDiff = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const norm = (s: string) => s.trim().toLowerCase().replace(/#[\p{L}\p{N}_-]+/gu, '').replace(/\s+/g, ' ').trim();

// ------------------------------------------------ accounts and transfers
export interface Account { id: string; name: string; opening: number }
/** Moving money between your own accounts. Kept apart from entries so it never counts as spending or income. */
export interface Transfer { id: string; date: string; from: string; to: string; amount: number; note: string }
export function balances(accounts: Account[], txns: Txn[], transfers: Transfer[], uptoISO?: string) {
  const ok = (d: string) => !uptoISO || d <= uptoISO;
  return accounts.map((a) => {
    let b = a.opening;
    for (const t of txns) if (t.account === a.id && ok(t.date)) b += t.kind === 'in' ? t.amount : -t.amount;
    for (const x of transfers) if (ok(x.date)) { if (x.from === a.id) b -= x.amount; if (x.to === a.id) b += x.amount; }
    return { id: a.id, name: a.name, balance: r2(b) };
  });
}
export const unassigned = (txns: Txn[], accounts: Account[]) => txns.filter((t) => !t.account || !accounts.some((a) => a.id === t.account)).length;
export function validTransfer(x: Omit<Transfer, 'id'>) { return x.from !== '' && x.to !== '' && x.from !== x.to && x.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(x.date); }

// ------------------------------------------------ rules
export interface Rule { match: string; category: string }
/** The category from the first rule whose words appear in the note (case ignored), or null. */
export function ruleFor(note: string, rules: Rule[]): string | null {
  const n = note.toLowerCase();
  for (const r of rules) if (r.match.trim() && n.includes(r.match.trim().toLowerCase())) return r.category;
  return null;
}
/** Applies rules to existing entries. Returns the new list and how many changed. */
export function applyRules(txns: Txn[], rules: Rule[]): { txns: Txn[]; changed: number } {
  let changed = 0;
  const out = txns.map((t) => { if (t.kind !== 'out') return t; const c = ruleFor(t.note, rules); if (c && c !== t.category) { changed++; return { ...t, category: c }; } return t; });
  return { txns: changed ? out : txns, changed };
}

// ------------------------------------------------ quick add
export interface Quick { note: string; category: string; kind: 'in' | 'out'; amount: number; uses: number }
/** Your most used entries, with the amount you paid most recently. */
export function quickAdds(txns: Txn[], n = 5): Quick[] {
  const m = new Map<string, Quick & { last: string }>();
  for (const t of txns) {
    if (!t.note.trim()) continue;
    const k = `${t.kind}|${norm(t.note)}|${t.category}`;
    const c = m.get(k);
    if (!c) m.set(k, { note: t.note.trim(), category: t.category, kind: t.kind, amount: t.amount, uses: 1, last: t.date });
    else { c.uses++; if (t.date >= c.last) { c.last = t.date; c.amount = t.amount; c.note = t.note.trim(); } }
  }
  return [...m.values()].filter((q) => q.uses >= 2).sort((a, b) => b.uses - a.uses || b.last.localeCompare(a.last)).slice(0, n).map(({ last: _l, ...q }) => q);
}
/** The amount last used for the same note, for filling the amount box. */
export function lastAmountFor(txns: Txn[], note: string): number | null {
  const k = norm(note);
  if (!k) return null;
  let best: Txn | null = null;
  for (const t of txns) if (norm(t.note) === k && (!best || t.date >= best.date)) best = t;
  return best ? best.amount : null;
}

// ------------------------------------------------ split entries
/** One payment shared across categories, as separate entries. Null unless the parts add up to the total. */
export function splitEntry(base: Omit<Txn, 'id' | 'category'>, parts: { category: string; amount: number }[], id: () => string): Txn[] | null {
  const ok = parts.filter((p) => p.amount > 0 && p.category);
  const sum = r2(ok.reduce((a, p) => a + p.amount, 0));
  if (ok.length < 2 || sum !== r2(base.amount)) return null;
  return ok.map((p) => ({ ...base, id: id(), category: p.category, amount: r2(p.amount), note: `${base.note.trim()}${base.note.trim() ? ' ' : ''}(split)`.trim() }));
}

// ------------------------------------------------ repeating entries
export interface Repeat { id: string; note: string; amount: number; kind: 'in' | 'out'; category: string; day: number; account?: string; done: string[] }
/** Months (YYYY-MM) from `fromYm` to this month where the entry's day has passed and it has not been added or skipped. */
export function dueMonths(r: Repeat, todayISO: string, fromYm: string): string[] {
  const out: string[] = [];
  let [y, m] = fromYm.split('-').map(Number);
  const ty = +todayISO.slice(0, 4), tm = +todayISO.slice(5, 7), td = +todayISO.slice(8, 10);
  while (y < ty || (y === ty && m <= tm)) {
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const day = Math.min(r.day, last);
    if (!r.done.includes(ym) && (y < ty || m < tm || day <= td)) out.push(ym);
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}
export function repeatTxn(r: Repeat, ym: string, id: string): Txn {
  const [y, m] = ym.split('-').map(Number);
  const day = Math.min(r.day, new Date(Date.UTC(y, m, 0)).getUTCDate());
  return { id, date: `${ym}-${String(day).padStart(2, '0')}`, kind: r.kind, amount: r.amount, category: r.category, note: r.note, ...(r.account ? { account: r.account } : {}) };
}

// ------------------------------------------------ checks and views
/** Pairs that look like the same entry typed twice: same type, amount and note, within 2 days. */
export function duplicates(txns: Txn[]): [Txn, Txn][] {
  const s = [...txns].sort((a, b) => a.date.localeCompare(b.date));
  const out: [Txn, Txn][] = [];
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length && dayDiff(s[i].date, s[j].date) <= 2; j++) {
    const a = s[i], b = s[j];
    if (a.kind === b.kind && a.amount === b.amount && norm(a.note) === norm(b.note)) out.push([a, b]);
  }
  return out;
}
/** Days in the month (up to today) with no money out, and the current run of them ending today. */
export function noSpend(txns: Txn[], ym: string, todayISO: string) {
  const spent = new Set(txns.filter((t) => t.kind === 'out' && monthOf(t.date) === ym).map((t) => t.date));
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const endDay = ym < todayISO.slice(0, 7) ? last : ym === todayISO.slice(0, 7) ? +todayISO.slice(8, 10) : 0;
  let days = 0, streak = 0;
  for (let d = 1; d <= endDay; d++) { const iso = `${ym}-${String(d).padStart(2, '0')}`; if (!spent.has(iso)) { days++; streak++; } else streak = 0; }
  return { days, streak, of: endDay };
}
/** Running balance for the month's entries in date order, starting from everything before the month. */
export function running(txns: Txn[], ym: string): Map<string, number> {
  let b = txns.filter((t) => monthOf(t.date) < ym).reduce((a, t) => a + (t.kind === 'in' ? t.amount : -t.amount), 0);
  const out = new Map<string, number>();
  for (const t of txns.filter((x) => monthOf(x.date) === ym).sort((a, c) => a.date.localeCompare(c.date) || a.id.localeCompare(c.id))) { b += t.kind === 'in' ? t.amount : -t.amount; out.set(t.id, r2(b)); }
  return out;
}
export type SortBy = 'date' | 'amount' | 'category';
export function sortTxns(rows: Txn[], by: SortBy): Txn[] {
  const r = [...rows];
  if (by === 'amount') return r.sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date));
  if (by === 'category') return r.sort((a, b) => a.category.localeCompare(b.category) || b.date.localeCompare(a.date));
  return r.sort((a, b) => b.date.localeCompare(a.date));
}
/** Changes the same fields on several entries. */
export const bulkSet = (txns: Txn[], ids: string[], patch: Partial<Pick<Txn, 'category' | 'account'>>) => txns.map((t) => (ids.includes(t.id) ? { ...t, ...patch } : t));
/** Money you are waiting to get back. */
export const owedBack = (txns: Txn[]) => r2(txns.filter((t) => t.reimb === 'owed').reduce((a, t) => a + t.amount, 0));
