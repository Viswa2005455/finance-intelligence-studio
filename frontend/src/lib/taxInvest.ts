import type { Txn } from './ledger';

const day = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const daysLeft = (fromISO: string, toISO: string) => Math.round((day(toISO) - day(fromISO)) / 86400000);

export interface Notice { id: string; from: string; about: string; received: string; replyBy: string; replied: boolean; note: string }
export type NoticeState = 'replied' | 'overdue' | 'soon' | 'open';
export function noticeState(n: Notice, todayISO: string): NoticeState {
  if (n.replied) return 'replied';
  const d = daysLeft(todayISO, n.replyBy);
  return d < 0 ? 'overdue' : d <= 7 ? 'soon' : 'open';
}

/** Monthly dates for small employers and tenants. Dates are the commonly used ones; the user should confirm on the official site. */
export const MONTHLY_DATES: { name: string; day: number; note: string }[] = [
  { name: 'TDS on rent, deposit for the earlier month', day: 7, note: 'Only if you must deduct TDS on rent. Check your case.' },
  { name: 'TDS and TCS deposit', day: 7, note: 'For the earlier month.' },
  { name: 'PF contribution', day: 15, note: 'For employers registered with EPFO.' },
  { name: 'ESI contribution', day: 15, note: 'For employers registered with ESIC.' },
  { name: 'GSTR-1 (monthly filers)', day: 11, note: 'Quarterly filers use a different date.' },
  { name: 'GSTR-3B (monthly filers)', day: 20, note: 'Date can differ by turnover and state.' },
];
export function nextOccurrence(dayOfMonth: number, todayISO: string): string {
  const y = +todayISO.slice(0, 4); const m = +todayISO.slice(5, 7);
  const thisMonth = `${y}-${String(m).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;
  if (thisMonth >= todayISO) return thisMonth;
  const ny = m === 12 ? y + 1 : y; const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${String(nm).padStart(2, '0')}-${String(dayOfMonth).padStart(2, '0')}`;
}
export const PROFESSIONAL_TAX_NOTE = 'Professional tax is set by each state, so dates and amounts differ. Look up your state on its official commercial tax or labour department site.';

/** Interest income from entries whose category or note mentions interest. */
export function interestIncome(txns: Txn[], fromISO: string, toISO: string) {
  const rows = txns.filter((t) => t.kind === 'in' && t.date >= fromISO && t.date <= toISO && /interest|\bfd\b|savings a\/c/i.test(`${t.category} ${t.note}`));
  return { total: Math.round(rows.reduce((s, t) => s + t.amount, 0) * 100) / 100, count: rows.length, rows };
}

/** Rule-of-thumb split by age. A starting idea only, never a recommendation. */
export function ageAllocation(age: number, rule = 100) {
  const equity = Math.min(100, Math.max(0, rule - age));
  return { equity, safe: 100 - equity };
}

export const RISK_QUESTIONS: { q: string; options: { text: string; score: number }[] }[] = [
  { q: 'How long before you need this money?', options: [{ text: 'Under 3 years', score: 0 }, { text: '3 to 7 years', score: 1 }, { text: 'More than 7 years', score: 2 }] },
  { q: 'If it fell by a fifth in a year, you would…', options: [{ text: 'Sell to stop the loss', score: 0 }, { text: 'Wait and watch', score: 1 }, { text: 'Not mind, or add more', score: 2 }] },
  { q: 'Do you have 6 months of costs set aside already?', options: [{ text: 'No', score: 0 }, { text: 'Some', score: 1 }, { text: 'Yes', score: 2 }] },
  { q: 'How steady is your income?', options: [{ text: 'It varies a lot', score: 0 }, { text: 'Mostly steady', score: 1 }, { text: 'Very steady', score: 2 }] },
];
export function riskReading(scores: number[]): { level: 'low' | 'medium' | 'high'; text: string } {
  const s = scores.reduce((a, b) => a + b, 0); const max = RISK_QUESTIONS.length * 2;
  const level = s <= max * 0.34 ? 'low' : s <= max * 0.67 ? 'medium' : 'high';
  const text = {
    low: 'Your answers lean cautious. Money needed soon is usually kept in steady places, and you may want an emergency fund before anything else.',
    medium: 'Your answers sit in the middle. Many people at this point mix steady and growing assets, and match each to when the money is needed.',
    high: 'Your answers lean towards comfort with ups and downs. Higher-risk assets can swing a lot, so keep a safety cushion and spread your money.',
  }[level];
  return { level, text: `${text} This explains a mood, it does not recommend a product.` };
}

export interface Watch { id: string; name: string; note: string; target: number | null; added: string }
export interface JournalEntry { id: string; date: string; what: string; why: string; wouldRegret: string }
export const journalDue = (list: JournalEntry[], todayISO: string, days = 180) => list.filter((e) => daysLeft(e.date, todayISO) >= days);

/** What a yearly fee takes over the years from a growing sum. */
export function feeImpact(start: number, years: number, grossPct: number, feePct: number) {
  const g = start * (1 + grossPct / 100) ** years; const n = start * (1 + (grossPct - feePct) / 100) ** years;
  return { without: Math.round(g), withFee: Math.round(n), lost: Math.round(g - n) };
}
