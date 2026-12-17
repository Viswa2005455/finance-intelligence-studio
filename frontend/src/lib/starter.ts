/** First-visit helpers: sample data that can be removed again, a setup checklist and a short daily summary. */
import type { Bill } from './bills';
import type { Limits } from './budgetVs';
import type { Goal } from './goals';
import type { Invoice } from './invoices';
import type { Txn } from './ledger';

export const SAMPLE = 'sample-';
const r2 = (n: number) => Math.round(n * 100) / 100;
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export interface Store { txns: Txn[]; bills: Bill[]; goals: Goal[]; invoices: Invoice[]; limits: Limits }

/** A small, believable month of data. Every id starts with "sample-" so it can be removed cleanly. */
export function sampleData(todayISO: string): Omit<Store, 'limits'> & { limits: Limits } {
  const d = (n: number) => addDays(todayISO, -n);
  const T = (k: number, n: number, kind: 'in' | 'out', amount: number, category: string, note: string): Txn => ({ id: `${SAMPLE}t${k}`, date: d(n), kind, amount, category, note });
  return {
    txns: [
      T(1, 1, 'out', 240, 'Food', 'Groceries (sample)'), T(2, 2, 'out', 120, 'Transport', 'Auto (sample)'), T(3, 4, 'out', 650, 'Fun', 'Movie #weekend (sample)'),
      T(4, 6, 'out', 1800, 'Bills', 'Electricity (sample)'), T(5, 9, 'in', 45000, 'Other', 'Salary (sample)'), T(6, 10, 'out', 15000, 'Rent', 'Rent (sample)'),
      T(7, 12, 'out', 900, 'Shopping', 'Shoes (sample)'), T(8, 14, 'out', 320, 'Food', 'Dinner #weekend (sample)'),
    ],
    bills: [
      { id: `${SAMPLE}b1`, name: 'Phone recharge (sample)', amount: 299, freq: 'monthly', due: addDays(todayISO, 2), autopay: false },
      { id: `${SAMPLE}b2`, name: 'Internet (sample)', amount: 799, freq: 'monthly', due: addDays(todayISO, 12), autopay: true },
    ],
    goals: [{ id: `${SAMPLE}g1`, name: 'Emergency fund (sample)', target: 60000, deadline: null, monthly: 5000, deposits: [{ date: d(9), amount: 5000 }], start: d(9) }],
    invoices: [{ id: `${SAMPLE}i1`, customer: 'Sample customer', ref: 'S-001', issued: d(40), due: d(10), amount: 4000, payments: [] }],
    limits: { Food: 6000, Fun: 2000 },
  };
}
export const isSample = (x: { id: string }) => x.id.startsWith(SAMPLE);
export const hasSample = (s: Omit<Store, 'limits'>) => [s.txns, s.bills, s.goals, s.invoices].some((l) => l.some(isSample));

/** Adds sample data without touching anything the user typed. Budget limits are only set where none exist. */
export function addSample(s: Store, todayISO: string): Store {
  const x = sampleData(todayISO);
  const keep = <T extends { id: string }>(a: T[]) => a.filter((i) => !isSample(i));
  const limits = { ...x.limits, ...s.limits };
  return { txns: [...keep(s.txns), ...x.txns], bills: [...keep(s.bills), ...x.bills], goals: [...keep(s.goals), ...x.goals], invoices: [...keep(s.invoices), ...x.invoices], limits };
}
/** Removes only the sample entries. Sample budget limits are removed only if still at their sample value. */
export function removeSample(s: Store, todayISO: string): Store {
  const x = sampleData(todayISO).limits;
  const limits: Limits = {};
  for (const [k, v] of Object.entries(s.limits)) if (x[k] !== v) limits[k] = v;
  const keep = <T extends { id: string }>(a: T[]) => a.filter((i) => !isSample(i));
  return { txns: keep(s.txns), bills: keep(s.bills), goals: keep(s.goals), invoices: keep(s.invoices), limits };
}

export interface Step { key: string; text: string; page: string; done: boolean }
/** A short setup list. Sample entries do not count. */
export function checklist(s: Store): Step[] {
  const real = <T extends { id: string }>(a: T[]) => a.filter((i) => !isSample(i)).length;
  return [
    { key: 'log', text: 'Add 5 entries to the Money log', page: '/money-log', done: real(s.txns) >= 5 },
    { key: 'budget', text: 'Set one budget limit', page: '/budget-vs-actual', done: Object.values(s.limits).some((v) => v > 0) },
    { key: 'bill', text: 'Add one bill you pay', page: '/bills', done: real(s.bills) >= 1 },
    { key: 'goal', text: 'Start one savings goal', page: '/goals', done: real(s.goals) >= 1 },
  ];
}

/** Yesterday's spending, today's bills and the budget left per day for the rest of the month. */
export function dailySummary(s: Store, todayISO: string) {
  const y = addDays(todayISO, -1);
  const spentYesterday = r2(s.txns.filter((t) => t.kind === 'out' && t.date === y).reduce((a, t) => a + t.amount, 0));
  const spentToday = r2(s.txns.filter((t) => t.kind === 'out' && t.date === todayISO).reduce((a, t) => a + t.amount, 0));
  const ym = todayISO.slice(0, 7);
  const limitTotal = Object.values(s.limits).reduce((a, v) => a + (v > 0 ? v : 0), 0);
  const budgeted = new Set(Object.entries(s.limits).filter(([, v]) => v > 0).map(([k]) => k));
  const spentBudgeted = s.txns.filter((t) => t.kind === 'out' && t.date.slice(0, 7) === ym && budgeted.has(t.category)).reduce((a, t) => a + t.amount, 0);
  const [yy, mm, dd] = todayISO.split('-').map(Number);
  const daysLeft = new Date(Date.UTC(yy, mm, 0)).getUTCDate() - dd + 1;
  const left = r2(limitTotal - spentBudgeted);
  return { spentYesterday, spentToday, budgetLeft: limitTotal > 0 ? left : null, perDay: limitTotal > 0 ? r2(Math.max(0, left) / daysLeft) : null, daysLeft };
}

/** Alerts the user hid, kept as "text until date". Expired entries are dropped. */
export function visibleAlerts<T extends { text: string }>(alerts: T[], hidden: Record<string, string>, todayISO: string): T[] {
  return alerts.filter((a) => !(hidden[a.text] && hidden[a.text] >= todayISO));
}
export const pruneHidden = (hidden: Record<string, string>, todayISO: string) => Object.fromEntries(Object.entries(hidden).filter(([, until]) => until >= todayISO));
export const snoozeUntil = (todayISO: string, days: number) => addDays(todayISO, days);
