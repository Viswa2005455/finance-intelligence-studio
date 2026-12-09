import { describe, expect, it } from 'vitest';
import { COUNTRIES, countryByCode, money, worldTax } from './worldTax';

const tax = (code: string, gross: number, other = 0) => worldTax(countryByCode(code)!, gross, other)!;

describe('worldTax', () => {
  it('covers 20 countries, each with a filing guide and a source', () => {
    expect(COUNTRIES).toHaveLength(20);
    for (const c of COUNTRIES) {
      expect(c.filing.url).toMatch(/^https:\/\//);
      expect(c.source.url).toMatch(/^https:\/\//);
      expect(c.notes.length).toBeGreaterThan(0);
    }
  });
  it('India: no tax up to ₹12 lakh taxable, cess above', () => {
    expect(tax('IN', 1275000).total).toBe(0);
    // ₹16,75,000 salary → taxable 16 lakh → 20k + 40k + 60k = 1.2 lakh, plus 4% cess
    expect(tax('IN', 1675000).total).toBeCloseTo(124800, 0);
    // just over 12 lakh: marginal relief keeps tax at the excess (plus cess)
    expect(tax('IN', 1285000).total).toBeCloseTo(10000 * 1.04, 0);
  });
  it('United States 2026: $100,000 single', () => {
    const r = tax('US', 100000);
    expect(r.taxable).toBe(83900);
    expect(r.total).toBeCloseTo(13170, 0);
    expect(r.marginal).toBeCloseTo(0.22);
  });
  it('United Kingdom: allowance and its taper', () => {
    expect(tax('GB', 50000).total).toBeCloseTo(7486, 0);
    expect(tax('GB', 125140).allowance).toBe(0);
  });
  it('Pakistan salaried: PKR 3 million', () => expect(tax('PK', 3e6).total).toBeCloseTo(276000, 0));
  it('Australia: includes the Medicare levy', () => expect(tax('AU', 100000).total).toBeCloseTo(22520, 0));
  it('Mexico bands match the official fixed amounts', () => expect(tax('MX', 175735.66).total).toBeCloseTo(16069.64, 0));
  it('Bangladesh: minimum tax applies', () => expect(tax('BD', 420000).total).toBe(5000));
  it('Brazil: no tax up to R$5,000 a month', () => {
    expect(tax('BR', 60000).total).toBe(0);
    expect(tax('BR', 120000).total).toBeGreaterThan(0);
  });
  it('other deductions lower the tax; guide-only countries return null', () => {
    expect(tax('CN', 300000, 50000).total).toBeLessThan(tax('CN', 300000).total);
    expect(worldTax(countryByCode('DE')!, 50000)).toBeNull();
  });
  it('formats money in the local currency', () => {
    expect(money(1200000, 'INR', 'IN')).toBe('₹12,00,000');
    expect(money(100000, 'USD')).toBe('$100,000');
  });
});

describe('country order', () => {
  it('lists the largest population first', () => {
    expect(COUNTRIES[0].code).toBe('IN');
    expect(COUNTRIES.findIndex((c) => c.code === 'EG')).toBeLessThan(COUNTRIES.findIndex((c) => c.code === 'PH'));
    expect(COUNTRIES.at(-1)!.code).toBe('AU');
  });
});
