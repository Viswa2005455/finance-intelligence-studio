import { describe, expect, it } from 'vitest';
import { invoiceCsv } from './bizTools';
import { csvFiles } from './dataSafety';

const evil = '=HYPERLINK("http://x","click")';
describe('exports never carry a live spreadsheet formula', () => {
  it('guards invoice line descriptions', () => {
    const out = invoiceCsv([{ description: evil, qty: 1, price: 2 }] as never, { subtotal: 2, discount: 0, tax: 0, total: 2 } as never);
    expect(out).toContain(`"'=HYPERLINK`);
  });
  it('guards the readable export of saved lists', () => {
    const m = new Map([['fis.ledger.txns', JSON.stringify([{ note: evil, amount: -5 }])]]);
    const s = { get length() { return m.size; }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: () => {}, removeItem: () => {} };
    const text = csvFiles(s)[0].text;
    expect(text).toContain(`"'=HYPERLINK`);
    expect(text).toContain('"-5"');
  });
});
