/** Invoice extras: line items with discounts and tax, numbering, quotes, credit notes, customers, statements, payment links, time tracking and job profit. */
import { balance, creditTotal, type Credit, type Invoice, type Line } from './invoices';
import { tagsOf, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;

export const lineNet = (l: Line) => r2(l.qty * l.rate * (1 - (l.discountPct ?? 0) / 100));
export const lineTax = (l: Line) => r2(lineNet(l) * (l.taxPct ?? 0) / 100);
/** Totals for line items, with tax grouped by rate. */
export function lineTotals(lines: Line[]) {
  const ok = lines.filter((l) => l.qty > 0 && l.rate >= 0);
  const gross = r2(ok.reduce((a, l) => a + l.qty * l.rate, 0));
  const sub = r2(ok.reduce((a, l) => a + lineNet(l), 0));
  const byRate = new Map<number, number>();
  for (const l of ok) if ((l.taxPct ?? 0) > 0) byRate.set(l.taxPct!, r2((byRate.get(l.taxPct!) ?? 0) + lineTax(l)));
  const tax = r2([...byRate.values()].reduce((a, b) => a + b, 0));
  return { gross, discount: r2(gross - sub), sub, tax, total: r2(sub + tax), byRate: [...byRate.entries()].sort((a, b) => a[0] - b[0]).map(([rate, amount]) => ({ rate, amount })) };
}

/** The next number in a series like INV-2026-001, counting only numbers already used with that prefix and year. */
export function nextNumber(refs: string[], prefix: string, year: number): string {
  const head = `${prefix}-${year}-`;
  const used = refs.filter((r) => r.startsWith(head)).map((r) => parseInt(r.slice(head.length), 10)).filter((n) => Number.isFinite(n));
  return `${head}${String((used.length ? Math.max(...used) : 0) + 1).padStart(3, '0')}`;
}

/** Turns a quote into an invoice dated today with its own due date and number. */
export function quoteToInvoice(q: Invoice, todayISO: string, dueISO: string, ref: string, id: string): Invoice {
  return { ...q, id, ref, issued: todayISO, due: dueISO, payments: [], credits: [], writeOff: undefined };
}

/** A credit note lowers what is owed, up to the balance. */
export function addCredit(i: Invoice, c: Credit): Invoice {
  const amount = r2(Math.min(c.amount, balance(i)));
  if (!(amount > 0)) return i;
  return { ...i, credits: [...(i.credits ?? []), { ...c, amount, reason: c.reason.trim() || 'Credit note' }] };
}

export interface Customer { name: string; phone: string; email: string; address: string; termsDays: number | null; language?: string }
export const findCustomer = (list: Customer[], name: string) => list.find((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase()) ?? null;

/** Statement of account for one customer between two dates: invoices, payments and credits with a running balance. */
export function statement(list: Invoice[], customer: string, fromISO: string, toISO: string) {
  const mine = list.filter((i) => i.customer.trim().toLowerCase() === customer.trim().toLowerCase());
  const owedBefore = r2(mine.reduce((a, i) => a + (i.issued < fromISO ? i.amount : 0) - i.payments.filter((p) => p.date < fromISO).reduce((x, p) => x + p.amount, 0) - (i.credits ?? []).filter((c) => c.date < fromISO).reduce((x, c) => x + c.amount, 0), 0));
  const rows: { date: string; text: string; debit: number; credit: number; balance: number }[] = [];
  const ev: { date: string; text: string; debit: number; credit: number }[] = [];
  for (const i of mine) {
    if (i.issued >= fromISO && i.issued <= toISO) ev.push({ date: i.issued, text: `Invoice ${i.ref || ''}`.trim(), debit: i.amount, credit: 0 });
    for (const p of i.payments) if (p.date >= fromISO && p.date <= toISO) ev.push({ date: p.date, text: `Payment${i.ref ? ` for ${i.ref}` : ''}`, debit: 0, credit: p.amount });
    for (const c of i.credits ?? []) if (c.date >= fromISO && c.date <= toISO) ev.push({ date: c.date, text: `Credit note: ${c.reason}`, debit: 0, credit: c.amount });
  }
  ev.sort((a, b) => a.date.localeCompare(b.date) || b.debit - a.debit);
  let bal = owedBefore;
  for (const e of ev) { bal = r2(bal + e.debit - e.credit); rows.push({ ...e, balance: bal }); }
  return { opening: owedBefore, rows, closing: bal };
}

/** A WhatsApp link with the message filled in. The phone keeps digits only; a 10-digit number gets India's 91 in front. */
export function whatsappLink(phone: string, text: string): string {
  let d = phone.replace(/\D/g, '');
  if (d.length === 10) d = `91${d}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(text)}`;
}
/** A UPI payment link a phone can open in a payment app. Only the UPI ID you type is used. */
export function upiLink(vpa: string, payee: string, amount: number, note: string): string | null {
  if (!/^[\w.-]{2,}@[\w.-]{2,}$/.test(vpa.trim())) return null;
  const p = new URLSearchParams({ pa: vpa.trim(), pn: payee.trim() || 'Payee', am: amount.toFixed(2), cu: 'INR', tn: note.slice(0, 50) });
  return `upi://pay?${p.toString()}`;
}

// ------------------------------------------------ time tracking and jobs
export interface TimeEntry { id: string; date: string; client: string; project: string; hours: number; rate: number; billed?: string }
export const unbilled = (list: TimeEntry[], client: string) => list.filter((t) => !t.billed && t.client.trim().toLowerCase() === client.trim().toLowerCase());
export function timeLines(entries: TimeEntry[]): Line[] {
  const m = new Map<string, Line>();
  for (const e of entries) {
    const k = `${e.project}|${e.rate}`;
    const c = m.get(k) ?? { desc: `${e.project || 'Work'} (hours)`, qty: 0, rate: e.rate };
    c.qty = r2(c.qty + e.hours); m.set(k, c);
  }
  return [...m.values()];
}
/** Hours used this month against hours paid for in a retainer. */
export function retainer(entries: TimeEntry[], client: string, ym: string, hoursPaid: number) {
  const used = r2(entries.filter((e) => e.client.trim().toLowerCase() === client.trim().toLowerCase() && e.date.slice(0, 7) === ym).reduce((a, e) => a + e.hours, 0));
  return { used, paid: hoursPaid, left: r2(hoursPaid - used), over: used > hoursPaid };
}
/** Billed to a client vs Money log spending tagged with the client's name (e.g. #asha). */
export function jobProfit(list: Invoice[], txns: Txn[], client: string) {
  const tag = client.trim().toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, '');
  const billed = r2(list.filter((i) => i.customer.trim().toLowerCase() === client.trim().toLowerCase()).reduce((a, i) => a + i.amount - creditTotal(i), 0));
  const costs = r2(txns.filter((t) => t.kind === 'out' && tagsOf(t.note).includes(tag)).reduce((a, t) => a + t.amount, 0));
  return { tag, billed, costs, profit: r2(billed - costs) };
}
