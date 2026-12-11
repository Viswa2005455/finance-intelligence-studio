/** A year-end folder of tax-related spending kept on this device. Limits are typed by you, nothing here knows tax law. */
export interface Item { id: string; date: string; category: string; amount: number; note: string; receipt: boolean }

export const CATEGORIES = ['Insurance premium', 'Medical', 'Education', 'Donation', 'Retirement saving', 'Home loan interest', 'Rent', 'Business expense', 'Other'] as const;

const r2 = (n: number) => Math.round(n * 100) / 100;
export const validDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) === s;
};

/** The year an item belongs to, named by the year it starts in. With a start month of 4 (April), 2026-02-10 belongs to year 2025. */
export function yearOf(date: string, startMonth: number): number {
  const y = +date.slice(0, 4), m = +date.slice(5, 7);
  return m >= startMonth ? y : y - 1;
}
export function yearLabel(start: number, startMonth: number): string {
  return startMonth === 1 ? String(start) : `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}
export function yearsPresent(items: Item[], startMonth: number): number[] {
  return [...new Set(items.map((i) => yearOf(i.date, startMonth)))].sort((a, b) => b - a);
}
export const inYear = (items: Item[], year: number, startMonth: number) => items.filter((i) => yearOf(i.date, startMonth) === year);

export interface CatRow { category: string; total: number; count: number; noReceipt: number; limit: number | null; room: number | null; over: number }
/** Totals per category. `limits` are amounts you typed; `room` is what is left under a limit and `over` what exceeds it. */
export function byCategory(items: Item[], limits: Record<string, number | null | undefined> = {}): CatRow[] {
  const m = new Map<string, CatRow>();
  for (const i of items) {
    const row = m.get(i.category) ?? { category: i.category, total: 0, count: 0, noReceipt: 0, limit: null, room: null, over: 0 };
    row.total = r2(row.total + i.amount); row.count += 1; if (!i.receipt) row.noReceipt += 1;
    m.set(i.category, row);
  }
  for (const [cat, lim] of Object.entries(limits)) {
    if (lim == null || !(lim > 0)) continue;
    const row = m.get(cat) ?? { category: cat, total: 0, count: 0, noReceipt: 0, limit: null, room: null, over: 0 };
    m.set(cat, row);
  }
  for (const row of m.values()) {
    const lim = limits[row.category];
    if (lim != null && lim > 0) { row.limit = lim; row.room = r2(Math.max(0, lim - row.total)); row.over = r2(Math.max(0, row.total - lim)); }
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
}

export const total = (items: Item[]) => r2(items.reduce((s, i) => s + i.amount, 0));
export const missingReceipts = (items: Item[]) => items.filter((i) => !i.receipt);

/** Share of the year's amount that has a receipt, as a percentage. 100 when there is nothing to prove. */
export function receiptCoverage(items: Item[]): number {
  const t = total(items);
  if (t === 0) return 100;
  return Math.round((total(items.filter((i) => i.receipt)) / t) * 100);
}

/** Spend that counts toward a limit but is not capped, for the "claimed so far" figure: the lesser of total and limit per capped category, everything else in full. */
export function countedTotal(rows: CatRow[]): number {
  return r2(rows.reduce((s, r) => s + (r.limit != null ? Math.min(r.total, r.limit) : r.total), 0));
}

export function toCsv(items: Item[]): string {
  const q = (s: string | number) => { const t = String(s); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const rows = [['date', 'category', 'amount', 'note', 'receipt kept'].join(',')];
  for (const i of [...items].sort((a, b) => a.date.localeCompare(b.date))) rows.push([i.date, i.category, i.amount, i.note, i.receipt ? 'yes' : 'no'].map(q).join(','));
  return rows.join('\r\n');
}

/** A plain list to hand to an accountant. */
export function summaryText(items: Item[], label: string, fmt: (n: number) => string, limits: Record<string, number | null | undefined> = {}): string {
  const rows = byCategory(items, limits);
  const lines = [`Tax folder, year ${label}`, `${items.length} entries, total ${fmt(total(items))}`, ''];
  for (const r of rows) lines.push(`${r.category}: ${fmt(r.total)} (${r.count} entr${r.count === 1 ? 'y' : 'ies'})${r.limit != null ? `, limit ${fmt(r.limit)}${r.over > 0 ? `, ${fmt(r.over)} over` : `, ${fmt(r.room ?? 0)} left`}` : ''}`);
  const miss = missingReceipts(items).length;
  lines.push('', miss === 0 ? 'Every entry has a receipt.' : `${miss} entr${miss === 1 ? 'y has' : 'ies have'} no receipt kept.`);
  return lines.join('\n');
}

// ---------------------------------------------------------------- upgrades
export type Limits = Record<string, number | null | undefined>;
/** Limits for one year. Falls back to the single set used before limits were kept per year. */
export const limitsFor = (byYear: Record<string, Limits>, year: number, legacy: Limits = {}): Limits => byYear[String(year)] ?? legacy;
/** Copies one year's limits to another, leaving any limits already typed for the target year alone. */
export function copyLimits(byYear: Record<string, Limits>, from: number, to: number, legacy: Limits = {}): Record<string, Limits> {
  const src = limitsFor(byYear, from, legacy), dst = byYear[String(to)] ?? {};
  const merged: Limits = { ...src };
  for (const [k, v] of Object.entries(dst)) if (v != null && v > 0) merged[k] = v;
  return { ...byYear, [String(to)]: merged };
}

export interface Instalment { date: string; cumPct: number }
/** Pay-by dates and the share of the year's tax due by each, as month-day and cumulative percent. You can change these. */
export const DEFAULT_SCHEDULE: { md: string; cumPct: number }[] = [{ md: '06-15', cumPct: 15 }, { md: '09-15', cumPct: 45 }, { md: '12-15', cumPct: 75 }, { md: '03-15', cumPct: 100 }];
/** What to pay at each date so that the cumulative share is met, after what you have already paid. Dates fall inside the tax year. */
export function instalmentPlan(totalTax: number, paidSoFar: number, schedule: { md: string; cumPct: number }[], year: number, startMonth: number) {
  let paid = Math.max(0, paidSoFar);
  return schedule.map((s) => {
    const m = +s.md.slice(0, 2);
    const y = m >= startMonth ? year : year + 1;
    const dueBy = Math.round(totalTax * Math.min(100, Math.max(0, s.cumPct))) / 100;
    const pay = Math.max(0, Math.round((dueBy - paid) * 100) / 100);
    paid = Math.max(paid, dueBy);
    return { date: `${y}-${s.md}`, cumPct: s.cumPct, dueBy, pay };
  });
}

/** Totals by type for two years side by side, with the change. */
export function compareYears(thisYear: Item[], lastYear: Item[]) {
  const a = new Map(byCategory(thisYear).map((r) => [r.category, r.total]));
  const b = new Map(byCategory(lastYear).map((r) => [r.category, r.total]));
  const cats = [...new Set([...a.keys(), ...b.keys()])];
  return cats.map((c) => ({ category: c, now: a.get(c) ?? 0, before: b.get(c) ?? 0, change: r2((a.get(c) ?? 0) - (b.get(c) ?? 0)) }))
    .sort((x, y) => Math.abs(y.change) - Math.abs(x.change) || x.category.localeCompare(y.category));
}

export const DEFAULT_CHECKLIST = [
  'Salary or income certificates', 'Bank interest statements', 'Insurance premium receipts', 'Medical bills and prescriptions',
  'Donation receipts', 'Rent receipts or agreement', 'Home loan interest certificate', 'Education fee receipts',
  'Investment statements', 'Last year\'s return or assessment',
];
