/** Bills and due dates kept on this device, with an iCalendar export for a phone or desktop calendar. */
export type Freq = 'monthly' | 'quarterly' | 'yearly' | 'once';
export type Kind = 'bill' | 'subscription' | 'trial' | 'insurance' | 'warranty' | 'vehicle' | 'rent';
export interface Bill { id: string; name: string; amount: number; freq: Freq; due: string; autopay: boolean; anchor?: number; kind?: Kind; cancel?: boolean; variable?: boolean; note?: string; account?: string; people?: number; history?: { date: string; amount: number }[]; lastPaid?: string }

const MS = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(utc(s)) === s;
export const diffDays = (a: string, b: string) => Math.round((utc(b) - utc(a)) / MS);

/** Adds whole months, keeping the original day where the month has it and the last day where it does not. */
export function addMonths(dateISO: string, months: number, anchorDay?: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const day = anchorDay ?? d;
  const idx = y * 12 + (m - 1) + months;
  const ny = Math.floor(idx / 12), nm = idx % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
}
const STEP: Record<Freq, number> = { monthly: 1, quarterly: 3, yearly: 12, once: 0 };

/** The due date after this one. A one-off bill has none. `anchorDay` keeps a 31st-of-the-month bill on the 31st after a short month. */
export function nextDue(b: Pick<Bill, 'due' | 'freq'> & { anchor?: number }, anchorDay = b.anchor): string | null {
  return b.freq === 'once' ? null : addMonths(b.due, STEP[b.freq], anchorDay);
}

export type Status = 'overdue' | 'today' | 'soon' | 'later';
export function upcoming(bills: Bill[], todayISO: string, soonDays = 7) {
  return bills.map((b) => {
    const days = diffDays(todayISO, b.due);
    const status: Status = days < 0 ? 'overdue' : days === 0 ? 'today' : days <= soonDays ? 'soon' : 'later';
    return { ...b, days, status };
  }).sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
}

/** What each bill costs per month on average (one-off bills count as zero). */
export function monthlyCost(bills: Bill[]): number {
  const per: Record<Freq, number> = { monthly: 1, quarterly: 1 / 3, yearly: 1 / 12, once: 0 };
  return Math.round(bills.reduce((s, b) => s + b.amount * per[b.freq], 0) * 100) / 100;
}
export const dueWithin = (bills: Bill[], todayISO: string, days: number) =>
  Math.round(bills.filter((b) => { const d = diffDays(todayISO, b.due); return d >= 0 && d <= days; }).reduce((s, b) => s + b.amount, 0) * 100) / 100;

// ---------------------------------------------------------------- iCalendar
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const compact = (d: string) => d.replace(/-/g, '');
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = '', len = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (len + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; len = 0; }
    cur += ch; len += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}
const RRULE: Record<Freq, string | null> = { monthly: 'FREQ=MONTHLY', quarterly: 'FREQ=MONTHLY;INTERVAL=3', yearly: 'FREQ=YEARLY', once: null };

/** All-day events with a reminder the day before. Monthly and similar bills repeat. `fmt` formats the amount shown in the title. */
export function toIcs(bills: Bill[], now = new Date(), fmt: (n: number) => string = (n) => String(n)): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Finlight//Bills//EN', 'CALSCALE:GREGORIAN'];
  for (const b of bills) {
    if (!validDate(b.due)) continue;
    const end = iso(utc(b.due) + MS);
    L.push('BEGIN:VEVENT', `UID:${b.id}@finlight.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${compact(b.due)}`, `DTEND;VALUE=DATE:${compact(end)}`,
      `SUMMARY:${esc(`${b.name} due, ${fmt(b.amount)}${b.autopay ? ' (autopay)' : ''}`)}`);
    const rr = RRULE[b.freq];
    if (rr) L.push(`RRULE:${rr}`);
    L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(`${b.name} is due tomorrow`)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
