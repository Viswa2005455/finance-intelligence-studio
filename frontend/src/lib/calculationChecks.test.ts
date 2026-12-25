import { describe, expect, it } from 'vitest';
import { carCost } from './lifeStages';
import { quickAnswer } from './money';
import { sipValue } from './portfolio';
import { emiFor } from './quickCalcs';
import { gratuity } from './calcMore';
import { beforePayday } from './billsPlus';

// Reference values worked out by hand, separately from the code under test.
describe('calculation checks', () => {
  it('loan instalment: 10 lakh at 12% for 10 years is 14,347.09', () => {
    expect(emiFor(1_000_000, 12, 10)).toBeCloseTo(14347.09, 2);
  });
  it('a car sold before the loan ends still pays off the rest of the loan', () => {
    const base = { price: 100000, downPct: 0, ratePct: 0, loanYears: 5, insuranceYearly: 0, fuelMonthly: 0, serviceYearly: 0, resalePct: 60 };
    expect(carCost({ ...base, ownYears: 2 }).total).toBeCloseTo(40000, 6);
    expect(carCost({ ...base, ownYears: 5 }).total).toBeCloseTo(40000, 6);
  });
  it('the search box and the SIP calculator agree', () => {
    // 10,000 a month at 1% a month for 12 months, paid at the start: 1,28,093.28
    expect(quickAnswer('sip 10000 12% 1 year')!.answer).toBeCloseTo(128093.28, 2);
    expect(sipValue(10000, 1, 12)).toBeCloseTo(128093.28, 2);
  });
  it('gratuity stops at the statutory ceiling', () => {
    expect(gratuity(500000, 30)).toBe(2000000);
  });
  it('on payday the next payday is next month', () => {
    expect(beforePayday([], '2026-03-01', 1).payday).toBe('2026-04-01');
  });
});
