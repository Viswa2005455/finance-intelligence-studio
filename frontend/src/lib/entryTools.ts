/** Faster ways to add and find money-log entries: typed sentences, calculator amounts, rules, filters, bulk edits and warnings. */
import { guessCategory, monthOf, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (isoDate: string, n: number) => { const d = new Date(`${isoDate}T12:00:00`); d.setDate(d.getDate() + n); return iso(d); };

/** "1,23,456.50", "₹ 1 200", "2k" and "1.5L" become numbers. Returns null if it is not an amount. */
export function parseAmount(s: string): number | null {
  const t = s.replace(/[₹$€£,\s]/g, '').toLowerCase();
  const m = /^(\d+(?:\.\d+)?|\.\d+)(k|l|lakh|lac|cr|crore)?$/.exec(t);
  if (!m) return null;
  const mult = { k: 1e3, l: 1e5, lakh: 1e5, lac: 1e5, cr: 1e7, crore: 1e7 }[m[2] ?? ''] ?? 1;
  return r2(parseFloat(m[1]) * mult);
}

/** Works out "250+80*2" safely, with no eval. Only numbers, + - * / and brackets are allowed. */
export function calcAmount(expr: string): number | null {
  const s = expr.replace(/[₹,\s]/g, '').replace(/x/gi, '*');
  if (!s || !/^[0-9+\-*/().]+$/.test(s)) return null;
  let i = 0;
  const peek = () => s[i];
  function num(): number {
    if (peek() === '(') { i++; const v = sum(); if (peek() !== ')') throw new Error('bracket'); i++; return v; }
    if (peek() === '-') { i++; return -num(); }
    const m = /^\d*\.?\d+/.exec(s.slice(i)); if (!m) throw new Error('number'); i += m[0].length; return parseFloat(m[0]);
  }
  function prod(): number { let v = num(); while (peek() === '*' || peek() === '/') { const o = s[i++]; const n = num(); if (o === '/' && n === 0) throw new Error('zero'); v = o === '*' ? v * n : v / n; } return v; }
  function sum(): number { let v = prod(); while (peek() === '+' || peek() === '-') { const o = s[i++]; const n = prod(); v = o === '+' ? v + n : v - n; } return v; }
  try { const v = sum(); return i === s.length && isFinite(v) ? r2(v) : null; } catch { return null; }
}

export interface Parsed { kind: 'in' | 'out'; amount: number; date: string; note: string; category: string }
/** "tea 20 yesterday", "salary 50k", "got 500 from Ravi 12/03/2026". Returns null when no amount is found. */
export function parseSentence(text: string, today: string, rules: Rule[] = []): Parsed | null {
  let words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  let date = today;
  const idx = words.findIndex((w) => /^(today|yesterday|ereyesterday)$/i.test(w));
  if (idx >= 0) { const w = words[idx].toLowerCase(); date = w === 'today' ? today : addDays(today, w === 'yesterday' ? -1 : -2); words = words.filter((_, k) => k !== idx); }
  const di = words.findIndex((w) => /^\d{4}-\d{2}-\d{2}$/.test(w));
  if (di >= 0) { date = words[di]; words = words.filter((_, k) => k !== di); }
  const ai = words.findIndex((w) => parseAmount(w) !== null);
  if (ai < 0) return null;
  const amount = parseAmount(words[ai])!;
  if (amount <= 0) return null;
  const rest = words.filter((_, k) => k !== ai);
  const kind: 'in' | 'out' = rest.some((w) => /^(salary|got|received|income|earned|refund|bonus)$/i.test(w)) ? 'in' : 'out';
  const note = rest.join(' ');
  return { kind, amount, date, note, category: applyRules(note, rules) ?? guessCategory(note) };
}

export interface Rule { contains: string; category: string }
/** First matching rule wins; rules are tried in order. */
export function applyRules(note: string, rules: Rule[]): string | null {
  const n = note.toLowerCase();
  for (const r of rules) if (r.contains.trim() && n.includes(r.contains.trim().toLowerCase())) return r.category;
  return null;
}
/** What would change if these rules ran on entries you already have? Nothing is changed. */
export function previewRules(txns: Txn[], rules: Rule[]): { id: string; from: string; to: string }[] {
  const out: { id: string; from: string; to: string }[] = [];
  for (const t of txns) { const c = applyRules(t.note, rules); if (c && c !== t.category) out.push({ id: t.id, from: t.category, to: c }); }
  return out;
}
export const runRules = (txns: Txn[], rules: Rule[]): Txn[] => txns.map((t) => { const c = applyRules(t.note, rules); return c ? { ...t, category: c } : t; });

/** One entry per line: "date, amount, note" or "amount note". Bad lines are reported, never dropped silently. */
export function parseBulk(text: string, today: string, rules: Rule[] = []): { rows: Parsed[]; errors: { line: number; text: string }[] } {
  const rows: Parsed[] = [], errors: { line: number; text: string }[] = [];
  text.split(/\r?\n/).forEach((ln, i) => {
    if (!ln.trim()) return;
    const p = parseSentence(ln.replace(/,/g, ' '), today, rules);
    if (p) rows.push(p); else errors.push({ line: i + 1, text: ln });
  });
  return { rows, errors };
}

// ---- Warnings while adding
export const likelyDuplicate = (txns: Txn[], t: Pick<Txn, 'date' | 'kind' | 'amount'>) => txns.find((x) => x.date === t.date && x.kind === t.kind && x.amount === t.amount) ?? null;
/** True when the amount is at least 10 times the usual (median) for that category, with enough history to judge. */
export function unusuallyLarge(txns: Txn[], category: string, amount: number, factor = 10): boolean {
  const a = txns.filter((t) => t.kind === 'out' && t.category === category).map((t) => t.amount).sort((x, y) => x - y);
  if (a.length < 4) return false;
  const med = a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2;
  return med > 0 && amount >= med * factor;
}

// ---- Finding
export interface Find { q?: string; min?: number; max?: number; category?: string; account?: string; tag?: string; from?: string; to?: string; kind?: '' | 'in' | 'out' }
export function findTxns(txns: Txn[], f: Find): Txn[] {
  const q = f.q?.trim().toLowerCase();
  return txns.filter((t) =>
    (!q || t.note.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)) &&
    (f.min === undefined || t.amount >= f.min) && (f.max === undefined || t.amount <= f.max) &&
    (!f.category || t.category === f.category) && (!f.account || t.account === f.account) &&
    (!f.tag || t.note.toLowerCase().includes(`#${f.tag.toLowerCase().replace(/^#/, '')}`)) &&
    (!f.from || t.date >= f.from) && (!f.to || t.date <= f.to) && (!f.kind || t.kind === f.kind));
}
export type SortKey = 'date' | 'amount' | 'category';
export const sortTxns = (txns: Txn[], key: SortKey, dir: 'asc' | 'desc' = 'desc'): Txn[] =>
  [...txns].sort((a, b) => { const c = key === 'amount' ? a.amount - b.amount : key === 'category' ? a.category.localeCompare(b.category) : a.date.localeCompare(b.date); return dir === 'asc' ? c : -c; });
/** Entries grouped by day or month, each group with money in, money out and a count. */
export function groupTxns(txns: Txn[], by: 'day' | 'month'): { key: string; items: Txn[]; income: number; spending: number }[] {
  const m = new Map<string, Txn[]>();
  for (const t of txns) { const k = by === 'day' ? t.date : monthOf(t.date); m.set(k, [...(m.get(k) ?? []), t]); }
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([key, items]) => ({ key, items,
    income: r2(items.filter((t) => t.kind === 'in').reduce((s, t) => s + t.amount, 0)), spending: r2(items.filter((t) => t.kind === 'out').reduce((s, t) => s + t.amount, 0)) }));
}
/** Entries with an empty or "Other" category, or a date that looks wrong (before 2000 or more than a year ahead). */
export function needsSorting(txns: Txn[], today: string): { id: string; why: string }[] {
  const far = addDays(today, 366);
  const out: { id: string; why: string }[] = [];
  for (const t of txns) {
    if (!t.category || t.category === 'Other') out.push({ id: t.id, why: 'No real category yet' });
    else if (t.date < '2000-01-01') out.push({ id: t.id, why: 'Date looks too old' });
    else if (t.date > far) out.push({ id: t.id, why: 'Date is more than a year ahead' });
  }
  return out;
}

// ---- Bulk edits (all return new arrays; pass the old one to your undo)
export const bulkCategory = (txns: Txn[], ids: string[], category: string): Txn[] => txns.map((t) => ids.includes(t.id) ? { ...t, category } : t);
export const bulkDelete = (txns: Txn[], ids: string[]): Txn[] => txns.filter((t) => !ids.includes(t.id));
export const bulkTag = (txns: Txn[], ids: string[], tag: string): Txn[] => { const h = `#${tag.replace(/^#/, '')}`; return txns.map((t) => ids.includes(t.id) && !t.note.toLowerCase().includes(h.toLowerCase()) ? { ...t, note: `${t.note} ${h}`.trim() } : t); };
export const mergeCategories = (txns: Txn[], from: string, into: string): Txn[] => txns.map((t) => t.category === from ? { ...t, category: into } : t);
export const duplicateTo = (t: Txn, date: string, id: string): Txn => ({ ...t, id, date });
/** Two category names that look alike (same letters ignoring case, spaces and a trailing s). */
export function similarCategories(names: string[]): [string, string][] {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '');
  const out: [string, string][] = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (norm(names[i]) === norm(names[j])) out.push([names[i], names[j]]);
  return out;
}

// ---- Numbers and words
/** 1234567.5 becomes "12,34,567.50" (Indian grouping). */
export function inr(n: number): string {
  const [i, d = ''] = Math.abs(r2(n)).toFixed(2).split('.');
  const last3 = i.slice(-3), rest = i.slice(0, -3);
  return `${n < 0 ? '-' : ''}${rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : ''}${last3}.${d}`;
}
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const below100 = (n: number) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
const below1000 = (n: number) => (n >= 100 ? ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? below100(n % 100) : '');
/** 125000 becomes "one lakh twenty five thousand rupees"; paise are added when present. */
export function rupeesInWords(n: number): string {
  const v = Math.round(Math.abs(n) * 100), rupees = Math.floor(v / 100), paise = v % 100;
  if (rupees > 99_99_99_999) return '';
  const parts: string[] = [];
  const cr = Math.floor(rupees / 1e7), lk = Math.floor((rupees % 1e7) / 1e5), th = Math.floor((rupees % 1e5) / 1e3), rest = rupees % 1e3;
  if (cr) parts.push(below1000(cr) + ' crore'); if (lk) parts.push(below100(lk) + ' lakh'); if (th) parts.push(below100(th) + ' thousand'); if (rest) parts.push(below1000(rest));
  const r = parts.join(' ') || 'zero';
  return `${n < 0 ? 'minus ' : ''}${r} rupees${paise ? ' and ' + below100(paise) + ' paise' : ''}`;
}
