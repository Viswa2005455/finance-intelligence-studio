import { describe, expect, it } from 'vitest';
import { balanceTransfer, consolidation, eligibility, fixedVsFloating, loanTrueCost, overdraftCost, payLater } from './borrowing';

describe('loanTrueCost', () => {
  it('without fees the effective rate is the stated one', () => {
    const c = loanTrueCost({ principal: 1_000_000, ratePct: 12, years: 5, upfrontFee: 0, yearlyFee: 0 });
    expect(c.effectiveAprPct).toBeCloseTo(12.68, 1);
    expect(c.totalFees).toBe(0);
  });
  it('fees lift the real cost', () => {
    const plain = loanTrueCost({ principal: 1_000_000, ratePct: 10, years: 5, upfrontFee: 0, yearlyFee: 0 });
    const fees = loanTrueCost({ principal: 1_000_000, ratePct: 10, years: 5, upfrontFee: 20000, yearlyFee: 1000 });
    expect(fees.effectiveAprPct).toBeGreaterThan(plain.effectiveAprPct);
    expect(fees.totalFees).toBe(25000);
    expect(fees.costOfBorrowing).toBeCloseTo(plain.costOfBorrowing + 25000);
  });
});

describe('balanceTransfer', () => {
  const base = { balance: 100000, currentApr: 36, promoApr: 0, promoMonths: 6, feePct: 2, afterPromoApr: 36, monthlyPay: 10000 };
  it('a 0% promo saves interest after the fee', () => {
    const r = balanceTransfer(base);
    expect(r.fee).toBe(2000);
    expect(r.saving!).toBeGreaterThan(0);
  });
  it('a big fee can wipe out the benefit', () => expect(balanceTransfer({ ...base, feePct: 15 }).saving!).toBeLessThan(balanceTransfer(base).saving!));
});

describe('fixedVsFloating', () => {
  const base = { principal: 5_000_000, years: 20, fixedPct: 9, floatStartPct: 8, changePerYear: 0 };
  it('a floating rate that stays lower costs less', () => expect(fixedVsFloating(base).cheaper).toBe('floating'));
  it('rising rates can flip it', () => expect(fixedVsFloating({ ...base, changePerYear: 0.5 }).cheaper).toBe('fixed'));
  it('with equal flat rates they cost the same', () => expect(fixedVsFloating({ ...base, floatStartPct: 9 }).difference).toBeLessThan(5));
});

describe('eligibility and consolidation', () => {
  it('room is a share of income less existing instalments', () => {
    const e = eligibility({ monthlyIncome: 100000, existingEmis: 10000, maxShareOfIncomePct: 50, ratePct: 9, years: 20 });
    expect(e.room).toBe(40000);
    expect(e.maxLoan).toBeCloseTo(40000 / 0.008997, -3);
  });
  it('no room means no loan', () => expect(eligibility({ monthlyIncome: 10000, existingEmis: 9000, maxShareOfIncomePct: 40, ratePct: 9, years: 10 }).maxLoan).toBe(0));
  it('merging high-rate debts into a cheaper loan can save interest', () => {
    const c = consolidation([{ name: 'a', balance: 100000, aprPct: 36, minPayment: 4000 }, { name: 'b', balance: 50000, aprPct: 24, minPayment: 2500 }], 14, 3, 1);
    expect(c.total).toBe(150000);
    expect(c.saves!).toBeGreaterThan(0);
  });
});

describe('payLater and overdraft', () => {
  it('free instalments cost nothing extra', () => expect(payLater({ price: 12000, upfrontPct: 0, instalments: 4, feePerInstalment: 0, monthsBetween: 1 })).toMatchObject({ extra: 0, aprPct: 0 }));
  it('a fee per instalment adds a high real rate', () => {
    const r = payLater({ price: 12000, upfrontPct: 25, instalments: 3, feePerInstalment: 100, monthsBetween: 1 });
    expect(r.extra).toBe(300);
    expect(r.aprPct).toBeGreaterThan(20);
  });
  it('overdraft interest by days used', () => expect(overdraftCost({ averageUsed: 50000, ratePct: 18, daysUsed: 30, monthlyFee: 100, months: 1 }).total).toBeCloseTo(50000 * 0.18 * 30 / 365 + 100));
});
