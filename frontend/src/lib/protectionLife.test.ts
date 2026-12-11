import { describe, expect, it } from 'vitest';
import { budgetTotals, carCost, fire, firstJob, jobLossRunway, retirementIncome } from './lifeStages';
import { endowmentReturnPct, healthCoverGap, lifeCoverNeed, policyRenewals, termVsEndowment } from './protection';

describe('protection', () => {
  it('renewals are sorted and flagged', () => {
    const r = policyRenewals([
      { name: 'Car', insurer: 'A', premium: 100, renewOn: '2026-12-20' },
      { name: 'Health', insurer: 'B', premium: 200, renewOn: '2026-12-01' },
      { name: 'Home', insurer: 'C', premium: 50, renewOn: '2027-06-01' },
      { name: 'Bad', insurer: 'D', premium: 1, renewOn: 'x' },
    ], new Date(2026, 11, 9));
    expect(r.map((x) => x.name)).toEqual(['Health', 'Car', 'Home', 'Bad']);
    expect(r[0]).toMatchObject({ status: 'overdue', daysLeft: -8 });
    expect(r[1]).toMatchObject({ status: 'soon', daysLeft: 11 });
    expect(r[2].status).toBe('ok');
  });
  it('life cover gap', () => {
    expect(lifeCoverNeed({ annualIncome: 1_000_000, yearsToCover: 10, debts: 2_000_000, savings: 1_000_000, existingCover: 5_000_000 }).gap).toBe(6_000_000);
    expect(lifeCoverNeed({ annualIncome: 100, yearsToCover: 1, debts: 0, savings: 500, existingCover: 0 }).covered).toBe(true);
  });
  it('health cover gap', () => expect(healthCoverGap({ members: 4, perPerson: 500000, existing: 1_000_000 })).toMatchObject({ recommended: 2_000_000, gap: 1_000_000, enough: false }));
  it('endowment return is solved exactly', () => {
    expect(endowmentReturnPct(100, 1, 105)).toBeCloseTo(5, 3);
    expect(endowmentReturnPct(1000, 10, 10000)).toBeCloseTo(0, 3);
  });
  it('term plus investing beats a weak endowment', () => {
    const r = termVsEndowment({ termPremium: 10000, endowPremium: 60000, years: 20, endowMaturity: 1_500_000, investReturnPct: 10 });
    expect(r.termWins).toBe(true);
    expect(r.endowReturnPct).toBeLessThan(6);
  });
});

describe('life stages', () => {
  it('budget totals and overspends', () => {
    const t = budgetTotals([{ name: 'A', planned: 100, paid: 120 }, { name: 'B', planned: 100, paid: 0 }]);
    expect(t).toMatchObject({ planned: 200, paid: 120, remaining: 80, over: ['A'] });
    expect(t.pctPaid).toBe(60);
  });
  it('car cost adds up', () => {
    const c = carCost({ price: 1_000_000, downPct: 20, ratePct: 0, loanYears: 4, insuranceYearly: 30000, fuelMonthly: 5000, serviceYearly: 10000, ownYears: 4, resalePct: 50 });
    expect(c.down).toBe(200000);
    expect(c.emi).toBeCloseTo(800000 / 48);
    expect(c.total).toBeCloseTo(200000 + 800000 + (40000 + 60000) * 4 - 500000, -1);
  });
  it('job loss runway improves with cuts and benefits', () => {
    const r = jobLossRunway({ savings: 300000, monthlyEssentials: 30000, monthlyNice: 20000, cutNicePct: 100, benefitMonthly: 0, severance: 0 });
    expect(r.months).toBe(10);
    expect(r.monthsNoCuts).toBe(6);
    expect(jobLossRunway({ savings: 1, monthlyEssentials: 1, monthlyNice: 0, cutNicePct: 0, benefitMonthly: 5, severance: 0 }).months).toBe(Infinity);
  });
  it('retirement income at zero real return is pot divided by months', () => expect(retirementIncome({ pot: 1_200_000, years: 10, returnPct: 5, inflationPct: 5 }).monthly).toBeCloseTo(10000));
  it('fire target and timing', () => {
    const f = fire({ yearlyExpenses: 600000, withdrawalPct: 4, saved: 0, monthlySaving: 100000, returnPct: 0, inflationPct: 0 });
    expect(f.target).toBe(15_000_000);
    expect(f.years).toBeCloseTo(12.5);
    expect(fire({ yearlyExpenses: 600000, withdrawalPct: 4, saved: 20_000_000, monthlySaving: 0, returnPct: 0, inflationPct: 0 }).years).toBe(0);
  });
  it('first job leftover', () => expect(firstJob({ grossMonthly: 50000, taxPct: 10, deductionsPct: 10, rent: 15000, essentials: 10000 })).toMatchObject({ takeHome: 40000, free: 15000 }));
});
