/** Gentle money habits: a logging streak you can pause, a monthly review ritual, your own rules, a wishlist with a waiting period and the cost of things in hours of work. */
import type { Txn } from './ledger';

const MS = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Days in a row, ending today or yesterday, with something logged. Paused days (holiday, illness) never break it. */
export function loggingStreak(txns: Txn[], todayISO: string, paused: { from: string; to: string }[] = []) {
  const logged = new Set(txns.map((t) => t.date));
  const isPaused = (d: string) => paused.some((p) => d >= p.from && d <= p.to);
  let day = utc(todayISO), n = 0;
  if (!logged.has(iso(day)) && !isPaused(iso(day))) day -= MS; // today is still open
  for (let k = 0; k < 730; k++, day -= MS) {
    const d = iso(day);
    if (logged.has(d)) n++;
    else if (!isPaused(d)) break;
  }
  return n;
}

export const REVIEW_QUESTIONS = [
  'What did I spend on that I was glad about?',
  'What did I spend on that I would skip next time?',
  'Did any bill or payment catch me by surprise?',
  'What is one small thing I will do differently next month?',
  'What am I proud of with money this month?',
];
export interface Review { month: string; answers: string[]; note: string }
export const reviewDone = (r: Review | undefined) => !!r && r.answers.filter((a) => a.trim()).length >= 3;
export const upsertReview = (list: Review[], r: Review) => [...list.filter((x) => x.month !== r.month), r].sort((a, b) => b.month.localeCompare(a.month));

export interface WishItem { id: string; name: string; price: number; added: string; bought?: boolean; dropped?: boolean }
export const WAIT_DAYS = 30;
/** Days left before an item may be bought without a second thought. */
export function waitLeft(w: WishItem, todayISO: string, wait = WAIT_DAYS) { return Math.max(0, wait - Math.round((utc(todayISO) - utc(w.added)) / MS)); }
export const wishlistTotal = (l: WishItem[]) => Math.round(l.filter((w) => !w.bought && !w.dropped).reduce((s, w) => s + w.price, 0) * 100) / 100;
/** What you decided not to buy, in money. */
export const savedByWaiting = (l: WishItem[]) => Math.round(l.filter((w) => w.dropped).reduce((s, w) => s + w.price, 0) * 100) / 100;

/** Hours of work a price costs, from take-home pay for a month and hours worked in it. */
export function hoursOfWork(price: number, monthlyTakeHome: number, hoursPerMonth: number) {
  if (monthlyTakeHome <= 0 || hoursPerMonth <= 0) return null;
  const rate = monthlyTakeHome / hoursPerMonth;
  const hours = price / rate;
  return { rate: Math.round(rate * 100) / 100, hours: r1(hours), days: r1(hours / 8) };
}

export interface YearGoal { id: string; year: string; text: string; done: boolean }
export const yearProgress = (l: YearGoal[], year: string) => { const mine = l.filter((g) => g.year === year); return { total: mine.length, done: mine.filter((g) => g.done).length }; };
