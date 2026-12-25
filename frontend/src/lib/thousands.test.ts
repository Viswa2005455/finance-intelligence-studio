import { describe, expect, it } from 'vitest';
import { joinThousands } from './thousands';
import { inventoryValuation, journal } from './moreTools';
import { parseStatement } from './money';

describe('amounts typed with thousands separators', () => {
  it('joins them when the fields are clearly separated', () => {
    expect(joinThousands('buy, 100, 1,200')).toBe('buy, 100, 1200');
    expect(joinThousands('Cash, 1,00,000, 0')).toBe('Cash, 100000, 0');
    expect(joinThousands('Cash, 0, 100')).toBe('Cash, 0, 100');
    expect(joinThousands('Cash,1000,200')).toBe('Cash,1000,200');
  });
  it('journal, stock and statement lines keep the full amount', () => {
    expect(journal('Cash, 10,000, 0\nSales, 0, 10,000').totalDebit).toBe(10000);
    expect(inventoryValuation('buy, 10, 1,200\nsell, 5').fifoCogs).toBe(6000);
    expect(parseStatement('2026-04-01, House rent, -25,000').txns[0].amount).toBe(-25000);
  });
});
