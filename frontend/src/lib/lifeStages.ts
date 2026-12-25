import { emiFor } from './quickCalcs';

// ---------------------------------------------------------------- event budgets (wedding, baby, moving...)
export interface BudgetItem { name: string; planned: number; paid: number }
export function budgetTotals(items: BudgetItem[]) {
  const planned = items.reduce((s, x) => s + Math.max(0, x.planned), 0);
  const paid = items.reduce((s, x) => s + Math.max(0, x.paid), 0);
  return { planned, paid, remaining: planned - paid, pctPaid: planned > 0 ? Math.min(100, paid / planned * 100) : 0, over: items.filter((x) => x.paid > x.planned).map((x) => x.name) };
}
export const PRESETS: Record<string, string[]> = {
  Wedding: ['Venue', 'Catering', 'Clothes and jewellery', 'Photography', 'Decor and flowers', 'Invitations', 'Travel and stay', 'Gifts'],
  'New baby': ['Hospital and delivery', 'Cot and furniture', 'Clothes', 'Feeding and nappies', 'Checkups and vaccines', 'Baby-proofing'],
  'Moving home': ['Deposit', 'Broker fee', 'Movers', 'Utility set-up', 'Furniture', 'Repairs and cleaning'],
  Funeral: ['Ceremony', 'Transport', 'Documents and certificates', 'Memorial'],
};

// ---------------------------------------------------------------- buying a car
export function carCost(i: { price: number; downPct: number; ratePct: number; loanYears: number; insuranceYearly: number; fuelMonthly: number; serviceYearly: number; ownYears: number; resalePct: number }) {
  const down = i.price * i.downPct / 100;
  const loan = i.price - down;
  const emi = loan > 0 ? emiFor(loan, i.ratePct, i.loanYears) : 0;
  const loanMonths = Math.round(i.loanYears * 12);
  const interest = loan > 0 ? emi * loanMonths - loan : 0;
  const running = (i.insuranceYearly + i.serviceYearly) * i.ownYears + i.fuelMonthly * 12 * i.ownYears;
  const resale = i.price * i.resalePct / 100;
  // Selling before the loan ends means the rest of the loan is paid off then, so it is part of the cost.
  const paidMonths = Math.min(loanMonths, Math.round(i.ownYears * 12)), left = loanMonths - paidMonths, r = i.ratePct / 1200;
  const loanLeft = loan > 0 && left > 0 ? (r === 0 ? emi * left : emi * (1 - Math.pow(1 + r, -left)) / r) : 0;
  const total = down + (loan > 0 ? emi * paidMonths + loanLeft : 0) + running - resale;
  return { down, emi, interest, running, resale, total, perMonth: i.ownYears > 0 ? total / (i.ownYears * 12) : 0, monthlyAllIn: emi + (i.insuranceYearly + i.serviceYearly) / 12 + i.fuelMonthly };
}

// ---------------------------------------------------------------- job loss runway
export function jobLossRunway(i: { savings: number; monthlyEssentials: number; monthlyNice: number; cutNicePct: number; benefitMonthly: number; severance: number }) {
  const burn = Math.max(0, i.monthlyEssentials + i.monthlyNice * (1 - i.cutNicePct / 100) - i.benefitMonthly);
  const pot = i.savings + i.severance;
  const months = burn > 0 ? pot / burn : Infinity;
  const burnNoCuts = Math.max(0, i.monthlyEssentials + i.monthlyNice - i.benefitMonthly);
  return { burn, months, monthsNoCuts: burnNoCuts > 0 ? pot / burnNoCuts : Infinity };
}

// ---------------------------------------------------------------- retirement income
/** Monthly amount a pot can pay for `years`, in today's money (real return = return less inflation). */
export function retirementIncome(i: { pot: number; years: number; returnPct: number; inflationPct: number }) {
  const real = ((1 + i.returnPct / 100) / (1 + i.inflationPct / 100) - 1) / 12;
  const n = Math.max(1, Math.round(i.years * 12));
  const monthly = real === 0 ? i.pot / n : i.pot * real / (1 - Math.pow(1 + real, -n));
  return { monthly, yearly: monthly * 12, withdrawalRatePct: i.pot > 0 ? monthly * 12 / i.pot * 100 : 0 };
}

// ---------------------------------------------------------------- early retirement (FIRE)
export function fire(i: { yearlyExpenses: number; withdrawalPct: number; saved: number; monthlySaving: number; returnPct: number; inflationPct: number }) {
  const target = i.withdrawalPct > 0 ? i.yearlyExpenses / (i.withdrawalPct / 100) : 0;
  const real = ((1 + i.returnPct / 100) / (1 + i.inflationPct / 100) - 1) / 12;
  let bal = i.saved, months = 0;
  while (bal < target && months < 12 * 80) { bal = bal * (1 + real) + i.monthlySaving; months++; }
  return { target, reached: bal >= target, years: months / 12 };
}

// ---------------------------------------------------------------- first job: what's left of a salary
export function firstJob(i: { grossMonthly: number; taxPct: number; deductionsPct: number; rent: number; essentials: number }) {
  const takeHome = i.grossMonthly * (1 - (i.taxPct + i.deductionsPct) / 100);
  const free = takeHome - i.rent - i.essentials;
  return { takeHome, free, savePct: takeHome > 0 ? free / takeHome * 100 : 0 };
}
