/** Invoices you have sent and who still owes you, kept on this device. Amounts are typed figures, nothing is fetched. */
export interface Payment { date: string; amount: number }
/** `writeOff` is an amount you have given up on collecting. `repeat` makes a copy each month when this one is marked paid. */
export interface Line { desc: string; qty: number; rate: number; discountPct?: number; taxPct?: number }
export interface Credit { date: string; amount: number; reason: string }
export interface Invoice { id: string; customer: string; ref: string; issued: string; due: string; amount: number; payments: Payment[]; writeOff?: number; repeat?: 'monthly'; lines?: Line[]; credits?: Credit[]; project?: string }

const MS = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(utc(s)) === s;
export const diffDays = (a: string, b: string) => Math.round((utc(b) - utc(a)) / MS);
/** Returns the date unchanged when the result would not be a real date (a mistyped number of days). */
export const addDays = (d: string, n: number) => { const t = utc(d) + n * MS; return Math.abs(t) <= 8.64e15 ? iso(t) : d; };
const r2 = (n: number) => Math.round(n * 100) / 100;

export const paidTotal = (i: Invoice) => r2(i.payments.reduce((s, p) => s + p.amount, 0));
/** What is still owed. Never below zero, even if someone overpays. */
export const creditTotal = (i: Invoice) => r2((i.credits ?? []).reduce((s, c) => s + c.amount, 0));
export const balance = (i: Invoice) => Math.max(0, r2(i.amount - paidTotal(i) - (i.writeOff ?? 0) - creditTotal(i)));
export const isSettled = (i: Invoice) => balance(i) === 0;

export type State = 'settled' | 'overdue' | 'due-soon' | 'open';
export function stateOf(i: Invoice, todayISO: string, soonDays = 7): State {
  if (isSettled(i)) return 'settled';
  const d = diffDays(todayISO, i.due);
  return d < 0 ? 'overdue' : d <= soonDays ? 'due-soon' : 'open';
}
export const daysOverdue = (i: Invoice, todayISO: string) => (isSettled(i) ? 0 : Math.max(0, diffDays(i.due, todayISO)));

/** Records a payment. Returns the invoice unchanged for a non-positive amount or a bad date. */
export function addPayment(i: Invoice, date: string, amount: number): Invoice {
  if (!(amount > 0) || !validDate(date)) return i;
  return { ...i, payments: [...i.payments, { date, amount: r2(amount) }] };
}

export const BUCKETS = ['Not yet due', '1 to 30 days', '31 to 60 days', '61 to 90 days', 'Over 90 days'] as const;
const bucketOf = (late: number) => (late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4);

/** How much is owed in each lateness bucket, counted from the due date. */
export function ageing(list: Invoice[], todayISO: string): { label: string; total: number; count: number }[] {
  const out = BUCKETS.map((label) => ({ label, total: 0, count: 0 }));
  for (const i of list) {
    const b = balance(i);
    if (b === 0) continue;
    const k = bucketOf(diffDays(i.due, todayISO));
    out[k].total = r2(out[k].total + b);
    out[k].count += 1;
  }
  return out;
}

export const totalOutstanding = (list: Invoice[]) => r2(list.reduce((s, i) => s + balance(i), 0));
export const totalOverdue = (list: Invoice[], todayISO: string) => r2(list.filter((i) => stateOf(i, todayISO) === 'overdue').reduce((s, i) => s + balance(i), 0));

/** Who owes the most, with their oldest overdue days. */
export function byCustomer(list: Invoice[], todayISO: string) {
  const m = new Map<string, { customer: string; owed: number; oldest: number; count: number }>();
  for (const i of list) {
    const b = balance(i);
    if (b === 0) continue;
    const key = i.customer.trim().toLowerCase();
    const cur = m.get(key) ?? { customer: i.customer.trim(), owed: 0, oldest: 0, count: 0 };
    cur.owed = r2(cur.owed + b);
    cur.oldest = Math.max(cur.oldest, daysOverdue(i, todayISO));
    cur.count += 1;
    m.set(key, cur);
  }
  return [...m.values()].sort((a, b) => b.owed - a.owed || a.customer.localeCompare(b.customer));
}

/** Average days between issuing an invoice and the last payment that settled it (settled invoices only). */
export function averageDaysToPay(list: Invoice[]): number | null {
  const days: number[] = [];
  for (const i of list) {
    if (!isSettled(i) || i.payments.length === 0) continue;
    const last = i.payments.reduce((a, p) => (p.date > a ? p.date : a), i.payments[0].date);
    days.push(diffDays(i.issued, last));
  }
  return days.length ? Math.round(days.reduce((s, d) => s + d, 0) / days.length) : null;
}

export type Tone = 'friendly' | 'firm';
/** A short message to send a customer. The tone is firmer once the invoice is well past due. */
export function reminderText(i: Invoice, todayISO: string, fmt: (n: number) => string, tone: Tone = 'friendly'): string {
  const owed = fmt(balance(i)), late = daysOverdue(i, todayISO);
  const ref = i.ref.trim() ? ` ${i.ref.trim()}` : '';
  const partial = paidTotal(i) > 0 ? ` (after the ${fmt(paidTotal(i))} already received)` : '';
  if (isSettled(i)) return `Hello ${i.customer}, invoice${ref} is fully paid. Thank you.`;
  if (late === 0) return `Hello ${i.customer}, a quick note that invoice${ref} for ${owed}${partial} is due on ${i.due}. Please let me know if you need anything from me. Thank you.`;
  if (tone === 'friendly') return `Hello ${i.customer}, a gentle reminder that invoice${ref} for ${owed}${partial} was due on ${i.due} and is now ${late} day${late === 1 ? '' : 's'} overdue. If you have already paid, please ignore this and send me the payment details. Thank you.`;
  return `Hello ${i.customer}, invoice${ref} for ${owed}${partial} was due on ${i.due} and is now ${late} day${late === 1 ? '' : 's'} overdue. Please arrange payment within 7 days, or contact me today if there is a problem with it.`;
}

/** Invoices as CSV for a spreadsheet. Fields with commas or quotes are quoted. */
export function toCsv(list: Invoice[], todayISO: string): string {
  const q = (s: string | number) => { const t = String(s); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const rows = [['customer', 'reference', 'issued', 'due', 'amount', 'paid', 'balance', 'status'].join(',')];
  for (const i of list) rows.push([i.customer, i.ref, i.issued, i.due, i.amount, paidTotal(i), balance(i), stateOf(i, todayISO)].map(q).join(','));
  return rows.join('\r\n');
}

// ---------------------------------------------------------------- upgrades
/** Simple interest on what is owed: rate a year, for the days late. Rounded to the cent. */
export function lateFee(owed: number, annualPct: number, days: number): number {
  if (!(owed > 0) || !(annualPct > 0) || !(days > 0)) return 0;
  return r2(owed * (annualPct / 100) * (days / 365));
}

/** Gives up on what is left. The invoice then counts as settled. */
export const writeOffRest = (i: Invoice): Invoice => ({ ...i, writeOff: r2((i.writeOff ?? 0) + balance(i)) });
export const writtenOffTotal = (list: Invoice[]) => r2(list.reduce((s, i) => s + (i.writeOff ?? 0), 0));

const addMonth = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  const idx = y * 12 + m, ny = Math.floor(idx / 12), nm = idx % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(day, last)).padStart(2, '0')}`;
};
/** Next month's copy of a repeating invoice, with a fresh number if the old one ended in digits. */
export function nextRepeat(i: Invoice, id: string): Invoice {
  const ref = i.ref.replace(/(\d+)(?!.*\d)/, (d) => String(Number(d) + 1).padStart(d.length, '0'));
  return { id, customer: i.customer, ref, issued: addMonth(i.issued), due: addMonth(i.due), amount: i.amount, payments: [], repeat: 'monthly' };
}

/** How late each customer usually pays, from invoices they settled in full (negative means early). */
export function customerHabits(list: Invoice[]) {
  const m = new Map<string, { customer: string; days: number[] }>();
  for (const i of list) {
    if (i.payments.length === 0 || paidTotal(i) < i.amount) continue;
    const last = i.payments.reduce((a, p) => (p.date > a ? p.date : a), i.payments[0].date);
    const k = i.customer.trim().toLowerCase();
    const cur = m.get(k) ?? { customer: i.customer.trim(), days: [] };
    cur.days.push(diffDays(i.due, last));
    m.set(k, cur);
  }
  return [...m.values()].map((c) => ({ customer: c.customer, invoices: c.days.length, avgLate: Math.round(c.days.reduce((a, b) => a + b, 0) / c.days.length) }))
    .sort((a, b) => b.avgLate - a.avgLate || a.customer.localeCompare(b.customer));
}

/** Money still to come, by week from today. Anything already overdue is counted in the first week. */
export function expectedByWeek(list: Invoice[], todayISO: string, weeks = 8): { start: string; total: number }[] {
  const out = Array.from({ length: weeks }, (_, k) => ({ start: addDays(todayISO, k * 7), total: 0 }));
  for (const i of list) {
    const b = balance(i);
    if (b === 0) continue;
    const k = Math.max(0, Math.floor(diffDays(todayISO, i.due) / 7));
    if (k < weeks) out[k].total = r2(out[k].total + b);
  }
  return out;
}

/** One message covering every open invoice for a customer. */
export function groupedReminder(list: Invoice[], customer: string, todayISO: string, fmt: (n: number) => string): string {
  const open = list.filter((i) => i.customer.trim().toLowerCase() === customer.trim().toLowerCase() && balance(i) > 0).sort((a, b) => a.due.localeCompare(b.due));
  if (open.length === 0) return `Hello ${customer}, everything is paid. Thank you.`;
  const lines = open.map((i) => { const late = daysOverdue(i, todayISO); return `- ${i.ref || 'Invoice'} dated ${i.issued}: ${fmt(balance(i))}${late ? `, ${late} day${late === 1 ? '' : 's'} overdue` : `, due ${i.due}`}`; });
  const total = r2(open.reduce((s, i) => s + balance(i), 0));
  return [`Hello ${customer}, here is what is open on your account:`, ...lines, `Total: ${fmt(total)}.`, 'Please let me know when I can expect payment. Thank you.'].join('\n');
}

const escHtml = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** A plain printable page for one invoice. `from` is your own name and details as you typed them. */
export function printHtml(i: Invoice, from: string, fmt: (n: number) => string): string {
  const rows = [['Invoice', i.ref || '-'], ['Date', i.issued], ['Due', i.due], ['Amount', fmt(i.amount)], ['Paid so far', fmt(paidTotal(i))], ['Balance due', fmt(balance(i))]];
  return `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${escHtml(i.ref)}</title><style>body{font-family:system-ui,sans-serif;max-width:640px;margin:40px auto;padding:0 16px;color:#111}h1{font-size:22px}table{border-collapse:collapse;width:100%;margin-top:16px}td{border-bottom:1px solid #ddd;padding:8px}td:last-child{text-align:right}pre{font:inherit;white-space:pre-wrap}.n{color:#666;font-size:12px;margin-top:32px}</style></head><body>`
    + `<h1>Invoice</h1><pre>${escHtml(from || '')}</pre><p><strong>Bill to:</strong> ${escHtml(i.customer)}</p><table>${rows.map(([a, b]) => `<tr><td>${escHtml(a)}</td><td>${escHtml(b)}</td></tr>`).join('')}</table>`
    + `<p class="n">This is a simple statement of an amount owed. It is not a tax invoice.</p></body></html>`;
}
