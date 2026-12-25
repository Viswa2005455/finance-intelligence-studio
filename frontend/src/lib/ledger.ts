/** A personal money log kept on this device: entries, summaries, recurring charges, CSV in and out. */
export interface Txn { id: string; date: string; kind: 'in' | 'out'; amount: number; category: string; note: string; account?: string; reimb?: 'owed' | 'paid' }

export const CATEGORIES = ['Food', 'Rent', 'Bills', 'Transport', 'Health', 'Shopping', 'Fun', 'Education', 'Savings', 'Other'];
const r2 = (n: number) => Math.round(n * 100) / 100;

const KEYWORDS: [string, string[]][] = [
  ['Food', ['grocer', 'restaurant', 'cafe', 'swiggy', 'zomato', 'food', 'lunch', 'dinner', 'supermarket', 'bakery']],
  ['Rent', ['rent', 'landlord']],
  ['Bills', ['electric', 'water', 'internet', 'broadband', 'phone', 'mobile', 'insurance', 'gas bill', 'netflix', 'spotify', 'subscription']],
  ['Transport', ['uber', 'ola', 'fuel', 'petrol', 'diesel', 'metro', 'bus', 'taxi', 'train', 'parking']],
  ['Health', ['pharmacy', 'doctor', 'hospital', 'clinic', 'medicine']],
  ['Shopping', ['amazon', 'flipkart', 'mall', 'store', 'clothes']],
  ['Education', ['school', 'tuition', 'course', 'college', 'books']],
];
export function guessCategory(note: string): string {
  const n = note.toLowerCase();
  for (const [c, words] of KEYWORDS) if (words.some((w) => n.includes(w))) return c;
  return 'Other';
}

/** Accepts 2026-03-05, 05/03/2026 and 05-03-2026 (day first). Returns ISO or null. */
export function normDate(s: string): string | null {
  const t = s.trim();
  let y: number, m: number, d: number;
  let x = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(t);
  if (x) { y = +x[1]; m = +x[2]; d = +x[3]; } else {
    x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
    if (!x) return null;
    d = +x[1]; m = +x[2]; y = +x[3];
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Comma, semicolon or tab: whichever appears most in the first line, outside quotes. */
export function delimiterOf(text: string): ',' | ';' | '\t' {
  const first = (text.replace(/^\uFEFF/, '').split(/\r?\n/).find((l) => l.trim()) ?? '').replace(/"[^"]*"/g, '');
  const count = (c: string) => first.split(c).length - 1;
  return (['\t', ';'] as const).find((c) => count(c) > count(',')) ?? ',';
}
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', q = false;
  const sep = delimiterOf(text);
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some((x) => x.trim() !== '')) rows.push(row); row = []; }
    else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}
const num = (s: string) => { const t = s.replace(/[^0-9.\-()]/g, ''); if (!t) return NaN; const neg = /^\(.*\)$/.test(t) || t.startsWith('-'); const v = parseFloat(t.replace(/[()\-]/g, '')); return neg ? -v : v; };
export const keyOf = (t: Pick<Txn, 'date' | 'kind' | 'amount' | 'note'>) => `${t.date}|${t.kind}|${t.amount}|${t.note.trim().toLowerCase()}`;

/** Reads a bank-style CSV with a header row. Understands "amount" (negative = money out) or separate "debit"/"credit" columns. */
export function importCsv(text: string, existing: Txn[] = [], nextId = () => Math.random().toString(36).slice(2, 10)) {
  const rows = parseCsv(text);
  const out: Txn[] = [];
  let skipped = 0, duplicates = 0;
  if (rows.length < 2) return { txns: out, skipped: rows.length ? rows.length - 1 : 0, duplicates, error: rows.length ? 'No data rows found.' : 'The file is empty.' };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const find = (...names: string[]) => head.findIndex((h) => names.some((n) => h === n || h.includes(n)));
  const di = find('date'), ai = find('amount'), dr = find('debit', 'withdrawal'), cr = find('credit', 'deposit'), ni = find('description', 'narration', 'details', 'note', 'memo', 'particulars'), ci = head.findIndex((h) => h === 'category');
  if (di < 0 || (ai < 0 && dr < 0 && cr < 0)) return { txns: out, skipped: rows.length - 1, duplicates, error: 'Could not find a date column and an amount (or debit/credit) column in the first row.' };
  const seen = new Set(existing.map(keyOf));
  for (const r of rows.slice(1)) {
    const date = normDate(r[di] ?? '');
    let kind: 'in' | 'out' | null = null, amount = NaN;
    if (ai >= 0) { const v = num(r[ai] ?? ''); if (Number.isFinite(v) && v !== 0) { kind = v < 0 ? 'out' : 'in'; amount = Math.abs(v); } }
    else {
      const d = dr >= 0 ? num(r[dr] ?? '') : NaN, c = cr >= 0 ? num(r[cr] ?? '') : NaN;
      if (Number.isFinite(d) && d !== 0) { kind = 'out'; amount = Math.abs(d); } else if (Number.isFinite(c) && c !== 0) { kind = 'in'; amount = Math.abs(c); }
    }
    if (!date || !kind || !Number.isFinite(amount)) { skipped++; continue; }
    const note = (ni >= 0 ? r[ni] ?? '' : '').trim();
    const t: Txn = { id: nextId(), date, kind, amount: r2(amount), note, category: ci >= 0 && CATEGORIES.includes((r[ci] ?? '').trim()) ? r[ci].trim() : kind === 'in' ? 'Other' : guessCategory(note) };
    const k = keyOf(t);
    if (seen.has(k)) { duplicates++; continue; }
    seen.add(k); out.push(t);
  }
  return { txns: out, skipped, duplicates, error: null as string | null };
}

const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export function toCsv(txns: Txn[]): string {
  return ['date,description,amount,category', ...[...txns].sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, q(t.note), t.kind === 'out' ? -t.amount : t.amount, q(t.category)].join(','))].join('\n');
}

export const monthOf = (d: string) => d.slice(0, 7);
export function monthSummary(txns: Txn[], ym: string) {
  const m = txns.filter((t) => monthOf(t.date) === ym);
  const income = r2(m.filter((t) => t.kind === 'in').reduce((s, t) => s + t.amount, 0));
  const spending = r2(m.filter((t) => t.kind === 'out').reduce((s, t) => s + t.amount, 0));
  const by = new Map<string, number>();
  m.filter((t) => t.kind === 'out').forEach((t) => by.set(t.category, (by.get(t.category) ?? 0) + t.amount));
  const categories = [...by.entries()].map(([name, total]) => ({ name, total: r2(total), pct: spending ? (total / spending) * 100 : 0 })).sort((a, b) => b.total - a.total);
  return { income, spending, saved: r2(income - spending), savingsRatePct: income > 0 ? ((income - spending) / income) * 100 : 0, categories, count: m.length };
}
export function monthlyTrend(txns: Txn[]) {
  const months = [...new Set(txns.map((t) => monthOf(t.date)))].sort();
  return months.map((ym) => ({ ym, ...monthSummary(txns, ym) }));
}

const clean = (s: string) => s.toLowerCase().replace(/[0-9#*]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Spending with the same description, similar amount, in three or more different months. */
export function findRecurring(txns: Txn[]) {
  const groups = new Map<string, Txn[]>();
  for (const t of txns) if (t.kind === 'out' && clean(t.note)) { const k = clean(t.note); groups.set(k, [...(groups.get(k) ?? []), t]); }
  const found: { name: string; months: number; typical: number; yearly: number; last: string }[] = [];
  for (const [name, list] of groups) {
    const months = new Set(list.map((t) => monthOf(t.date)));
    if (months.size < 3) continue;
    const amts = list.map((t) => t.amount).sort((a, b) => a - b);
    const median = amts[Math.floor(amts.length / 2)];
    const close = list.filter((t) => Math.abs(t.amount - median) <= median * 0.05);
    if (new Set(close.map((t) => monthOf(t.date))).size < 3) continue;
    found.push({ name, months: months.size, typical: r2(median), yearly: r2(median * 12), last: list.map((t) => t.date).sort().at(-1)! });
  }
  return found.sort((a, b) => b.yearly - a.yearly);
}

/** Monthly amount needed to reach a target by a date, given what is already set aside. */
export function sinkingFund(target: number, dueISO: string, saved: number, todayISO: string) {
  const [ty, tm] = todayISO.split('-').map(Number), [dy, dm] = dueISO.split('-').map(Number);
  const months = (dy - ty) * 12 + (dm - tm);
  const remaining = Math.max(0, r2(target - saved));
  if (remaining === 0) return { remaining, months: Math.max(0, months), monthly: 0, status: 'funded' as const };
  if (months <= 0) return { remaining, months: 0, monthly: remaining, status: 'due' as const };
  return { remaining, months, monthly: r2(remaining / months), status: 'saving' as const };
}

export const mileageClaim = (km: number, ratePerKm: number) => r2(Math.max(0, km) * Math.max(0, ratePerKm));

// ---------------------------------------------------------------- tags, search and undo
/** Tags are words starting with # in the note, e.g. "Dinner #trip #goa". Lower case, no duplicates. */
export function tagsOf(note: string): string[] {
  const out: string[] = [];
  for (const m of note.matchAll(/#([\p{L}\p{N}_-]+)/gu)) { const t = m[1].toLowerCase(); if (!out.includes(t)) out.push(t); }
  return out;
}
/** Every tag used, most used first. */
export function allTags(txns: Txn[]): { tag: string; count: number }[] {
  const m = new Map<string, number>();
  for (const t of txns) for (const g of tagsOf(t.note)) m.set(g, (m.get(g) ?? 0) + 1);
  return [...m.entries()].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
/** Money in and out for one tag, across all months. */
export function tagTotals(txns: Txn[], tag: string) {
  const g = tag.toLowerCase().replace(/^#/, '');
  const mine = txns.filter((t) => tagsOf(t.note).includes(g));
  const sum = (k: 'in' | 'out') => r2(mine.filter((t) => t.kind === k).reduce((s, t) => s + t.amount, 0));
  return { count: mine.length, income: sum('in'), spending: sum('out') };
}
export interface TxnFilter { q?: string; tag?: string; category?: string; kind?: 'in' | 'out' | '' }
/** Text search over note and category, plus optional tag, category and type. */
export function filterTxns(txns: Txn[], f: TxnFilter): Txn[] {
  const q = (f.q ?? '').trim().toLowerCase();
  const g = (f.tag ?? '').toLowerCase().replace(/^#/, '');
  return txns.filter((t) => (!q || t.note.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
    && (!g || tagsOf(t.note).includes(g)) && (!f.category || t.category === f.category) && (!f.kind || t.kind === f.kind));
}
/** Replaces one entry, keeping its id. Returns the list unchanged if the change is not valid. */
export function editTxn(txns: Txn[], id: string, patch: Partial<Omit<Txn, 'id'>>): Txn[] {
  const n = txns.map((t) => (t.id === id ? { ...t, ...patch, note: (patch.note ?? t.note).trim() } : t));
  const e = n.find((t) => t.id === id);
  if (!e || !(e.amount > 0) || !normDate(e.date)) return txns;
  return n;
}
/** Puts deleted entries back where they were, skipping any already present. */
export function restore(txns: Txn[], removed: Txn[]): Txn[] {
  const have = new Set(txns.map((t) => t.id));
  return [...txns, ...removed.filter((t) => !have.has(t.id))];
}
