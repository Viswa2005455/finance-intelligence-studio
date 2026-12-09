import { describe, expect, it } from 'vitest';
import { ocrLinesToRows } from './ocr';
import { parseStatement } from './money';

describe('rows from a photographed statement', () => {
  it('keeps dated lines with an amount and reads Dr, Cr, signs and running balances', () => {
    const text = [
      'HDFC BANK Statement of account',
      '05/01/2025 NETFLIX.COM 649.00 Dr',
      '07/01/2025 | SALARY ACME LTD | 1,20,000.00 Cr',
      '2025-01-10 BIGBASKET -4,200.00',
      '12/01/2025 UBER TRIP 380.00 52,351.00',
      '14/01/2025 GROCERY MART 1,250.00',
      '15/01/2025 REFUND CREDIT 499.00',
      'Page 1 of 2',
    ].join('\n');
    const rows = ocrLinesToRows(text);
    expect(rows.split('\n')).toEqual([
      '05/01/2025, NETFLIX.COM, -649',
      '07/01/2025, SALARY ACME LTD, 120000',
      '2025-01-10, BIGBASKET, -4200',
      '12/01/2025, UBER TRIP, -380',
      '14/01/2025, GROCERY MART, -1250',
      '15/01/2025, REFUND CREDIT, 499',
    ]);
    expect(parseStatement(rows).txns).toHaveLength(6);
  });
});
