/** Cash envelopes: a monthly amount per envelope, spends taken out of it, extra top-ups, and a warning when it runs low. */
export interface Envelope { id: string; name: string; monthly: number }
export interface EnvEntry { id: string; envId: string; date: string; amount: number; kind: 'spend' | 'topup'; note: string }
export type Level = 'ok' | 'low' | 'empty' | 'over';
export interface EnvStatus { envelope: Envelope; allotted: number; spent: number; left: number; level: Level; pctLeft: number }

const inMonth = (e: EnvEntry, ym: string) => e.date.slice(0, 7) === ym;
export function status(env: Envelope, entries: EnvEntry[], ym: string): EnvStatus {
  const mine = entries.filter((e) => e.envId === env.id && inMonth(e, ym));
  const top = mine.filter((e) => e.kind === 'topup').reduce((a, e) => a + e.amount, 0);
  const spent = mine.filter((e) => e.kind === 'spend').reduce((a, e) => a + e.amount, 0);
  const allotted = env.monthly + top;
  const left = Math.round((allotted - spent) * 100) / 100;
  const pctLeft = allotted > 0 ? Math.round((left / allotted) * 100) : 0;
  const level: Level = left < 0 ? 'over' : left === 0 ? 'empty' : pctLeft <= 20 ? 'low' : 'ok';
  return { envelope: env, allotted, spent, left, level, pctLeft };
}
export const statuses = (envs: Envelope[], entries: EnvEntry[], ym: string) => envs.map((e) => status(e, entries, ym));
export const totalCash = (s: EnvStatus[]) => s.reduce((a, x) => a + x.left, 0);
/** A plain sentence for the level. */
export function say(s: EnvStatus, fmt: (n: number) => string): string {
  if (s.level === 'over') return `Spent ${fmt(-s.left)} more than this envelope held.`;
  if (s.level === 'empty') return 'Nothing left in this envelope.';
  if (s.level === 'low') return `Running low: ${fmt(s.left)} left.`;
  return `${fmt(s.left)} left.`;
}
