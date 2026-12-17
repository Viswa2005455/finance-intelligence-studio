import { rupeesInWords } from './entryTools';
import { balance, paidTotal, type Invoice } from './invoices';
import { lineNet, lineTax } from './invoiceMore';

const r2 = (n: number) => Math.round(n * 100) / 100;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

export type DocKind = 'Invoice' | 'Proforma invoice' | 'Quotation' | 'Credit note';
/** Round to the nearest rupee and say how much was added or taken off. */
export function roundOff(amount: number) { const rounded = Math.round(amount); return { rounded, adjustment: r2(rounded - amount) }; }

export interface DocOpts { kind: DocKind; from: string; bank: string; terms: string; upi: string; logo: string; roundOffOn: boolean; wordsOn: boolean; advance: number }
/** A clean A4 page with optional logo, bank block, terms, round-off, advance received and the amount in words. */
export function docHtml(i: Invoice, o: DocOpts, fmt: (n: number) => string): string {
  const lines = i.lines ?? [];
  const sub = r2(lines.reduce((s, l) => s + lineNet(l), 0)); const tax = r2(lines.reduce((s, l) => s + lineTax(l), 0));
  const base = lines.length ? r2(sub + tax) : i.amount;
  const ro = o.roundOffOn ? roundOff(base) : { rounded: base, adjustment: 0 };
  const due = Math.max(0, r2(ro.rounded - o.advance - paidTotal(i)));
  const rows = lines.map((l) => `<tr><td>${esc(l.desc)}</td><td class="n">${l.qty}</td><td class="n">${fmt(l.rate)}</td><td class="n">${l.taxPct ?? 0}%</td><td class="n">${fmt(lineNet(l) + lineTax(l))}</td></tr>`).join('');
  const sum: [string, string][] = [['Subtotal', fmt(sub || base)], ...(tax ? [['Tax', fmt(tax)] as [string, string]] : []), ...(ro.adjustment ? [['Round-off', fmt(ro.adjustment)] as [string, string]] : []), ['Total', fmt(ro.rounded)], ...(o.advance ? [['Advance received', `-${fmt(o.advance)}`] as [string, string]] : []), ...(paidTotal(i) ? [['Paid so far', `-${fmt(paidTotal(i))}`] as [string, string]] : []), [o.kind === 'Quotation' ? 'Quoted amount' : 'Balance due', fmt(o.kind === 'Quotation' ? ro.rounded : due)]];
  const words = o.wordsOn ? `<p>Amount in words: ${esc(rupeesInWords(o.kind === 'Quotation' ? ro.rounded : due))}</p>` : '';
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(o.kind)} ${esc(i.ref)}</title><style>@page{size:A4;margin:16mm}body{font-family:system-ui,sans-serif;max-width:720px;margin:0 auto;color:#111}h1{font-size:22px;margin:0}table{border-collapse:collapse;width:100%;margin:12px 0}td,th{border:1px solid #bbb;padding:6px;text-align:left}.n{text-align:right}.sum td{border:0}pre{font-family:inherit;white-space:pre-wrap}small{color:#444}</style></head><body>`
    + `${o.logo ? `<img src="${esc(o.logo)}" alt="Logo" style="max-height:60px">` : ''}<h1>${esc(o.kind)}</h1><pre>${esc(o.from)}</pre><p><strong>To:</strong> ${esc(i.customer)}<br>No. ${esc(i.ref || '-')} · Date ${esc(i.issued)} · Due ${esc(i.due)}</p>`
    + (rows ? `<table><tr><th>Item</th><th class="n">Qty</th><th class="n">Rate</th><th class="n">Tax</th><th class="n">Amount</th></tr>${rows}</table>` : '')
    + `<table class="sum">${sum.map(([a, b]) => `<tr><td class="n">${esc(a)}</td><td class="n">${esc(b)}</td></tr>`).join('')}</table>${words}`
    + (o.upi ? `<p>Pay by UPI: ${esc(o.upi)}</p>` : '') + (o.bank ? `<p><strong>Bank details</strong></p><pre>${esc(o.bank)}</pre>` : '') + (o.terms ? `<p><strong>Terms</strong></p><pre>${esc(o.terms)}</pre>` : '')
    + (o.kind === 'Proforma invoice' ? '<p><small>This is a proforma invoice, not a tax invoice.</small></p>' : '') + `</body></html>`;
}

/** Every invoice in a financial year as CSV for the accountant. */
export function yearEndCsv(list: Invoice[], fyStartYear: number): string {
  const from = `${fyStartYear}-04-01`; const to = `${fyStartYear + 1}-03-31`;
  const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const rows = list.filter((i) => i.issued >= from && i.issued <= to).sort((a, b) => a.issued.localeCompare(b.issued));
  return ['ref,date,customer,amount,paid,balance', ...rows.map((i) => [q(i.ref), i.issued, q(i.customer), i.amount, paidTotal(i), balance(i)].join(','))].join('\n');
}
