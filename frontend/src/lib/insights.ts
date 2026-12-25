import type { Txn } from './money';
import { joinThousands } from './thousands';

// ---------------------------------------------------------------- spending by day (calendar heatmap)
export interface DaySpend { date: string; total: number; count: number }

export function spendByDay(txns: Txn[]): DaySpend[] {
  const m = new Map<string, DaySpend>();
  for (const t of txns) {
    if (t.amount >= 0) continue;
    const d = m.get(t.date) ?? { date: t.date, total: 0, count: 0 };
    d.total += -t.amount; d.count += 1; m.set(t.date, d);
  }
  return [...m.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** 0 for no spending, then 1 to 4 by share of the busiest day. */
export function heatLevel(v: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (v <= 0 || max <= 0) return 0;
  const r = v / max;
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1;
}

/** Every date from the first to the last spending day, grouped into months of weeks (Monday first). */
export function calendarMonths(days: DaySpend[]) {
  if (!days.length) return [];
  const by = new Map(days.map((d) => [d.date, d]));
  const max = Math.max(...days.map((d) => d.total));
  const first = new Date(`${days[0].date.slice(0, 7)}-01T00:00:00Z`);
  const last = new Date(`${days[days.length - 1].date}T00:00:00Z`);
  const months: { label: string; weeks: ({ date: string; total: number; level: 0 | 1 | 2 | 3 | 4 } | null)[][] }[] = [];
  for (let d = new Date(first); d <= last; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    const y = d.getUTCFullYear(), mo = d.getUTCMonth();
    const len = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    const lead = (new Date(Date.UTC(y, mo, 1)).getUTCDay() + 6) % 7;
    const cells: (null | { date: string; total: number; level: 0 | 1 | 2 | 3 | 4 })[] = Array(lead).fill(null);
    for (let day = 1; day <= len; day++) {
      const date = `${y}-${String(mo + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const total = by.get(date)?.total ?? 0;
      cells.push({ date, total, level: heatLevel(total, max) });
    }
    while (cells.length % 7) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    months.push({ label: `${y}-${String(mo + 1).padStart(2, '0')}`, weeks });
  }
  return months;
}

// ---------------------------------------------------------------- where the money goes (flow chart data)
export function incomeFlows(txns: Txn[]) {
  const income = txns.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const by = new Map<string, number>();
  for (const t of txns) if (t.amount < 0) by.set(t.category, (by.get(t.category) ?? 0) - t.amount);
  const items = [...by.entries()].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  const spent = items.reduce((s, i) => s + i.amount, 0);
  return { income, items, spent, saved: income - spent };
}

// ---------------------------------------------------------------- unusual spending
export interface Unusual { kind: 'month' | 'payment'; category: string; label: string; amount: number; usual: number; times: number }

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** A category month well above its usual level, and single payments far above the usual payment in that category. */
export function unusualSpending(txns: Txn[]): Unusual[] {
  const out: Unusual[] = [];
  const spend = txns.filter((t) => t.amount < 0);
  const cats = [...new Set(spend.map((t) => t.category))];
  for (const cat of cats) {
    const rows = spend.filter((t) => t.category === cat);
    const perMonth = new Map<string, number>();
    for (const t of rows) perMonth.set(t.date.slice(0, 7), (perMonth.get(t.date.slice(0, 7)) ?? 0) - t.amount);
    if (perMonth.size >= 3) for (const [month, v] of perMonth) {
      const others = [...perMonth.entries()].filter(([k]) => k !== month).map(([, x]) => x);
      const usual = others.reduce((s, x) => s + x, 0) / others.length;
      if (usual > 0 && v >= usual * 1.5) out.push({ kind: 'month', category: cat, label: month, amount: v, usual, times: v / usual });
    }
    if (rows.length >= 4) {
      const amts = rows.map((t) => -t.amount);
      const med = median(amts);
      for (const t of rows) if (med > 0 && -t.amount >= med * 3) out.push({ kind: 'payment', category: cat, label: `${t.date} ${t.description}`, amount: -t.amount, usual: med, times: -t.amount / med });
    }
  }
  return out.sort((a, b) => b.amount - b.usual - (a.amount - a.usual));
}

// ---------------------------------------------------------------- profit waterfall
export interface Step { label: string; value: number; start: number; end: number; kind: 'total' | 'up' | 'down' }

/** From revenue down to profit after tax: each cost is a drop, and the running subtotals are totals. */
export function profitWaterfall(i: { revenue: number; cogs: number; opex: number; interest: number; tax: number; other?: number }): Step[] {
  const steps: Step[] = [{ label: 'Revenue', value: i.revenue, start: 0, end: i.revenue, kind: 'total' }];
  let run = i.revenue;
  const drop = (label: string, v: number) => { steps.push({ label, value: -v, start: run, end: run - v, kind: 'down' }); run -= v; };
  drop('Cost of sales', i.cogs);
  steps.push({ label: 'Gross profit', value: run, start: 0, end: run, kind: 'total' });
  drop('Running costs', i.opex);
  if (i.other) { steps.push({ label: i.other > 0 ? 'Other income' : 'Other costs', value: i.other, start: run, end: run + i.other, kind: i.other > 0 ? 'up' : 'down' }); run += i.other; }
  steps.push({ label: 'Operating profit', value: run, start: 0, end: run, kind: 'total' });
  drop('Interest', i.interest);
  drop('Tax', i.tax);
  steps.push({ label: 'Profit after tax', value: run, start: 0, end: run, kind: 'total' });
  return steps;
}

// ---------------------------------------------------------------- trend and forecast
export function linearForecast(values: number[], ahead: number) {
  const n = values.length;
  if (n < 2) return null;
  const xm = (n - 1) / 2;
  const ym = values.reduce((s, v) => s + v, 0) / n;
  let sxy = 0, sxx = 0;
  values.forEach((v, i) => { sxy += (i - xm) * (v - ym); sxx += (i - xm) ** 2; });
  const slope = sxy / sxx;
  const intercept = ym - slope * xm;
  const fit = values.map((_, i) => intercept + slope * i);
  const sd = Math.sqrt(values.reduce((s, v, i) => s + (v - fit[i]) ** 2, 0) / Math.max(1, n - 2));
  const next = Array.from({ length: ahead }, (_, k) => intercept + slope * (n + k));
  return { slope, intercept, fit, next, band: sd * 1.96 };
}

// ---------------------------------------------------------------- what changed most
export interface Change { name: string; before: number; after: number; change: number; pct: number | null }

export function parseChangeLines(text: string): { name: string; before: number; after: number }[] {
  const out: { name: string; before: number; after: number }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const p = joinThousands(line).split(/\t|;|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((x) => x.trim().replace(/^"|"$/g, ''));
    if (p.length < 3) continue;
    const num = (s: string) => Number(s.replace(/[₹$€£,\s]/g, ''));
    const before = num(p[p.length - 2]), after = num(p[p.length - 1]);
    if (Number.isFinite(before) && Number.isFinite(after) && p[p.length - 2] !== '' && p[p.length - 1] !== '') out.push({ name: p.slice(0, -2).join(', '), before, after });
  }
  return out;
}

export function topChanges(rows: { name: string; before: number; after: number }[], limit = 10): Change[] {
  return rows.map((r) => ({ ...r, change: r.after - r.before, pct: r.before !== 0 ? (r.after - r.before) / Math.abs(r.before) * 100 : null }))
    .filter((r) => r.change !== 0).sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, limit);
}
