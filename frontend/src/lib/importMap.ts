/** Import a bank file when the headers are unusual: you choose the columns, see a preview, and can undo the import. */
import { guessCategory, normDate, parseCsv, keyOf, type Txn } from './ledger';
const r2 = (n: number) => Math.round(n * 100) / 100;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Dates like 2026-03-05, 05/03/2026, 5 Mar 2026, 05-Mar-26 and Mar 5, 2026. Two-digit years mean 20xx. */
export function parseDateLoose(s: string): string | null {
  const t = s.trim();
  const a = normDate(t); if (a) return a;
  const pad = (n: number) => String(n).padStart(2, '0');
  const m1 = /^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ ,-]*(\d{2}|\d{4})$/.exec(t);
  const m2 = /^([A-Za-z]{3})[a-z]*[ ]+(\d{1,2}),?[ ]+(\d{4})$/.exec(t);
  let d = 0, mo = -1, y = 0;
  if (m1) { d = +m1[1]; mo = MONTHS.indexOf(m1[2].toLowerCase()); y = m1[3].length === 2 ? 2000 + +m1[3] : +m1[3]; }
  else if (m2) { mo = MONTHS.indexOf(m2[1].toLowerCase()); d = +m2[2]; y = +m2[3]; }
  else { const m3 = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2})$/.exec(t); if (m3) { d = +m3[1]; mo = +m3[2] - 1; y = 2000 + +m3[3]; } }
  if (mo < 0 || !d) return null;
  const dt = new Date(Date.UTC(y, mo, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo && dt.getUTCDate() === d ? `${y}-${pad(mo + 1)}-${pad(d)}` : null;
}

/** "1,23,456.50", "(500)", "500 Dr", "500 Cr", "-500". Returns a signed number: Dr and brackets are negative. */
export function parseSigned(s: string): number | null {
  let t = s.trim(); if (!t) return null;
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (/\bdr\.?$/i.test(t)) { neg = true; t = t.replace(/\s*dr\.?$/i, ''); } else if (/\bcr\.?$/i.test(t)) t = t.replace(/\s*cr\.?$/i, '');
  t = t.replace(/[₹$€£,\s]/g, '');
  if (t.startsWith('-')) { neg = !neg; t = t.slice(1); }
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(t)) return null;
  const v = parseFloat(t); return neg ? -v : v;
}

export interface Mapping { date: number; amount: number; debit: number; credit: number; note: number; skipTop: number; flip: boolean }
export const NO_COL = -1;
export function headersOf(text: string, skipTop = 0): { head: string[]; rows: string[][] } {
  const all = parseCsv(text).slice(skipTop);
  return { head: all[0] ?? [], rows: all.slice(1) };
}
/** Best guess for each column from the header words; the person can change it. */
export function guessMapping(head: string[]): Mapping {
  const h = head.map((x) => x.toLowerCase());
  const f = (...n: string[]) => h.findIndex((x) => n.some((w) => x.includes(w)));
  return { date: f('date', 'txn', 'posted'), amount: h.findIndex((x) => /amount|amt|value/.test(x) && !/withdraw|deposit|debit|credit/.test(x)), debit: f('debit', 'withdraw', 'paid out', 'dr'), credit: f('credit', 'deposit', 'paid in', 'cr'), note: f('desc', 'narration', 'detail', 'note', 'memo', 'particular', 'remark'), skipTop: 0, flip: false };
}
export interface Mapped { txns: Txn[]; skipped: { row: number; why: string }[]; duplicates: number }
export function importMapped(rows: string[][], m: Mapping, existing: Txn[], nextId: () => string): Mapped {
  const seen = new Set(existing.map(keyOf)); const txns: Txn[] = []; const skipped: { row: number; why: string }[] = []; let duplicates = 0;
  rows.forEach((r, i) => {
    const date = m.date >= 0 ? parseDateLoose(r[m.date] ?? '') : null;
    if (!date) return void skipped.push({ row: i + 2, why: 'date not understood' });
    let signed: number | null = null;
    if (m.amount >= 0) signed = parseSigned(r[m.amount] ?? '');
    else {
      const d = m.debit >= 0 ? parseSigned(r[m.debit] ?? '') : null, c = m.credit >= 0 ? parseSigned(r[m.credit] ?? '') : null;
      signed = d ? -Math.abs(d) : c ? Math.abs(c) : null;
    }
    if (signed === null || signed === 0) return void skipped.push({ row: i + 2, why: 'no amount' });
    if (m.flip) signed = -signed;
    const note = (m.note >= 0 ? r[m.note] ?? '' : '').trim();
    const kind: 'in' | 'out' = signed < 0 ? 'out' : 'in';
    const t: Txn = { id: nextId(), date, kind, amount: r2(Math.abs(signed)), note, category: kind === 'in' ? 'Other' : guessCategory(note) };
    const k = keyOf(t); if (seen.has(k)) { duplicates++; return; }
    seen.add(k); txns.push(t);
  });
  return { txns, skipped, duplicates };
}
/** Takes back exactly the entries a given import added. */
export const undoImport = (txns: Txn[], ids: string[]): Txn[] => { const s = new Set(ids); return txns.filter((t) => !s.has(t.id)); };
export const SAMPLE_CSV = 'Txn Date,Narration,Withdrawal Amt.,Deposit Amt.\n05/03/2026,UPI-SWIGGY,450.00,\n06/03/2026,SALARY,,50000.00\n';
