/** Tax helpers that work only on figures the user types. Rules change: every result says so and names what to check. */
import { monthOf, type Txn } from './ledger';
import type { Invoice } from './invoices';
import { lineTax } from './invoiceMore';

const r2 = (n: number) => Math.round(n * 100) / 100;
const r0 = (n: number) => Math.round(n);

/** Rules last checked by hand against official pages. Shown next to every result that uses them. */
export const RULES_CHECKED = '2026-07';
export const isStale = (todayISO: string, checked = RULES_CHECKED) => {
  const [y, m] = checked.split('-').map(Number), [ty, tm] = todayISO.split('-').map(Number);
  return (ty - y) * 12 + (tm - m) > 12;
};

/** India HRA exemption (old regime, yearly figures): the least of actual HRA, rent less 10% of salary, and 50% (metro) or 40% of salary. Salary = basic + DA. */
export function hraExemption(basicDa: number, hra: number, rent: number, metro: boolean) {
  const a = hra, b = Math.max(0, rent - 0.1 * basicDa), c = (metro ? 0.5 : 0.4) * basicDa;
  const exempt = r0(Math.max(0, Math.min(a, b, c)));
  const which = exempt === r0(a) ? 'the HRA you get' : exempt === r0(b) ? 'rent paid less 10% of salary' : `${metro ? 50 : 40}% of salary`;
  return { exempt, taxable: r0(Math.max(0, hra - exempt)), limits: { actual: r0(a), rentLess10: r0(b), pctSalary: r0(c) }, which };
}

/** A salary slip split into parts, with yearly totals. */
export function salarySlip(parts: { name: string; monthly: number }[]) {
  const ok = parts.filter((p) => p.name.trim() && p.monthly > 0);
  const monthly = r2(ok.reduce((a, p) => a + p.monthly, 0));
  return { monthly, yearly: r2(monthly * 12), parts: ok.map((p) => ({ ...p, yearly: r2(p.monthly * 12), share: monthly ? Math.round((p.monthly / monthly) * 100) : 0 })) };
}

/** Short or long term for listed shares and equity funds in India: long term after 12 months. Other assets differ, so they are flagged. */
export function holdingTerm(buyISO: string, sellISO: string, kind: 'equity' | 'other') {
  const [by, bm, bd] = buyISO.split('-').map(Number), [sy, sm, sd] = sellISO.split('-').map(Number);
  let months = (sy - by) * 12 + (sm - bm); if (sd < bd) months -= 1;
  if (kind === 'other') return { months, term: 'check' as const, note: 'Debt funds, gold, property and others have their own rules. Check the current rules.' };
  const long = months > 12 || (months === 12 && sd > bd);
  const note = long ? 'Long term: held more than 12 months.' : months === 12 && sd === bd ? 'Short term: exactly 12 months is not “more than 12 months”. A sale a day or more later is long term.' : 'Short term: held 12 months or less.';
  return { months, term: long ? 'long' as const : 'short' as const, note };
}
export function gain(buyPrice: number, sellPrice: number, units: number, costs = 0) {
  return r2((sellPrice - buyPrice) * units - costs);
}

/** TDS seen in your records vs what Form 26AS / AIS shows, per payer. */
export interface Tds { id: string; payer: string; deducted: number; credited: number | null }
export function tdsGaps(list: Tds[]) {
  return list.map((t) => ({ ...t, gap: t.credited === null ? null : r2(t.deducted - t.credited) })).filter((t) => t.gap === null || Math.abs(t.gap) >= 1);
}

/** Presumptive income for freelancers (44ADA: 50% of receipts) and small business (44AD: 6% of digital, 8% of cash receipts). An estimate only. */
export function presumptive(kind: 'profession' | 'business', receipts: number, cashReceipts = 0) {
  if (kind === 'profession') return { income: r0(receipts * 0.5), note: '50% of receipts are treated as income (section 44ADA). Limits apply; check the current turnover limit.' };
  const digital = Math.max(0, receipts - cashReceipts);
  return { income: r0(digital * 0.06 + cashReceipts * 0.08), note: '6% of digital and 8% of cash receipts are treated as income (section 44AD). Limits apply; check the current turnover limit.' };
}

/** GST collected on invoices issued in a month (from line items with a tax rate), less input tax you type. */
export function gstForMonth(list: Invoice[], ym: string, inputTax: number) {
  const out = r2(list.filter((i) => i.issued.slice(0, 7) === ym).reduce((a, i) => a + (i.lines ?? []).reduce((b, l) => b + lineTax(l), 0), 0));
  return { output: out, input: r2(inputTax), payable: r2(Math.max(0, out - inputTax)), carry: r2(Math.max(0, inputTax - out)) };
}

/** Money to set aside for tax from income logged in a month. */
export function setAside(txns: Txn[], ym: string, pct: number) {
  const income = r2(txns.filter((t) => t.kind === 'in' && monthOf(t.date) === ym).reduce((a, t) => a + t.amount, 0));
  return { income, aside: r2((income * Math.max(0, pct)) / 100) };
}

/** Monthly rent receipt texts for a range of months, from details the user types. */
export function rentReceipts(o: { tenant: string; landlord: string; address: string; rent: number; fromYm: string; toYm: string; landlordPan?: string }, fmt: (n: number) => string): string[] {
  const out: string[] = [];
  let [y, m] = o.fromYm.split('-').map(Number);
  const [ty, tm] = o.toYm.split('-').map(Number);
  let guard = 0;
  while ((y < ty || (y === ty && m <= tm)) && guard++ < 24) {
    const name = new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    out.push(`RENT RECEIPT — ${name}\n\nReceived ${fmt(o.rent)} from ${o.tenant} as rent for ${o.address} for the month of ${name}.\n\nLandlord: ${o.landlord}${o.landlordPan ? `\nLandlord PAN: ${o.landlordPan}` : ''}\n\nSignature: ____________________`);
    m++; if (m > 12) { m = 1; y++; }
  }
  return out;
}

/** The tax year's key dates for India (financial year April–March), with the year filled in. */
export function taxCalendar(fyStart: number) {
  const n = fyStart + 1;
  return [
    { date: `${fyStart}-06-15`, what: 'Advance tax: 15% of the year\'s tax' },
    { date: `${fyStart}-09-15`, what: 'Advance tax: 45% by now' },
    { date: `${fyStart}-12-15`, what: 'Advance tax: 75% by now' },
    { date: `${n}-01-31`, what: 'Usual time employers ask for investment proofs (check with yours)' },
    { date: `${n}-03-15`, what: 'Advance tax: 100% by now' },
    { date: `${n}-03-31`, what: 'Last day for this year\'s tax-saving payments' },
    { date: `${n}-06-15`, what: 'Form 16 usually issued by employers' },
    { date: `${n}-07-31`, what: 'Usual return filing date for most individuals (check if extended)' },
  ];
}

export const EXPLAINERS: { name: string; text: string }[] = [
  { name: 'Standard deduction', text: 'A flat amount taken off salary or pension income without any proof.' },
  { name: '80C', text: 'Old regime: up to ₹1.5 lakh for things like PF, PPF, ELSS funds, life insurance premiums, children\'s tuition fees and home loan principal.' },
  { name: '80D', text: 'Old regime: health insurance premiums for you and family, with a separate, higher limit for parents over 60.' },
  { name: '80G', text: 'Old regime: donations to approved charities. Keep the receipt with the charity\'s PAN.' },
  { name: '24(b)', text: 'Old regime: interest on a home loan for a house you live in, up to ₹2 lakh a year.' },
  { name: 'HRA', text: 'Old regime: part of the house rent allowance is tax free if you pay rent. The exempt part is the least of three figures.' },
  { name: '80CCD(1B)', text: 'Old regime: an extra ₹50,000 for your own NPS contributions, on top of 80C.' },
  { name: '80CCD(2)', text: 'Both regimes: your employer\'s NPS contribution, within a percentage of salary.' },
  { name: '87A rebate', text: 'A rebate that brings tax to zero below a certain income. The limit differs between regimes.' },
];

// ------------------------------------------------ a small ZIP writer (stored, no compression) for the year-end pack
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export function zip(files: { name: string; text: string }[]): Uint8Array {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const size = central.reduce((a, b) => a + b.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)];
  const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
  let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}
