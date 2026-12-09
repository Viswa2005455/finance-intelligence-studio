import { afterEach, describe, expect, it } from 'vitest';
import { fmtNum, setNumberLanguage, setNumberStyle } from './format';

describe('numbers follow the interface language', () => {
  afterEach(() => { setNumberLanguage('en'); setNumberStyle('auto'); });
  it('keeps lakh grouping for English and Indian languages with the rupee', () => {
    for (const code of ['en', 'hi', 'ta']) { setNumberLanguage(code); expect(fmtNum(1234567, 0, 'INR')).toBe('12,34,567'); }
  });
  it('uses the language’s own separators, always with 0-9 digits', () => {
    setNumberLanguage('de');
    expect(fmtNum(1234567.5, 1, 'EUR')).toBe('1.234.567,5');
    setNumberLanguage('ar');
    expect(fmtNum(1234567, 0, 'USD')).toMatch(/^1.234.567$/);
  });
  it('lets an explicit grouping choice win', () => {
    setNumberLanguage('de');
    setNumberStyle('indian');
    expect(fmtNum(1234567, 0, 'INR')).toBe('12,34,567');
  });
});
