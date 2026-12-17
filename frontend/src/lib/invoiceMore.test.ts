import { describe, expect, it } from 'vitest';
import { balance, type Invoice } from './invoices';
import type { Txn } from './ledger';
import { addCredit, findCustomer, jobProfit, lineTotals, nextNumber, quoteToInvoice, retainer, statement, timeLines, unbilled, upiLink, whatsappLink } from './invoiceMore';

const inv = (o: Partial<Invoice> = {}): Invoice => ({ id: 'a', customer: 'Asha', ref: 'A1', issued: '2026-01-01', due: '2026-01-31', amount: 1000, payments: [], ...o });

describe('line items', () => {
  it('works out discount, tax by rate and total', () => {
    const t = lineTotals([{ desc: 'Design', qty: 2, rate: 500, discountPct: 10, taxPct: 18 }, { desc: 'Print', qty: 1, rate: 100, taxPct: 5 }, { desc: 'bad', qty: 0, rate: 9 }]);
    expect(t).toEqual({ gross: 1100, discount: 100, sub: 1000, tax: 167, total: 1167, byRate: [{ rate: 5, amount: 5 }, { rate: 18, amount: 162 }] });
  });
});

describe('numbers, quotes and credit notes', () => {
  it('continues a numbered series per prefix and year', () => {
    expect(nextNumber(['INV-2026-001', 'INV-2026-007', 'INV-2025-099', 'X'], 'INV', 2026)).toBe('INV-2026-008');
    expect(nextNumber([], 'Q', 2026)).toBe('Q-2026-001');
  });
  it('turns a quote into a fresh invoice', () => {
    const i = quoteToInvoice(inv({ payments: [{ date: 'x', amount: 1 }] }), '2026-02-01', '2026-03-01', 'INV-2026-001', 'n');
    expect(i).toMatchObject({ id: 'n', ref: 'INV-2026-001', issued: '2026-02-01', due: '2026-03-01', payments: [], credits: [] });
  });
  it('credit notes lower the balance but never below zero', () => {
    const a = addCredit(inv(), { date: '2026-01-05', amount: 300, reason: 'Return' });
    expect(balance(a)).toBe(700);
    expect(addCredit(a, { date: 'd', amount: 5000, reason: '' }).credits![1]).toEqual({ date: 'd', amount: 700, reason: 'Credit note' });
    const zero = addCredit(addCredit(a, { date: 'd', amount: 700, reason: '' }), { date: 'd', amount: 1, reason: '' });
    expect(zero.credits!.length).toBe(2);
  });
});

describe('customers and statements', () => {
  it('finds a customer ignoring case', () => {
    expect(findCustomer([{ name: 'Asha ', phone: '', email: '', address: '', termsDays: 15 }], 'asha')?.termsDays).toBe(15);
  });
  it('builds a statement with an opening balance and running total', () => {
    const l = [inv({ issued: '2025-12-01', amount: 500, payments: [{ date: '2025-12-20', amount: 200 }] }), inv({ ref: 'A2', issued: '2026-01-10', payments: [{ date: '2026-01-20', amount: 400 }], credits: [{ date: '2026-01-25', amount: 100, reason: 'Late' }] }), inv({ customer: 'Other' })];
    const s = statement(l, 'asha', '2026-01-01', '2026-01-31');
    expect(s.opening).toBe(300);
    expect(s.rows.map((r) => [r.text, r.balance])).toEqual([['Invoice A2', 1300], ['Payment for A2', 900], ['Credit note: Late', 800]]);
    expect(s.closing).toBe(800);
  });
});

describe('payment links', () => {
  it('makes WhatsApp and UPI links', () => {
    expect(whatsappLink('98765 43210', 'Hi there')).toBe('https://wa.me/919876543210?text=Hi%20there');
    expect(whatsappLink('+44 7700 900123', 'x')).toBe('https://wa.me/447700900123?text=x');
    expect(upiLink('shop@okbank', 'My Shop', 250, 'INV 1')).toBe('upi://pay?pa=shop%40okbank&pn=My+Shop&am=250.00&cu=INR&tn=INV+1');
    expect(upiLink('not a vpa', 'x', 1, '')).toBeNull();
  });
});

describe('time and jobs', () => {
  const e = [
    { id: '1', date: '2026-03-01', client: 'Asha', project: 'Site', hours: 2, rate: 800 },
    { id: '2', date: '2026-03-02', client: 'asha', project: 'Site', hours: 1.5, rate: 800 },
    { id: '3', date: '2026-03-03', client: 'Asha', project: 'Logo', hours: 1, rate: 1000, billed: 'x' },
  ];
  it('groups unbilled hours into invoice lines', () => {
    expect(unbilled(e, 'ASHA').length).toBe(2);
    expect(timeLines(unbilled(e, 'Asha'))).toEqual([{ desc: 'Site (hours)', qty: 3.5, rate: 800 }]);
  });
  it('tracks retainer hours', () => {
    expect(retainer(e, 'Asha', '2026-03', 4)).toEqual({ used: 4.5, paid: 4, left: -0.5, over: true });
  });
  it('compares billed amounts with tagged costs', () => {
    const tx: Txn[] = [{ id: 't', date: '2026-03-01', kind: 'out', amount: 300, category: 'Other', note: 'Paper #asha' }];
    expect(jobProfit([inv({ credits: [{ date: 'd', amount: 100, reason: '' }] })], tx, 'Asha')).toEqual({ tag: 'asha', billed: 900, costs: 300, profit: 600 });
  });
});
