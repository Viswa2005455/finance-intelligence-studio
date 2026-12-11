import { describe, expect, it } from 'vitest';
import { CHARTS, accrualEntries, chartCsv, depreciation, entryTotals, lease, payrollEntry, pettyCash, prepaymentSchedule, trialBalance } from './accounting';

describe('journal', () => {
  it('balanced vs unbalanced entries', () => {
    expect(entryTotals([{ account: 'a', debit: 100, credit: 0 }, { account: 'b', debit: 0, credit: 100 }]).balanced).toBe(true);
    expect(entryTotals([{ account: 'a', debit: 100, credit: 0 }, { account: 'b', debit: 0, credit: 90 }]).balanced).toBe(false);
    expect(entryTotals([]).balanced).toBe(false);
  });
  it('trial balance nets by account and balances', () => {
    const tb = trialBalance([
      { date: '', memo: '', lines: [{ account: 'Bank', debit: 500, credit: 0 }, { account: 'Sales', debit: 0, credit: 500 }] },
      { date: '', memo: '', lines: [{ account: 'Rent', debit: 200, credit: 0 }, { account: 'Bank', debit: 0, credit: 200 }] },
    ]);
    expect(tb.rows).toEqual([{ account: 'Bank', debit: 300, credit: 0 }, { account: 'Rent', debit: 200, credit: 0 }, { account: 'Sales', debit: 0, credit: 500 }]);
    expect(tb.balanced).toBe(true);
  });
});

describe('depreciation', () => {
  it('straight line', () => {
    const r = depreciation(100000, 10000, 5, 'straight');
    expect(r[0].expense).toBe(18000);
    expect(r[4].bookValue).toBe(10000);
  });
  it('declining balance ends at salvage and never goes below it', () => {
    const r = depreciation(100000, 10000, 5, 'declining');
    expect(r[0].expense).toBe(40000);
    expect(r.at(-1)!.bookValue).toBe(10000);
    expect(Math.min(...r.map((x) => x.bookValue))).toBeGreaterThanOrEqual(10000);
  });
});

describe('prepayments, accruals, petty cash', () => {
  it('prepayment spreads evenly to zero', () => {
    const s = prepaymentSchedule(12000, 12);
    expect(s[0]).toEqual({ month: 1, expense: 1000, remaining: 11000 });
    expect(s.at(-1)!.remaining).toBe(0);
  });
  it('accrual and reversal are both balanced and opposite', () => {
    const { accrue, reverse } = accrualEntries('Rent', 'Accrued expenses', 500);
    expect(entryTotals(accrue.lines).balanced && entryTotals(reverse.lines).balanced).toBe(true);
    expect(trialBalance([accrue, reverse]).rows.every((x) => x.debit === 0 && x.credit === 0)).toBe(true);
  });
  it('petty cash difference', () => expect(pettyCash(5000, [1200, 800.5], 2990)).toEqual({ spent: 2000.5, expected: 2999.5, difference: -9.5, topUp: 2000.5 }));
});

describe('lease', () => {
  it('zero rate: liability is the sum of payments and it unwinds to zero', () => {
    const l = lease({ payment: 1000, annualRatePct: 0, years: 2, paymentsPerYear: 12, advance: false, initialCosts: 500 });
    expect(l.liability).toBe(24000);
    expect(l.rightOfUse).toBe(24500);
    expect(l.rows.at(-1)!.liability).toBe(0);
  });
  it('with interest the liability is below the payments and ends near zero', () => {
    const l = lease({ payment: 1000, annualRatePct: 12, years: 3, paymentsPerYear: 12, advance: false, initialCosts: 0 });
    expect(l.liability).toBeCloseTo(30107.5, 0);
    expect(l.rows.at(-1)!.liability).toBeLessThan(1);
  });
  it('payments in advance cost more and also unwind', () => {
    const e = lease({ payment: 1000, annualRatePct: 12, years: 3, paymentsPerYear: 12, advance: false, initialCosts: 0 });
    const a = lease({ payment: 1000, annualRatePct: 12, years: 3, paymentsPerYear: 12, advance: true, initialCosts: 0 });
    expect(a.liability).toBeGreaterThan(e.liability);
    expect(a.rows.at(-1)!.liability).toBeLessThan(1);
  });
});

describe('payroll and charts', () => {
  it('payroll entry balances', () => expect(entryTotals(payrollEntry({ gross: 100000, employeeTax: 10000, employeeDeductions: 5000, employerCost: 8000 }).lines).balanced).toBe(true));
  it('every chart has unique codes and a csv', () => {
    for (const k of Object.keys(CHARTS)) {
      const codes = CHARTS[k].map(([c]) => c);
      expect(new Set(codes).size).toBe(codes.length);
    }
    expect(chartCsv('Freelancer').startsWith('Code,Account')).toBe(true);
  });
});
