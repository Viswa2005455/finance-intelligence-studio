import { describe, expect, it } from 'vitest';
import { crc32, gain, gstForMonth, holdingTerm, hraExemption, isStale, presumptive, rentReceipts, salarySlip, setAside, taxCalendar, tdsGaps, zip } from './taxMore';
import type { Invoice } from './invoices';

describe('salary and HRA', () => {
  it('works out HRA exemption as the least of three', () => {
    expect(hraExemption(600000, 240000, 300000, true)).toMatchObject({ exempt: 240000, taxable: 0, which: 'the HRA you get' });
    expect(hraExemption(600000, 300000, 200000, true)).toMatchObject({ exempt: 140000, taxable: 160000, which: 'rent paid less 10% of salary' });
    expect(hraExemption(600000, 300000, 400000, false)).toMatchObject({ exempt: 240000, which: '40% of salary' });
    expect(hraExemption(600000, 100000, 10000, true).exempt).toBe(0);
  });
  it('splits a salary slip', () => {
    const s = salarySlip([{ name: 'Basic', monthly: 50000 }, { name: 'HRA', monthly: 20000 }, { name: 'Special', monthly: 30000 }, { name: '', monthly: 5 }]);
    expect(s.monthly).toBe(100000); expect(s.yearly).toBe(1200000); expect(s.parts.map((p) => p.share)).toEqual([50, 20, 30]);
  });
});

describe('gains and TDS', () => {
  it('classifies equity holdings by months held', () => {
    expect(holdingTerm('2025-03-10', '2026-03-10', 'equity').term).toBe('short');
    expect(holdingTerm('2025-03-10', '2026-03-11', 'equity').term).toBe('long');
    expect(holdingTerm('2025-03-10', '2026-03-09', 'equity').term).toBe('short');
    expect(holdingTerm('2020-01-01', '2026-01-01', 'other').term).toBe('check');
    expect(gain(100, 150, 10, 20)).toBe(480);
  });
  it('lists TDS that does not match', () => {
    expect(tdsGaps([{ id: 'a', payer: 'A', deducted: 1000, credited: 1000 }, { id: 'b', payer: 'B', deducted: 1000, credited: 600 }, { id: 'c', payer: 'C', deducted: 50, credited: null }]).map((t) => [t.payer, t.gap])).toEqual([['B', 400], ['C', null]]);
  });
});

describe('business estimates', () => {
  it('estimates presumptive income', () => {
    expect(presumptive('profession', 1000000).income).toBe(500000);
    expect(presumptive('business', 1000000, 200000).income).toBe(64000);
  });
  it('works out GST payable from invoice lines', () => {
    const l: Invoice[] = [{ id: 'a', customer: 'X', ref: '', issued: '2026-03-02', due: '', amount: 0, payments: [], lines: [{ desc: '', qty: 1, rate: 1000, taxPct: 18 }] }, { id: 'b', customer: 'X', ref: '', issued: '2026-04-02', due: '', amount: 0, payments: [], lines: [{ desc: '', qty: 1, rate: 1000, taxPct: 18 }] }];
    expect(gstForMonth(l, '2026-03', 50)).toEqual({ output: 180, input: 50, payable: 130, carry: 0 });
    expect(gstForMonth(l, '2026-03', 500).carry).toBe(320);
  });
  it('sets aside a share of income', () => {
    expect(setAside([{ id: '1', date: '2026-03-01', kind: 'in', amount: 50000, category: 'Salary', note: '' }, { id: '2', date: '2026-03-01', kind: 'out', amount: 9, category: 'x', note: '' }], '2026-03', 10)).toEqual({ income: 50000, aside: 5000 });
  });
});

describe('documents and dates', () => {
  it('writes one rent receipt a month', () => {
    const r = rentReceipts({ tenant: 'A', landlord: 'B', address: 'Flat 1', rent: 10000, fromYm: '2025-11', toYm: '2026-02', landlordPan: 'ABCDE1234F' }, (n) => `Rs ${n}`);
    expect(r.length).toBe(4); expect(r[0]).toContain('November 2025'); expect(r[3]).toContain('February 2026'); expect(r[0]).toContain('Rs 10000'); expect(r[0]).toContain('ABCDE1234F');
  });
  it('fills in the tax calendar', () => {
    const c = taxCalendar(2026);
    expect(c[0].date).toBe('2026-06-15'); expect(c.at(-1)!.date).toBe('2027-07-31');
  });
  it('warns when the rules were checked over a year ago', () => {
    expect(isStale('2027-08-01', '2026-07')).toBe(true); expect(isStale('2027-07-01', '2026-07')).toBe(false);
  });
  it('writes a valid stored zip', () => {
    expect(crc32(new TextEncoder().encode('hello'))).toBe(0x3610a686);
    const z = zip([{ name: 'a.csv', text: 'x,y' }, { name: 'b.txt', text: 'hi' }]);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(z.length - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(z.length - 22 + 10, true)).toBe(2);
  });
});
