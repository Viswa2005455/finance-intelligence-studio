import { describe, expect, it } from 'vitest';
import type { Invoice } from './invoices';
import { docHtml, roundOff, yearEndCsv } from './invoicePlus';

const inv: Invoice = { id: '1', customer: 'Asha & Co', ref: 'INV-1', issued: '2026-06-01', due: '2026-06-15', amount: 1180, payments: [{ date: '2026-06-02', amount: 100 }], lines: [{ desc: 'Work', qty: 1, rate: 1000, taxPct: 18 }] };
const o = { kind: 'Invoice' as const, from: 'Me', bank: 'Bank 123', terms: 'Pay in 15 days', upi: 'me@upi', logo: '', roundOffOn: true, wordsOn: true, advance: 80 };
describe('invoicePlus', () => {
  it('rounds off', () => { expect(roundOff(1180.4)).toEqual({ rounded: 1180, adjustment: -0.4 }); expect(roundOff(10).adjustment).toBe(0); });
  it('builds a page with advance, bank, terms and words', () => {
    const h = docHtml(inv, o, (n) => `₹${n}`);
    expect(h).toContain('Asha &amp; Co'); expect(h).toContain('Advance received'); expect(h).toContain('Bank 123'); expect(h).toContain('Pay in 15 days'); expect(h).toContain('Balance due'); expect(h).toContain('Amount in words');
  });
  it('marks proforma and quotation honestly', () => { expect(docHtml(inv, { ...o, kind: 'Proforma invoice' }, String)).toContain('not a tax invoice'); expect(docHtml(inv, { ...o, kind: 'Quotation' }, String)).toContain('Quoted amount'); });
  it('lists a financial year only', () => { const c = yearEndCsv([inv, { ...inv, id: '2', ref: 'OLD', issued: '2025-01-01' }], 2026); expect(c).toContain('INV-1'); expect(c).not.toContain('OLD'); });
});
