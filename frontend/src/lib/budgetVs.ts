/** Compares monthly category limits with what the Money log shows was actually spent. */
import { monthOf, monthSummary, type Txn } from './ledger';

export type Limits = Record<string, number>;
export interface Row { category: string; limit: number; spent: number; left: number; pct: number; status: 'ok' | 'near' | 'over' | 'unbudgeted' }
const r2 = (n: number) => Math.round(n * 100) / 100;

export function budgetRows(txns: Txn[], limits: Limits, ym: string): Row[] {
  const spent = new Map(monthSummary(txns, ym).categories.map((c) => [c.name, c.total]));
  const names = new Set([...Object.keys(limits).filter((k) => (limits[k] ?? 0) > 0), ...spent.keys()]);
  const rows: Row[] = [...names].map((category) => {
    const limit = limits[category] > 0 ? limits[category] : 0, s = spent.get(category) ?? 0;
    const pct = limit > 0 ? (s / limit) * 100 : 0;
    const status: Row['status'] = limit === 0 ? 'unbudgeted' : s > limit ? 'over' : pct >= 80 ? 'near' : 'ok';
    return { category, limit, spent: r2(s), left: r2(limit - s), pct, status };
  });
  return rows.sort((a, b) => (b.pct - a.pct) || (b.spent - a.spent));
}

export const daysInMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };

/** How much can be spent per day for the rest of the month, and whether spending is ahead of an even pace. Only meaningful for the month that contains `todayISO`. */
export function pace(totalLimit: number, totalSpent: number, todayISO: string) {
  const ym = monthOf(todayISO), dim = daysInMonth(ym), day = +todayISO.slice(8, 10);
  const daysLeft = dim - day + 1;
  const left = r2(totalLimit - totalSpent);
  const expected = r2((totalLimit * day) / dim);
  const projected = day > 0 ? r2((totalSpent / day) * dim) : 0;
  return {
    daysLeft, left, perDay: left > 0 ? r2(left / daysLeft) : 0, expected, projected,
    status: totalLimit <= 0 ? ('none' as const) : left < 0 ? ('over' as const) : totalSpent > expected * 1.1 ? ('ahead' as const) : ('on-track' as const),
  };
}

const prevMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };

/** Suggests limits from the average of up to the last `months` months before `ym` that have spending, rounded to the nearest 10. */
export function suggestLimits(txns: Txn[], ym: string, months = 3): Limits {
  const used: string[] = [];
  let cur = ym;
  for (let i = 0; i < 24 && used.length < months; i++) { cur = prevMonth(cur); if (monthSummary(txns, cur).spending > 0) used.push(cur); }
  if (used.length === 0) return {};
  const tot = new Map<string, number>();
  used.forEach((m) => monthSummary(txns, m).categories.forEach((c) => tot.set(c.name, (tot.get(c.name) ?? 0) + c.total)));
  const out: Limits = {};
  tot.forEach((v, k) => { const x = Math.round(v / used.length / 10) * 10; if (x > 0) out[k] = x; });
  return out;
}

/** Unused budget from the previous month that could be carried forward (never negative). */
export function carryOver(txns: Txn[], limits: Limits, ym: string): number {
  const prev = prevMonth(ym);
  if (monthSummary(txns, prev).count === 0) return 0; // nothing was logged, so "unused" would just mean "not tracked"
  const rows = budgetRows(txns, limits, prev).filter((r) => r.limit > 0);
  return r2(rows.reduce((s, r) => s + Math.max(0, r.left), 0));
}

export const totals = (rows: Row[]) => {
  const budgeted = rows.filter((r) => r.limit > 0);
  const limit = r2(budgeted.reduce((s, r) => s + r.limit, 0)), spent = r2(budgeted.reduce((s, r) => s + r.spent, 0));
  return { limit, spent, unbudgeted: r2(rows.filter((r) => r.status === 'unbudgeted').reduce((s, r) => s + r.spent, 0)), over: budgeted.filter((r) => r.status === 'over').length };
};
