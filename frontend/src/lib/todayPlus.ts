import { diffDays, dueWithin, type Bill } from './bills';

const dow = (iso: string) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).getUTCDay();
const dim = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export interface Prompt { key: string; text: string; to: string }
/** Calendar prompts for today: weekly review, month start and end, year start, salary day. */
export function calendarPrompts(todayISO: string, salaryDay: number | null): Prompt[] {
  const y = +todayISO.slice(0, 4); const m = +todayISO.slice(5, 7); const d = +todayISO.slice(8, 10);
  const out: Prompt[] = [];
  if (dow(todayISO) === 0) out.push({ key: 'weekly', text: 'Sunday: take five minutes to look back at the week.', to: '/review' });
  if (d <= 3) out.push({ key: 'month-start', text: 'A new month: check your budget limits for this month.', to: '/budget-vs-actual' });
  if (d >= dim(y, m) - 1) out.push({ key: 'month-end', text: 'Month end: read your monthly report before it closes.', to: '/monthly-report' });
  if (m === 1 && d <= 15) out.push({ key: 'year-start', text: 'A new year: set or refresh your savings goals.', to: '/goals' });
  if (salaryDay && d === Math.min(salaryDay, dim(y, m))) out.push({ key: 'salary', text: 'Salary day: move your savings first, then spend.', to: '/goals' });
  return out;
}

export interface Festival { id: string; name: string; date: string; budget: number | null }
/** Festivals you added, coming up in the next `within` days, soonest first. */
export function festivalHeadsUp(list: Festival[], todayISO: string, within = 45) {
  return list.map((f) => ({ ...f, days: diffDays(todayISO, f.date) })).filter((f) => f.days >= 0 && f.days <= within).sort((a, b) => a.days - b.days);
}

/** One tip a day from a list, the same all day and changing tomorrow. */
export function dailyTip(tips: string[], todayISO: string): string {
  if (!tips.length) return '';
  const n = Math.floor(Date.UTC(+todayISO.slice(0, 4), +todayISO.slice(5, 7) - 1, +todayISO.slice(8, 10)) / 86400000);
  return tips[n % tips.length];
}

/** Bills falling due in the next 7 days with a total. */
export function next7Days(bills: Bill[], todayISO: string) {
  const list = bills.filter((b) => { const d = diffDays(todayISO, b.due); return d >= 0 && d <= 7; }).sort((a, b) => a.due.localeCompare(b.due));
  return { list, total: dueWithin(bills, todayISO, 7) };
}

/** Recent searches: newest first, no repeats, at most `max`. */
export function pushRecent(list: string[], q: string, max = 5): string[] {
  const t = q.trim(); if (t.length < 2) return list;
  return [t, ...list.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, max);
}

export interface PageRef { to: string; label: string; hint?: string }
/** Pages whose name or hint share words with what was typed, best first. For the "page not found" screen. */
export function suggestPages(typed: string, pages: PageRef[], n = 4): PageRef[] {
  const words = typed.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
  if (!words.length) return [];
  return pages.map((p) => { const hay = `${p.label} ${p.hint ?? ''} ${p.to}`.toLowerCase(); return { p, score: words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0) }; })
    .filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.p.label.localeCompare(b.p.label)).slice(0, n).map((x) => x.p);
}
