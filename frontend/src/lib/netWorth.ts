/** Net worth tracked over time from monthly snapshots kept on this device. */
export interface Account { id: string; name: string; kind: 'asset' | 'debt'; balance: number }
export interface Snapshot { ym: string; assets: number; debts: number; net: number }
const r2 = (n: number) => Math.round(n * 100) / 100;

export function totals(accounts: Account[]) {
  const assets = r2(accounts.filter((a) => a.kind === 'asset').reduce((s, a) => s + Math.max(0, a.balance), 0));
  const debts = r2(accounts.filter((a) => a.kind === 'debt').reduce((s, a) => s + Math.max(0, a.balance), 0));
  return { assets, debts, net: r2(assets - debts), debtRatioPct: assets > 0 ? (debts / assets) * 100 : debts > 0 ? 100 : 0 };
}

/** Saves a snapshot for the month, replacing an earlier one for the same month. Result stays sorted by month. */
export function saveSnapshot(history: Snapshot[], ym: string, accounts: Account[]): Snapshot[] {
  const t = totals(accounts);
  return [...history.filter((h) => h.ym !== ym), { ym, assets: t.assets, debts: t.debts, net: t.net }].sort((a, b) => a.ym.localeCompare(b.ym));
}

const monthIndex = (ym: string) => { const [y, m] = ym.split('-').map(Number); return y * 12 + m; };

export function trend(history: Snapshot[]) {
  const h = [...history].sort((a, b) => a.ym.localeCompare(b.ym));
  if (h.length < 2) return { points: h, change: null as number | null, changePct: null as number | null, perMonth: null as number | null, months: 0 };
  const first = h[0], last = h[h.length - 1];
  const months = monthIndex(last.ym) - monthIndex(first.ym);
  const change = r2(last.net - first.net);
  return {
    points: h, change, months,
    changePct: first.net > 0 ? (change / first.net) * 100 : null, // a percentage of zero or a negative start is not meaningful
    perMonth: months > 0 ? r2(change / months) : null,
  };
}

/** Straight-line estimate: today's net worth plus the average monthly change so far. It is an illustration, not a forecast. */
export function project(history: Snapshot[], monthsAhead: number): number | null {
  const t = trend(history);
  if (t.perMonth === null || history.length === 0) return null;
  return r2(t.points[t.points.length - 1].net + t.perMonth * monthsAhead);
}

/** Months since the newest snapshot, to nudge for a new one. */
export function monthsSinceLast(history: Snapshot[], currentYm: string): number | null {
  if (history.length === 0) return null;
  return monthIndex(currentYm) - monthIndex(history.reduce((m, h) => (h.ym > m ? h.ym : m), history[0].ym));
}
