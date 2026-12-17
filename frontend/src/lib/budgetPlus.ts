/** Budget extras: starter plans from income, zero-based check, history, weekly and tag budgets, yearly budgets and what pushed a category over. */
import { budgetRows, daysInMonth, type Limits } from './budgetVs';
import { monthOf, monthSummary, tagsOf, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;
const r10 = (n: number) => Math.round(n / 10) * 10;
const prevMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };

export const NEEDS = ['Rent', 'Bills', 'Food', 'Transport', 'Health', 'Education'];
export const WANTS = ['Fun', 'Shopping', 'Other'];

/** Plans as shares of monthly income for each category. Savings is what is left and is not a spending limit. */
export const TEMPLATES: Record<string, { label: string; shares: Record<string, number> }> = {
  '50-30-20': { label: '50/30/20 (needs, wants, saving)', shares: { Rent: 0.25, Bills: 0.06, Food: 0.12, Transport: 0.05, Health: 0.02, Fun: 0.1, Shopping: 0.12, Other: 0.08 } },
  student: { label: 'Student', shares: { Rent: 0.3, Food: 0.25, Transport: 0.08, Education: 0.12, Fun: 0.08, Shopping: 0.05, Other: 0.02 } },
  couple: { label: 'Couple', shares: { Rent: 0.28, Bills: 0.07, Food: 0.14, Transport: 0.06, Health: 0.03, Fun: 0.08, Shopping: 0.07, Other: 0.02 } },
  family: { label: 'Family with children', shares: { Rent: 0.27, Bills: 0.07, Food: 0.17, Transport: 0.06, Health: 0.05, Education: 0.1, Fun: 0.04, Shopping: 0.04 } },
};
/** Limits from a plan and a monthly income, rounded to 10. */
export function fromTemplate(key: string, income: number): Limits {
  const t = TEMPLATES[key];
  if (!t || !(income > 0)) return {};
  return Object.fromEntries(Object.entries(t.shares).map(([k, s]) => [k, r10(income * s)]));
}
export const savingsShare = (key: string) => { const t = TEMPLATES[key]; return t ? r2(1 - Object.values(t.shares).reduce((a, b) => a + b, 0)) : 0; };

/** Zero-based budgeting: income minus every limit. Positive means money without a job yet. */
export function unassignedIncome(income: number, limits: Limits, savingsPlanned = 0) {
  const total = Object.values(limits).reduce((a, v) => a + (v > 0 ? v : 0), 0);
  return r2(income - total - savingsPlanned);
}

/** Last `n` months: total limit vs spent in budgeted categories. Oldest first. */
export function history(txns: Txn[], limits: Limits, ym: string, n = 6) {
  const months: string[] = [];
  let m = ym;
  for (let i = 0; i < n; i++) { months.unshift(m); m = prevMonth(m); }
  return months.map((x) => {
    const rows = budgetRows(txns, limits, x).filter((r) => r.limit > 0);
    return { ym: x, limit: r2(rows.reduce((a, r) => a + r.limit, 0)), spent: r2(rows.reduce((a, r) => a + r.spent, 0)) };
  });
}

/** Fixed costs (rent, EMIs) vs flexible ones, for the month. */
export function fixedFlexible(txns: Txn[], fixed: string[], ym: string) {
  const s = monthSummary(txns, ym).categories;
  const f = r2(s.filter((c) => fixed.includes(c.name)).reduce((a, c) => a + c.total, 0));
  return { fixed: f, flexible: r2(s.reduce((a, c) => a + c.total, 0) - f) };
}

/** Limits for this month with paused categories left out. */
export const activeLimits = (limits: Limits, paused: Record<string, string[]>, ym: string): Limits =>
  Object.fromEntries(Object.entries(limits).filter(([k]) => !(paused[k] ?? []).includes(ym)));

/** The entries that took a category over its limit: biggest first, until the overspend is covered. */
export function overDrivers(txns: Txn[], category: string, limit: number, ym: string): Txn[] {
  const mine = txns.filter((t) => t.kind === 'out' && t.category === category && monthOf(t.date) === ym).sort((a, b) => b.amount - a.amount);
  const spent = mine.reduce((a, t) => a + t.amount, 0);
  let over = spent - limit;
  if (!(limit > 0) || over <= 0) return [];
  const out: Txn[] = [];
  for (const t of mine) { if (over <= 0) break; out.push(t); over -= t.amount; }
  return out;
}

/** This week's spending (Monday to today) per category against a weekly share of the monthly limit. */
export function weekly(txns: Txn[], limits: Limits, todayISO: string) {
  const d = new Date(`${todayISO}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  const start = new Date(d.getTime() - back * 86400000).toISOString().slice(0, 10);
  const dim = daysInMonth(todayISO.slice(0, 7));
  return Object.entries(limits).filter(([, v]) => v > 0).map(([category, v]) => {
    const spent = r2(txns.filter((t) => t.kind === 'out' && t.category === category && t.date >= start && t.date <= todayISO).reduce((a, t) => a + t.amount, 0));
    const limit = r2((v * 7) / dim);
    return { category, limit, spent, left: r2(limit - spent) };
  }).sort((a, b) => a.left - b.left);
}

/** Budgets per #tag for the month. */
export function tagBudgets(txns: Txn[], tagLimits: Record<string, number>, ym: string) {
  return Object.entries(tagLimits).filter(([, v]) => v > 0).map(([tag, limit]) => {
    const spent = r2(txns.filter((t) => t.kind === 'out' && monthOf(t.date) === ym && tagsOf(t.note).includes(tag)).reduce((a, t) => a + t.amount, 0));
    return { tag, limit, spent, left: r2(limit - spent) };
  });
}

/** Yearly budgets (insurance, school fees) against this calendar year's spending so far. */
export function yearly(txns: Txn[], yearLimits: Record<string, number>, todayISO: string) {
  const y = todayISO.slice(0, 4);
  const dayOfYear = Math.floor((Date.parse(`${todayISO}T00:00:00Z`) - Date.parse(`${y}-01-01T00:00:00Z`)) / 86400000) + 1;
  return Object.entries(yearLimits).filter(([, v]) => v > 0).map(([category, limit]) => {
    const spent = r2(txns.filter((t) => t.kind === 'out' && t.category === category && t.date.slice(0, 4) === y && t.date <= todayISO).reduce((a, t) => a + t.amount, 0));
    return { category, limit, spent, left: r2(limit - spent), expected: r2((limit * dayOfYear) / 365) };
  });
}
