/** Savings goals kept on this device: what you are saving for, what is put aside, and when you would get there at the current pace. */
export interface Deposit { date: string; amount: number; by?: string; reason?: string }
export interface Goal { id: string; name: string; target: number; deadline: string | null; monthly: number | null; deposits: Deposit[]; start: string }

const r2 = (n: number) => Math.round(n * 100) / 100;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(utc(s)).toISOString().slice(0, 10) === s;

export const saved = (g: Goal) => r2(g.deposits.reduce((s, d) => s + d.amount, 0));
export const remaining = (g: Goal) => Math.max(0, r2(g.target - saved(g)));
export const percent = (g: Goal) => (g.target > 0 ? Math.min(100, Math.round((saved(g) / g.target) * 100)) : 0);
export const isDone = (g: Goal) => g.target > 0 && saved(g) >= g.target;

/** Whole calendar months from one date to another, counting a part month as a full one. Never negative. */
export function monthsBetween(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.split('-').map(Number), [ty, tm, td] = toISO.split('-').map(Number);
  let m = (ty - fy) * 12 + (tm - fm);
  if (td > fd) m += 1;
  return Math.max(0, m);
}

/** What to put aside each month to reach the target by the deadline. Null with no deadline; 0 when already there. */
export function neededPerMonth(g: Goal, todayISO: string): number | null {
  if (!g.deadline) return null;
  if (remaining(g) === 0) return 0;
  const m = monthsBetween(todayISO, g.deadline);
  return m === 0 ? remaining(g) : Math.ceil((remaining(g) / m) * 100) / 100;
}

/** Months to finish at a steady monthly amount. Null when there is no positive monthly amount. */
export function monthsToFinish(g: Goal): number | null {
  if (remaining(g) === 0) return 0;
  return g.monthly && g.monthly > 0 ? Math.ceil(remaining(g) / g.monthly) : null;
}

export function addMonthsISO(dateISO: string, months: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const idx = y * 12 + (m - 1) + months, ny = Math.floor(idx / 12), nm = idx % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
export const finishDate = (g: Goal, todayISO: string): string | null => { const m = monthsToFinish(g); return m === null ? null : addMonthsISO(todayISO, m); };

export type Status = 'done' | 'on-track' | 'behind' | 'no-plan' | 'no-deadline';
/** On track means the planned monthly amount reaches the target by the deadline. */
export function statusOf(g: Goal, todayISO: string): Status {
  if (isDone(g)) return 'done';
  const need = neededPerMonth(g, todayISO);
  if (need === null) return g.monthly && g.monthly > 0 ? 'no-deadline' : 'no-plan';
  if (!g.monthly || g.monthly <= 0) return 'no-plan';
  return g.monthly >= need ? 'on-track' : 'behind';
}

export function addDeposit(g: Goal, date: string, amount: number): Goal {
  if (!(amount > 0) || !validDate(date)) return g;
  return { ...g, deposits: [...g.deposits, { date, amount: r2(amount) }] };
}
export const totalSaved = (list: Goal[]) => r2(list.reduce((s, g) => s + saved(g), 0));
export const totalTarget = (list: Goal[]) => r2(list.reduce((s, g) => s + g.target, 0));
/** Monthly amounts you have planned across goals that are not finished. */
export const plannedPerMonth = (list: Goal[]) => r2(list.filter((g) => !isDone(g) && !(g as { paused?: boolean }).paused).reduce((s, g) => s + (g.monthly ?? 0), 0));

// ---------------------------------------------------------------- upgrades
/** Optional fields kept on a goal: a priority (1 = first), an interest rate a year and a pause flag. */
export interface GoalExtras { priority?: number; ratePct?: number | null; paused?: boolean; photo?: string; archived?: boolean; changes?: { date: string; text: string }[] }
export type FullGoal = Goal & GoalExtras;

/** Hands out a lump sum to goals in priority order, filling each before moving on. Paused and finished goals are skipped. */
export function allocate(goals: FullGoal[], amount: number): { id: string; name: string; amount: number }[] {
  let left = Math.round(amount * 100);
  const out: { id: string; name: string; amount: number }[] = [];
  const order = [...goals].filter((g) => !g.paused && remaining(g) > 0).sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99) || a.name.localeCompare(b.name));
  for (const g of order) {
    if (left <= 0) break;
    const take = Math.min(left, Math.round(remaining(g) * 100));
    out.push({ id: g.id, name: g.name, amount: take / 100 });
    left -= take;
  }
  return out;
}

/** Months to reach the target with a monthly amount and an optional yearly interest rate, compounded monthly. Null when it never gets there within 100 years. */
export function monthsWithGrowth(current: number, target: number, monthly: number, ratePct = 0): number | null {
  if (current >= target) return 0;
  const r = ratePct > 0 ? ratePct / 100 / 12 : 0;
  let bal = current;
  for (let m = 1; m <= 1200; m++) {
    bal = bal * (1 + r) + monthly;
    if (bal >= target - 1e-9) return m;
  }
  return null;
}

/** Milestones passed: 25, 50, 75 and 100 percent. */
export const milestones = (g: Goal) => [25, 50, 75, 100].filter((m) => percent(g) >= m);
/** The milestone a deposit just crossed, if any, for a small celebration. */
export function crossed(before: Goal, after: Goal): number | null {
  const a = milestones(before), b = milestones(after);
  return b.length > a.length ? b[b.length - 1] : null;
}

/** An emergency fund target: average monthly spending over the last `months` full months in the money log, times `cover`. Null without enough data. */
export function emergencyTarget(txns: { date: string; kind: 'in' | 'out'; amount: number; category: string }[], todayISO: string, cover = 6, months = 3): number | null {
  const ym = todayISO.slice(0, 7);
  const [y, m] = ym.split('-').map(Number);
  const wanted: string[] = [];
  for (let k = 1; k <= months; k++) { const idx = y * 12 + (m - 1) - k; wanted.push(`${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`); }
  const byMonth = new Map<string, number>(wanted.map((w) => [w, 0]));
  const seen = new Set<string>();
  for (const t of txns) {
    const k = t.date.slice(0, 7);
    if (!byMonth.has(k)) continue;
    seen.add(k);
    if (t.kind === 'out' && t.category !== 'Savings') byMonth.set(k, byMonth.get(k)! + t.amount);
  }
  if (seen.size === 0) return null;
  const avg = [...byMonth.entries()].filter(([k]) => seen.has(k)).reduce((s, [, v]) => s + v, 0) / seen.size;
  return Math.round(avg * cover);
}
