/** Reports built from the Money log: year in review, trends, comparisons, date ranges, merchants and simple forecasts. */
import { monthSummary, tagsOf, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;
const MS = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function shiftYm(ym: string, n: number) {
  const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}
export const lastMonths = (endYm: string, n: number) => Array.from({ length: n }, (_, k) => shiftYm(endYm, k - n + 1));
const daysInMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };

/** The shop or payee from a note: tags, numbers and words after a dash or colon dropped, first two words kept. */
export function merchantOf(note: string): string {
  const s = note.replace(/#[\p{L}\p{N}_-]+/gu, '').split(/\s[-–:|]\s|[(,]/)[0].replace(/\d+/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  return s.split(' ').slice(0, 2).join(' ');
}

export function yearInReview(txns: Txn[], year: string) {
  const mine = txns.filter((t) => t.date.startsWith(year));
  if (!mine.length) return null;
  const out = mine.filter((t) => t.kind === 'out'), inc = mine.filter((t) => t.kind === 'in');
  const income = r2(inc.reduce((a, t) => a + t.amount, 0)), spending = r2(out.reduce((a, t) => a + t.amount, 0));
  const months = lastMonths(`${year}-12`, 12).map((ym) => ({ ym, spent: monthSummary(txns, ym).spending })).filter((m) => m.spent > 0);
  const cats = new Map<string, number>(); out.forEach((t) => cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount));
  const merch = new Map<string, number>(); out.forEach((t) => { const k = merchantOf(t.note); if (k) merch.set(k, (merch.get(k) ?? 0) + t.amount); });
  const wd = new Map<number, number>(); out.forEach((t) => { const d = new Date(utc(t.date)).getUTCDay(); wd.set(d, (wd.get(d) ?? 0) + t.amount); });
  const spendDays = new Set(out.map((t) => t.date));
  const first = mine.map((t) => t.date).sort()[0], last = mine.map((t) => t.date).sort().at(-1)!;
  const span = Math.round((utc(last) - utc(first)) / MS) + 1;
  const top = <K,>(m: Map<K, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  const biggest = [...out].sort((a, b) => b.amount - a.amount)[0];
  return {
    year, income, spending, saved: r2(income - spending), ratePct: income > 0 ? Math.round(((income - spending) / income) * 100) : null, entries: mine.length,
    biggestMonth: months.length ? [...months].sort((a, b) => b.spent - a.spent)[0] : null,
    quietestMonth: months.length ? [...months].sort((a, b) => a.spent - b.spent)[0] : null,
    topCategory: cats.size ? { name: top(cats)[0], total: r2(top(cats)[1]) } : null,
    topMerchant: merch.size ? { name: top(merch)[0], total: r2(top(merch)[1]) } : null,
    busiestWeekday: wd.size ? WEEKDAYS[top(wd)[0]] : null,
    biggestSpend: biggest ? { note: biggest.note, amount: biggest.amount, date: biggest.date } : null,
    noSpendDays: Math.max(0, span - spendDays.size),
  };
}

/** Monthly totals for the top categories over n months. */
export function categoryTrend(txns: Txn[], endYm: string, n = 12, top = 5) {
  const months = lastMonths(endYm, n);
  const sums = months.map((ym) => monthSummary(txns, ym));
  const tot = new Map<string, number>(); sums.forEach((s) => s.categories.forEach((c) => tot.set(c.name, (tot.get(c.name) ?? 0) + c.total)));
  const names = [...tot.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k]) => k);
  return { months, series: names.map((name) => ({ name, values: sums.map((s) => s.categories.find((c) => c.name === name)?.total ?? 0) })) };
}
export function savingsRateTrend(txns: Txn[], endYm: string, n = 12) {
  return lastMonths(endYm, n).map((ym) => { const s = monthSummary(txns, ym); return { ym, income: s.income, spending: s.spending, ratePct: s.income > 0 ? Math.round(s.savingsRatePct) : null }; });
}
export function avgDailyByMonth(txns: Txn[], endYm: string, n = 12) {
  return lastMonths(endYm, n).map((ym) => ({ ym, perDay: r2(monthSummary(txns, ym).spending / daysInMonth(ym)) }));
}

export function inRange(txns: Txn[], from: string, to: string) { return txns.filter((t) => t.date >= from && t.date <= to); }
/** Totals for any date range, with categories, income sources, tags and merchants. */
export function rangeReport(txns: Txn[], from: string, to: string) {
  const m = inRange(txns, from, to);
  const group = (list: Txn[], key: (t: Txn) => string[]) => { const g = new Map<string, number>(); list.forEach((t) => key(t).forEach((k) => g.set(k, (g.get(k) ?? 0) + t.amount))); return [...g.entries()].map(([name, total]) => ({ name, total: r2(total) })).sort((a, b) => b.total - a.total); };
  const out = m.filter((t) => t.kind === 'out'), inc = m.filter((t) => t.kind === 'in');
  const income = r2(inc.reduce((a, t) => a + t.amount, 0)), spending = r2(out.reduce((a, t) => a + t.amount, 0));
  const days = from && to && to >= from ? Math.round((utc(to) - utc(from)) / MS) + 1 : 0;
  return {
    income, spending, saved: r2(income - spending), perDay: days ? r2(spending / days) : 0, days,
    categories: group(out, (t) => [t.category]).map((c) => ({ ...c, pctOfIncome: income > 0 ? Math.round((c.total / income) * 100) : null })),
    sources: group(inc, (t) => [t.category]), tags: group(out, (t) => tagsOf(t.note)), merchants: group(out, (t) => { const k = merchantOf(t.note); return k ? [k] : []; }),
  };
}
const yearRange = (y: string) => [`${y}-01-01`, `${y}-12-31`] as const;
const monthRange = (ym: string) => [`${ym}-01`, `${ym}-${String(daysInMonth(ym)).padStart(2, '0')}`] as const;

/** Side by side by category, biggest change first. Works for two months or two years. */
export function compare(txns: Txn[], a: string, b: string) {
  const ra = a.length === 4 ? yearRange(a) : monthRange(a), rb = b.length === 4 ? yearRange(b) : monthRange(b);
  const A = rangeReport(txns, ra[0], ra[1]), B = rangeReport(txns, rb[0], rb[1]);
  const names = [...new Set([...A.categories.map((c) => c.name), ...B.categories.map((c) => c.name)])];
  const rows = names.map((name) => { const x = A.categories.find((c) => c.name === name)?.total ?? 0, y = B.categories.find((c) => c.name === name)?.total ?? 0; return { name, a: x, b: y, change: r2(y - x), pct: x > 0 ? Math.round(((y - x) / x) * 100) : null }; })
    .sort((p, q) => Math.abs(q.change) - Math.abs(p.change));
  return { a: { income: A.income, spending: A.spending, saved: A.saved }, b: { income: B.income, spending: B.spending, saved: B.saved }, rows };
}

/** Average spend on a weekend day against a weekday, over a range. */
export function weekendVsWeekday(txns: Txn[], from: string, to: string) {
  let we = 0, wd = 0, weDays = 0, wdDays = 0;
  for (let t = utc(from); t <= utc(to); t += MS) { const d = new Date(t).getUTCDay(); if (d === 0 || d === 6) weDays++; else wdDays++; }
  for (const t of inRange(txns, from, to)) if (t.kind === 'out') { const d = new Date(utc(t.date)).getUTCDay(); if (d === 0 || d === 6) we += t.amount; else wd += t.amount; }
  return { weekendPerDay: weDays ? r2(we / weDays) : 0, weekdayPerDay: wdDays ? r2(wd / wdDays) : 0 };
}

/** Categories that changed most this month against the average of the 3 before. */
export function biggestChanges(txns: Txn[], ym: string, minAmount = 500) {
  const now = monthSummary(txns, ym), prev = [1, 2, 3].map((k) => monthSummary(txns, shiftYm(ym, -k)));
  const names = new Set([...now.categories.map((c) => c.name), ...prev.flatMap((p) => p.categories.map((c) => c.name))]);
  return [...names].map((name) => {
    const cur = now.categories.find((c) => c.name === name)?.total ?? 0;
    const avg = r2(prev.reduce((a, p) => a + (p.categories.find((c) => c.name === name)?.total ?? 0), 0) / 3);
    return { name, now: cur, avg, change: r2(cur - avg), pct: avg > 0 ? Math.round(((cur - avg) / avg) * 100) : null };
  }).filter((x) => Math.abs(x.change) >= minAmount && (x.pct === null || Math.abs(x.pct) >= 30)).sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
}

/** Next month's spending per category: the average of the last n months that had any. */
export function forecastNext(txns: Txn[], endYm: string, n = 6) {
  const sums = lastMonths(endYm, n).map((ym) => monthSummary(txns, ym)).filter((s) => s.spending > 0);
  if (!sums.length) return null;
  const tot = new Map<string, number>(); sums.forEach((s) => s.categories.forEach((c) => tot.set(c.name, (tot.get(c.name) ?? 0) + c.total)));
  const categories = [...tot.entries()].map(([name, total]) => ({ name, total: r2(total / sums.length) })).sort((a, b) => b.total - a.total);
  return { months: sums.length, total: r2(categories.reduce((a, c) => a + c.total, 0)), categories };
}

/** Day-by-day balance from today: income on its day each month, bills on their dates, steady daily spending. Lowest day flagged. */
export function cashForecast(o: { start: number; todayISO: string; days: number; incomeDay: number | null; income: number; perDay: number; bills: { due: string; amount: number }[] }) {
  const pts: { date: string; balance: number }[] = [];
  let bal = o.start;
  for (let k = 0; k < o.days; k++) {
    const date = iso(utc(o.todayISO) + k * MS);
    if (k > 0 && o.incomeDay && +date.slice(8, 10) === Math.min(o.incomeDay, daysInMonth(date.slice(0, 7)))) bal += o.income;
    for (const b of o.bills) if (b.due === date) bal -= b.amount;
    if (k > 0) bal -= o.perDay;
    pts.push({ date, balance: r2(bal) });
  }
  const low = pts.reduce((m, p) => (p.balance < m.balance ? p : m), pts[0]);
  return { points: pts, lowest: low, goesNegative: pts.some((p) => p.balance < 0) };
}

/** A plain-text report for any range, for sharing or printing. */
export function rangeText(r: ReturnType<typeof rangeReport>, label: string, fmt: (n: number) => string, detailed: boolean) {
  const lines = [`Money report — ${label}`, '', `In: ${fmt(r.income)}   Out: ${fmt(r.spending)}   Saved: ${fmt(r.saved)}`, `Average spend a day: ${fmt(r.perDay)}`, '', 'Where it went:'];
  r.categories.slice(0, detailed ? 20 : 5).forEach((c) => lines.push(`- ${c.name}: ${fmt(c.total)}${c.pctOfIncome !== null ? ` (${c.pctOfIncome}% of income)` : ''}`));
  if (detailed && r.merchants.length) { lines.push('', 'Top places:'); r.merchants.slice(0, 10).forEach((m) => lines.push(`- ${m.name}: ${fmt(m.total)}`)); }
  if (detailed && r.tags.length) { lines.push('', 'Tags:'); r.tags.slice(0, 10).forEach((m) => lines.push(`- #${m.name}: ${fmt(m.total)}`)); }
  return lines.join('\n');
}
