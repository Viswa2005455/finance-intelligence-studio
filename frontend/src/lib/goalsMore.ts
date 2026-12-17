/** More for savings goals: templates, inflation, withdrawals, family contributions, history, round-ups, ideas to cut and CSV. */
import { isDone, monthsBetween, saved, type Goal } from './goals';
import { monthOf, monthSummary, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;

export const GOAL_TEMPLATES: { name: string; target: number; years: number; note: string }[] = [
  { name: 'Emergency fund', target: 0, years: 1, note: 'Six months of your spending. Fill the target from your Money log.' },
  { name: 'Wedding', target: 800000, years: 2, note: 'Change the amount to your own plan.' },
  { name: 'Home down payment', target: 1500000, years: 5, note: 'Often 10–20% of the home price.' },
  { name: 'Child education', target: 2000000, years: 12, note: 'Far off, so inflation matters. Use the inflation option.' },
  { name: 'Car', target: 300000, years: 3, note: 'A down payment or the full price.' },
  { name: 'New phone or laptop', target: 60000, years: 1, note: '' },
  { name: 'Holiday', target: 80000, years: 1, note: '' },
];

/** A target grown by inflation until the deadline. */
export function inflated(target: number, ratePct: number, fromISO: string, toISO: string): number {
  if (!(ratePct > 0)) return target;
  const years = monthsBetween(fromISO, toISO) / 12;
  return Math.round(target * (1 + ratePct / 100) ** years);
}

/** Takes money out of a goal with a reason. Refuses more than is saved. */
export function withdraw(g: Goal, date: string, amount: number, reason: string): Goal {
  if (!(amount > 0) || amount > saved(g)) return g;
  return { ...g, deposits: [...g.deposits, { date, amount: -r2(amount), reason: reason.trim() || 'Taken out' }] };
}
export const withdrawn = (g: Goal) => r2(-g.deposits.filter((d) => d.amount < 0).reduce((a, d) => a + d.amount, 0));

/** Who put how much into a goal. Deposits without a name count as "Me". */
export function contributions(g: Goal) {
  const m = new Map<string, number>();
  for (const d of g.deposits) if (d.amount > 0) { const k = d.by?.trim() || 'Me'; m.set(k, r2((m.get(k) ?? 0) + d.amount)); }
  return [...m.entries()].map(([by, amount]) => ({ by, amount })).sort((a, b) => b.amount - a.amount);
}

/** Saved total at the end of each month from the start, for a timeline. */
export function timeline(g: Goal, todayISO: string) {
  const ds = [...g.deposits].sort((a, b) => a.date.localeCompare(b.date));
  const first = (ds[0]?.date ?? g.start).slice(0, 7), last = todayISO.slice(0, 7);
  const out: { ym: string; saved: number }[] = [];
  let [y, m] = first.split('-').map(Number);
  let guard = 0;
  while (guard++ < 240) {
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    out.push({ ym, saved: r2(ds.filter((d) => d.date.slice(0, 7) <= ym).reduce((a, d) => a + d.amount, 0)) });
    if (ym >= last) break;
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}

/** Changes the name or target and keeps a note of the change. */
export function retarget(g: Goal & { changes?: { date: string; text: string }[] }, date: string, name: string, target: number) {
  if (!name.trim() || !(target > 0)) return g;
  const texts: string[] = [];
  if (name.trim() !== g.name) texts.push(`Renamed from “${g.name}”`);
  if (target !== g.target) texts.push(`Target ${g.target} → ${target}`);
  if (!texts.length) return g;
  return { ...g, name: name.trim(), target, changes: [...(g.changes ?? []), { date, text: texts.join('; ') }] };
}

/** Spare change if every money-out entry this month were rounded up to the next `step`. */
export function roundUps(txns: Txn[], ym: string, step = 10) {
  return r2(txns.filter((t) => t.kind === 'out' && monthOf(t.date) === ym).reduce((a, t) => a + (Math.ceil(t.amount / step) * step - t.amount), 0));
}

/** Last month's biggest flexible categories, as ideas to cut to finish sooner. */
export function cutIdeas(txns: Txn[], ym: string, fixed: string[] = ['Rent', 'Bills', 'Health', 'Education', 'Savings']) {
  const [y, m] = ym.split('-').map(Number);
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
  return monthSummary(txns, prev).categories.filter((c) => !fixed.includes(c.name)).slice(0, 3).map((c) => ({ category: c.name, total: c.total, tenPct: r2(c.total * 0.1) }));
}

/** Goals that have no deposit yet this month but have a monthly plan. */
export const missedThisMonth = (goals: (Goal & { paused?: boolean })[], todayISO: string) =>
  goals.filter((g) => !g.paused && !isDone(g) && (g.monthly ?? 0) > 0 && !g.deposits.some((d) => d.amount > 0 && monthOf(d.date) === monthOf(todayISO)));

/** Suggests putting an emergency fund first when one exists and is not done. */
export function priorityHint(goals: (Goal & { priority?: number })[]): string | null {
  const ef = goals.find((g) => /emergency/i.test(g.name) && !isDone(g));
  if (!ef) return goals.length > 1 && !goals.some((g) => /emergency/i.test(g.name)) ? 'Most people build an emergency fund before other goals. Consider adding one.' : null;
  const first = [...goals].filter((g) => !isDone(g)).sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))[0];
  return first && first.id !== ef.id ? `Consider giving “${ef.name}” priority 1 so it fills first.` : null;
}

const q = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export function goalCsv(g: Goal): string {
  return ['date,amount,by,reason', ...[...g.deposits].sort((a, b) => a.date.localeCompare(b.date)).map((d) => [d.date, d.amount, q(d.by ?? ''), q(d.reason ?? '')].join(','))].join('\n');
}
