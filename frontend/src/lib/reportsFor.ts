import { monthOf, monthSummary, type Txn } from './ledger';

const r0 = (n: number) => Math.round(n);

/** Months strictly before `ym`, newest first, that have at least one entry; at most `n`. */
export function lastMonths(txns: Txn[], ym: string, n: number): string[] {
  return [...new Set(txns.map((t) => monthOf(t.date)))].filter((m) => m < ym).sort().reverse().slice(0, n);
}

/** Average monthly income and savings over the last `n` months that have data (for a bank loan or a rental form). */
export function incomeSummary(txns: Txn[], ym: string, n = 6) {
  const months = lastMonths(txns, ym, n);
  if (!months.length) return { months: 0, avgIncome: 0, avgSpending: 0, avgSaved: 0, lowest: 0, highest: 0, list: [] as { ym: string; income: number }[] };
  const rows = months.map((m) => ({ ym: m, ...monthSummary(txns, m) }));
  const avg = (f: (r: (typeof rows)[number]) => number) => r0(rows.reduce((s, r) => s + f(r), 0) / rows.length);
  const incomes = rows.map((r) => r.income);
  return { months: rows.length, avgIncome: avg((r) => r.income), avgSpending: avg((r) => r.spending), avgSaved: avg((r) => r.saved), lowest: Math.min(...incomes), highest: Math.max(...incomes), list: rows.map((r) => ({ ym: r.ym, income: r.income })).reverse() };
}

/** Plain text a bank, landlord or visa office can read. Says clearly that it is the person's own record. */
export function incomeLetter(s: ReturnType<typeof incomeSummary>, fmt: (v: number) => string, name = ''): string {
  if (!s.months) return 'Not enough entries yet. Add at least one full month of income to the Money log.';
  const lines = [
    `Income summary${name ? ` for ${name}` : ''}`,
    `Based on ${s.months} month${s.months === 1 ? '' : 's'} of my own records.`,
    `Average monthly income: ${fmt(s.avgIncome)}`,
    `Average monthly spending: ${fmt(s.avgSpending)}`,
    `Average monthly saving: ${fmt(s.avgSaved)}`,
    `Lowest month: ${fmt(s.lowest)}. Highest month: ${fmt(s.highest)}.`,
    '',
    ...s.list.map((m) => `${m.ym}: ${fmt(m.income)}`),
    '',
    'This is a self-kept record, not a bank statement. Attach statements or payslips as proof.',
  ];
  return lines.join('\n');
}

/** Compare any two months: income, spending, saved, and each category's change. */
export function compareMonths(txns: Txn[], a: string, b: string) {
  const A = monthSummary(txns, a); const B = monthSummary(txns, b);
  const names = [...new Set([...A.categories.map((c) => c.name), ...B.categories.map((c) => c.name)])];
  const cats = names.map((name) => {
    const x = A.categories.find((c) => c.name === name)?.total ?? 0; const y = B.categories.find((c) => c.name === name)?.total ?? 0;
    return { name, a: x, b: y, change: y - x };
  }).sort((p, q) => Math.abs(q.change) - Math.abs(p.change));
  return { a: A, b: B, cats, incomeChange: B.income - A.income, spendingChange: B.spending - A.spending, savedChange: B.saved - A.saved };
}

/** Savings rate for each month, oldest first, last `n`. */
export function savingsRateTrend(txns: Txn[], n = 12) {
  const months = [...new Set(txns.map((t) => monthOf(t.date)))].sort().slice(-n);
  return months.map((m) => { const s = monthSummary(txns, m); return { ym: m, ratePct: Math.round(s.savingsRatePct) }; });
}

/** Round to a friendly step, or hide, for sharing. Returns a formatter. */
export function shareFormatter(mode: 'exact' | 'round' | 'hide', fmt: (v: number) => string): (v: number) => string {
  if (mode === 'hide') return () => '••••';
  if (mode === 'round') return (v) => fmt(Math.abs(v) >= 100000 ? Math.round(v / 10000) * 10000 : Math.abs(v) >= 10000 ? Math.round(v / 1000) * 1000 : Math.round(v / 100) * 100);
  return fmt;
}

/** One plain paragraph for the top of a report. */
export function plainSummary(txns: Txn[], ym: string, fmt: (v: number) => string): string {
  const s = monthSummary(txns, ym);
  if (!s.count) return 'There are no entries for this month yet.';
  const top = s.categories[0];
  const verdict = s.saved > 0 ? `You kept ${fmt(s.saved)} (${Math.round(s.savingsRatePct)}% of what came in).` : s.saved < 0 ? `You spent ${fmt(-s.saved)} more than came in.` : 'You spent exactly what came in.';
  return `You received ${fmt(s.income)} and spent ${fmt(s.spending)}. ${verdict}${top ? ` The biggest category was ${top.name} at ${fmt(top.total)}.` : ''}`;
}
