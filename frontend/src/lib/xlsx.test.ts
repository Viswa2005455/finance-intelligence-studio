import { describe, expect, it } from 'vitest';
import { buildXlsx, colName, crc32 } from './xlsx';
import { loanOfferWorkbook, loanWorkbook, retirementWorkbook } from './excelBooks';

describe('Excel writer', () => {
  it('names columns like Excel', () => {
    expect([colName(0), colName(25), colName(26), colName(27), colName(701), colName(702)]).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA']);
  });
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
  it('writes a zip with the workbook parts and formulas', () => {
    const bytes = buildXlsx(loanWorkbook(1_000_000, 9, 1, 0));
    expect(bytes[0]).toBe(0x50); expect(bytes[1]).toBe(0x4b); // "PK"
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain('xl/worksheets/sheet1.xml');
    expect(text).toContain('<f>PMT(B3/1200,B4*12,-B2)</f>'.replace('PMT', 'IF(B3=0,B2/(B4*12),PMT').replace('</f>', ')</f>'));
    expect(text).toContain('fullCalcOnLoad="1"');
  });
  it('builds every workbook', () => {
    for (const w of [retirementWorkbook(600_000, 6, 25, 25, 11, 7, 500_000), loanOfferWorkbook(300_000, 10, true, 3, 2, 0)]) expect(buildXlsx(w).length).toBeGreaterThan(1000);
  });
});
