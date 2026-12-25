/** A trip budget: spending tagged #yourtag inside the trip dates, against a total, with a daily limit for what is left. */
import type { Txn } from './ledger';

export interface Trip { id: string; name: string; tag: string; start: string; end: string; budget: number }
const MS = 86400000;
const day = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const cleanTag = (s: string) => s.trim().replace(/^#/, '').toLowerCase().replace(/[^a-z0-9_-]+/g, '');
export const daysBetween = (a: string, b: string) => Math.round((day(b) - day(a)) / MS);

export interface TripStatus {
  spent: number; left: number; dayCount: number; dayNumber: number | null; daysLeft: number;
  spentToday: number; dailyLimit: number | null; perDay: number | null; projected: number | null; over: boolean; state: 'upcoming' | 'on' | 'over-dates';
  byDay: { date: string; spent: number }[];
}
export function tripStatus(t: Trip, txns: Txn[], todayISO: string): TripStatus {
  const h = `#${cleanTag(t.tag)}`;
  const mine = txns.filter((x) => x.kind === 'out' && x.date >= t.start && x.date <= t.end && x.note.toLowerCase().split(/\s+/).includes(h));
  const spent = mine.reduce((a, x) => a + x.amount, 0);
  const dayCount = Math.max(1, daysBetween(t.start, t.end) + 1);
  const state = todayISO < t.start ? 'upcoming' : todayISO > t.end ? 'over-dates' : 'on';
  const dayNumber = state === 'on' ? daysBetween(t.start, todayISO) + 1 : null;
  const daysLeft = state === 'upcoming' ? dayCount : state === 'over-dates' ? 0 : dayCount - (dayNumber ?? 0) + 1;
  const left = t.budget - spent;
  const spentToday = mine.filter((x) => x.date === todayISO).reduce((a, x) => a + x.amount, 0);
  const elapsed = state === 'on' ? dayNumber! : state === 'over-dates' ? dayCount : 0;
  const perDay = elapsed > 0 ? spent / elapsed : null;
  const by = new Map<string, number>();
  mine.forEach((x) => by.set(x.date, (by.get(x.date) ?? 0) + x.amount));
  return {
    spent, left, dayCount, dayNumber, daysLeft, spentToday,
    dailyLimit: daysLeft > 0 ? Math.max(0, Math.round((left + (state === 'on' ? spentToday : 0)) / daysLeft)) : null,
    perDay: perDay === null ? null : Math.round(perDay),
    projected: perDay === null ? null : Math.round(perDay * dayCount),
    over: left < 0, state,
    byDay: [...by].sort(([a], [b]) => a.localeCompare(b)).map(([date, s]) => ({ date, spent: s })),
  };
}
