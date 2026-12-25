/** Personal money maths: one profile shared by every tool, a health score that explains itself, an emergency runway,
 * a whole-life stress test, checks that catch contradictions and over-optimism, life-event playbooks, a decision journal,
 * statement spending, and protection tools (too-good-to-be-true offers, hidden fees, loan offer decoder).
 * Every figure is calculated from what the user types; thresholds are labelled rules of thumb. */
import { retirementPlan } from './moreTools';
import { joinThousands } from './thousands';

// ================================================================ the money profile
export interface MoneyProfile {
  age: number; retireAge: number; dependants: number;
  incomeMonthly: number; partnerIncomeMonthly: number;
  /** Everyday living costs: food, rent, bills, school fees, transport. Not loan instalments or investing. */
  expensesMonthly: number;
  emiMonthly: number; loanOutstanding: number; loanRatePct: number;
  /** Money you can reach within days: bank balance, liquid funds, fixed deposits. */
  cashSavings: number;
  /** Long-term money: mutual funds, shares, provident fund, pension. */
  investments: number;
  monthlyInvesting: number;
  lifeCover: number; healthCover: number;
  expectedReturnPct: number; inflationPct: number;
}

export const DEFAULT_PROFILE: MoneyProfile = {
  age: 32, retireAge: 60, dependants: 2,
  incomeMonthly: 120_000, partnerIncomeMonthly: 0,
  expensesMonthly: 55_000, emiMonthly: 30_000, loanOutstanding: 3_000_000, loanRatePct: 8.5,
  cashSavings: 300_000, investments: 900_000, monthlyInvesting: 20_000,
  lifeCover: 10_000_000, healthCover: 500_000,
  expectedReturnPct: 10, inflationPct: 6,
};

export const householdIncome = (p: MoneyProfile) => p.incomeMonthly + p.partnerIncomeMonthly;
/** What leaves the account each month to live and repay loans. */
export const monthlyBurn = (p: MoneyProfile) => p.expensesMonthly + p.emiMonthly;

// ================================================================ emergency runway
/** Months the cash lasts if income stops. `partnerKeepsEarning` keeps the partner's income coming in. */
export function runwayMonths(p: MoneyProfile, partnerKeepsEarning = false): number {
  const burn = monthlyBurn(p) - (partnerKeepsEarning ? p.partnerIncomeMonthly : 0);
  if (burn <= 0) return Infinity;
  return Math.max(0, p.cashSavings) / burn;
}

// ================================================================ loan helpers
/** Months left on a loan from its balance, rate and instalment; Infinity if the instalment does not cover the interest. */
export function monthsLeft(balance: number, ratePct: number, emi: number): number {
  if (balance <= 0) return 0;
  if (emi <= 0) return Infinity;
  const r = ratePct / 1200;
  if (r === 0) return balance / emi;
  if (emi <= balance * r) return Infinity;
  return -Math.log(1 - (balance * r) / emi) / Math.log(1 + r);
}
export function emiForMonths(balance: number, ratePct: number, months: number): number {
  if (months <= 0) return 0;
  const r = ratePct / 1200;
  return r === 0 ? balance / months : (balance * r) / (1 - Math.pow(1 + r, -months));
}

// ================================================================ whole-life stress test
export interface Shock { incomeStopMonths: number; rateRisePct: number; inflationPct: number; partnerKeepsEarning: boolean }
export const DEFAULT_SHOCK: Shock = { incomeStopMonths: 6, rateRisePct: 2, inflationPct: 8, partnerKeepsEarning: false };
export interface StressLine { name: string; before: number; after: number; ok: boolean; note: string }

/** Applies three shocks together: income stops for a while, the loan rate rises (same remaining term) and prices rise faster for a year. */
export function stressTest(p: MoneyProfile, s: Shock) {
  const n = monthsLeft(p.loanOutstanding, p.loanRatePct, p.emiMonthly);
  const newEmi = Number.isFinite(n) && p.loanOutstanding > 0 ? emiForMonths(p.loanOutstanding, p.loanRatePct + s.rateRisePct, n) : p.emiMonthly;
  const expensesShock = p.expensesMonthly * (1 + Math.max(0, s.inflationPct - p.inflationPct) / 100);
  const burnDuring = expensesShock + newEmi - (s.partnerKeepsEarning ? p.partnerIncomeMonthly : 0);
  const cashAfter = p.cashSavings - s.incomeStopMonths * Math.max(0, burnDuring);
  const surplusBefore = householdIncome(p) - monthlyBurn(p) - p.monthlyInvesting;
  const surplusAfter = householdIncome(p) - expensesShock - newEmi - p.monthlyInvesting;
  const lines: StressLine[] = [
    { name: 'Loan instalment', before: p.emiMonthly, after: newEmi, ok: newEmi - p.emiMonthly <= 0.1 * householdIncome(p), note: `Rate up ${s.rateRisePct} points for the same remaining term.` },
    { name: 'Living costs a month', before: p.expensesMonthly, after: expensesShock, ok: true, note: `Prices rise ${s.inflationPct}% for a year instead of ${p.inflationPct}%.` },
    { name: 'Cash left after the income gap', before: p.cashSavings, after: cashAfter, ok: cashAfter >= 0, note: `${s.incomeStopMonths} months without ${s.partnerKeepsEarning ? 'your' : 'any'} income.` },
    { name: 'Spare money each month once income is back', before: surplusBefore, after: surplusAfter, ok: surplusAfter >= 0, note: 'Income less living costs, loan instalment and investing.' },
  ];
  const monthsCovered = burnDuring > 0 ? p.cashSavings / burnDuring : Infinity;
  return { lines, newEmi, cashAfter, monthsCovered, survives: lines.every((l) => l.ok) };
}

// ================================================================ health score
export interface ScorePart { key: string; name: string; points: number; max: number; why: string; fix: string }
const clamp01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

/** Six parts adding to 100. Every point lost is explained, with what would win it back. The cut-offs are common rules of thumb. */
export function healthScore(p: MoneyProfile) {
  const inc = householdIncome(p);
  const run = runwayMonths(p);
  const emiShare = inc > 0 ? p.emiMonthly / inc : 1;
  const saveShare = inc > 0 ? p.monthlyInvesting / inc : 0;
  const coverNeed = p.dependants > 0 ? 10 * 12 * p.incomeMonthly : 0;
  const healthNeed = 6 * p.expensesMonthly;
  const yrs = Math.max(0, p.retireAge - p.age);
  const plan = retirementPlan(p.expensesMonthly * 12, p.inflationPct, yrs, 25, p.expectedReturnPct, Math.max(p.inflationPct, p.expectedReturnPct - 3), p.investments);
  const onTrack = plan.monthlySaving <= 0 ? 1 : p.monthlyInvesting / plan.monthlySaving;

  const parts: ScorePart[] = [
    { key: 'runway', name: 'Emergency fund', max: 20, points: 20 * clamp01(run / 6),
      why: Number.isFinite(run) ? `Your cash covers ${run.toFixed(1)} months of costs and loan payments; 6 months earns full marks.` : 'Your income keeps coming even in the worst case.',
      fix: 'Keep 6 months of living costs and instalments in a bank account or liquid fund.' },
    { key: 'debt', name: 'Loan burden', max: 20, points: 20 * clamp01((0.5 - emiShare) / 0.2),
      why: `Loan instalments take ${(emiShare * 100).toFixed(0)}% of household income; 30% or less earns full marks, 50% or more earns none.`,
      fix: 'Prepay the dearest loan first, or avoid new loans until instalments fall below 30% of income.' },
    { key: 'saving', name: 'Saving rate', max: 20, points: 20 * clamp01(saveShare / 0.2),
      why: `You invest ${(saveShare * 100).toFixed(0)}% of household income each month; 20% earns full marks.`,
      fix: 'Raise your monthly investing by a little each time your income rises.' },
    { key: 'life', name: 'Life cover', max: 15, points: p.dependants > 0 ? 15 * clamp01(p.lifeCover / coverNeed) : 15,
      why: p.dependants > 0 ? `Cover is ${(p.lifeCover / Math.max(1, 12 * p.incomeMonthly)).toFixed(1)} times your yearly income; 10 times earns full marks when people depend on you.` : 'Nobody depends on your income, so life cover is not needed for the score.',
      fix: 'A plain term policy gives the most cover for the money; see Investing Tools, Life cover needed.' },
    { key: 'health', name: 'Health cover', max: 10, points: 10 * clamp01(p.healthCover / Math.max(1, healthNeed)),
      why: `Health cover equals ${(p.healthCover / Math.max(1, p.expensesMonthly)).toFixed(1)} months of living costs; 6 months earns full marks.`,
      fix: 'A family floater policy, topped up with a super top-up, protects savings from a hospital bill.' },
    { key: 'retire', name: 'Retirement on track', max: 15, points: 15 * clamp01(onTrack),
      why: plan.monthlySaving <= 0 ? 'What you have already saved is enough for the plan.' : `To retire at ${p.retireAge} you need to invest about ${Math.round(plan.monthlySaving).toLocaleString()} a month; you invest ${Math.round(p.monthlyInvesting).toLocaleString()}.`,
      fix: 'Invest more, retire a little later, or plan to spend a little less in retirement.' },
  ];
  const total = parts.reduce((a, x) => a + x.points, 0);
  const grade = total >= 80 ? 'Strong' : total >= 60 ? 'Healthy' : total >= 40 ? 'Needs work' : 'At risk';
  return { total, grade, parts, retirementSavingNeeded: plan.monthlySaving };
}

// ================================================================ assumption reality check
export type AssumptionKind = 'return' | 'inflation' | 'loanRate' | 'salaryGrowth';
export interface AssumptionNote { level: 'ok' | 'optimistic' | 'cautious'; text: string }

/** Compares a typed rate with broad long-run ranges. These are rules of thumb, not forecasts; the user stays in charge. */
export function checkAssumption(kind: AssumptionKind, pct: number | null, currency = 'INR'): AssumptionNote | null {
  if (pct === null || !Number.isFinite(pct)) return null;
  const india = currency === 'INR';
  if (kind === 'return') {
    if (pct > 15) return { level: 'optimistic', text: `${pct}% a year for many years is very high. Few broad investments have kept that up for decades; try the plan at ${india ? 10 : 7}% as well.` };
    if (pct > (india ? 12 : 9)) return { level: 'optimistic', text: `${pct}% a year is at the top of long-run results for share-heavy portfolios. Check the plan still works a few points lower.` };
    if (pct < 0) return { level: 'cautious', text: 'A negative return every year is a very gloomy case; useful as a stress test, unlikely as a plan.' };
    return { level: 'ok', text: `${pct}% a year is within the range long-run portfolios have achieved, though no return is certain.` };
  }
  if (kind === 'inflation') {
    if (pct < (india ? 4 : 2)) return { level: 'optimistic', text: `${pct}% inflation is below what prices have usually risen by${india ? ' in India' : ''}; long plans can look too comfortable.` };
    if (pct > (india ? 10 : 7)) return { level: 'cautious', text: `${pct}% inflation for many years would be unusually high; fine as a stress test.` };
    return { level: 'ok', text: `${pct}% is a reasonable long-run inflation assumption.` };
  }
  if (kind === 'loanRate') {
    if (pct < (india ? 6 : 2)) return { level: 'optimistic', text: `A ${pct}% loan rate is lower than most lenders charge today; check the offer letter.` };
    if (pct > 24) return { level: 'cautious', text: `${pct}% a year is very expensive borrowing; paying this off usually beats any investment.` };
    return { level: 'ok', text: `${pct}% is within normal lending rates.` };
  }
  if (pct > 12) return { level: 'optimistic', text: `Pay rising ${pct}% every year for decades is rare; most careers flatten out.` };
  return { level: 'ok', text: `${pct}% a year is a reasonable pay-rise assumption.` };
}

// ================================================================ contradictions between your own numbers
export interface Check { level: 'error' | 'warn' | 'info'; text: string; to?: string }
/** Finds places where the profile disagrees with itself or with results elsewhere in the app. */
export function consistencyChecks(p: MoneyProfile, actualXirrPct: number | null): Check[] {
  const out: Check[] = [];
  const inc = householdIncome(p);
  if (p.emiMonthly > inc) out.push({ level: 'error', text: 'Loan instalments are larger than household income. Check the figures, or talk to your lender soon.' });
  if (monthlyBurn(p) + p.monthlyInvesting > inc) out.push({ level: 'warn', text: `Costs, instalments and investing add up to more than income by ${Math.round(monthlyBurn(p) + p.monthlyInvesting - inc).toLocaleString()} a month. Something has to give, or savings are being used up.` });
  if (actualXirrPct !== null && Number.isFinite(actualXirrPct) && p.expectedReturnPct > actualXirrPct + 3)
    out.push({ level: 'warn', text: `Your plans assume ${p.expectedReturnPct}% a year, but your own investments returned ${actualXirrPct.toFixed(1)}% (XIRR). Plans built on the higher figure may fall short.`, to: '/investing' });
  if (p.loanOutstanding > 0 && p.emiMonthly <= 0) out.push({ level: 'warn', text: 'A loan balance is entered but no instalment. Add the instalment so runway and stress tests are right.' });
  if (p.loanOutstanding > 0 && p.emiMonthly > 0 && !Number.isFinite(monthsLeft(p.loanOutstanding, p.loanRatePct, p.emiMonthly)))
    out.push({ level: 'error', text: 'The instalment does not even cover the interest, so this loan would never be repaid at these figures.' });
  if (p.retireAge <= p.age) out.push({ level: 'info', text: 'Retirement age is not after your current age, so the retirement part assumes you retire now.' });
  const r = checkAssumption('return', p.expectedReturnPct);
  if (r && r.level !== 'ok') out.push({ level: 'info', text: r.text });
  const i = checkAssumption('inflation', p.inflationPct);
  if (i && i.level !== 'ok') out.push({ level: 'info', text: i.text });
  return out;
}

// ================================================================ life events
export interface PlayStep { label: string; to: string; tabKey?: string; tab?: string; why: string }
export interface LifeEvent { id: string; title: string; intro: string; steps: PlayStep[] }
export const LIFE_EVENTS: LifeEvent[] = [
  { id: 'job-loss', title: 'I lost my job or my income dropped', intro: 'First protect cash, then the loans, then plan the gap.', steps: [
    { label: 'See how many months your cash lasts', to: '/my-money', tabKey: 'fis.mm.tab', tab: 'runway', why: 'Know your deadline before anything else.' },
    { label: 'Stress test: no income for 6 months', to: '/my-money', tabKey: 'fis.mm.tab', tab: 'runway', why: 'Shows whether the loans can still be paid.' },
    { label: 'Find subscriptions and spending to cut', to: '/my-money', tabKey: 'fis.mm.tab', tab: 'spend', why: 'Paste a bank statement; forgotten subscriptions are listed.' },
    { label: 'Talk to the lender early', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'loan', why: 'A longer term lowers the instalment; see what it costs.' },
  ] },
  { id: 'marriage', title: 'Getting married', intro: 'Two incomes, shared goals and new people depending on you.', steps: [
    { label: 'Add your partner’s income to the profile', to: '/my-money', tabKey: 'fis.mm.tab', tab: 'profile', why: 'Household runway and score use both incomes.' },
    { label: 'Check life cover now that someone depends on you', to: '/investing', tabKey: 'fis.inv.tab', tab: 'insure', why: 'Cover is cheapest when you are young and healthy.' },
    { label: 'Plan the wedding or home fund', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'goal', why: 'The monthly saving needed by a date.' },
    { label: 'Record the big decisions', to: '/my-money', tabKey: 'fis.mm.tab', tab: 'journal', why: 'Review together in a year.' },
  ] },
  { id: 'child', title: 'Having a child', intro: 'Cover first, then the education fund.', steps: [
    { label: 'Raise life and health cover', to: '/investing', tabKey: 'fis.inv.tab', tab: 'insure', why: 'One more person depends on your income.' },
    { label: 'Education fund: monthly saving needed', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'goal', why: 'Education costs usually rise faster than general prices.' },
    { label: 'Re-check your health score', to: '/my-money', tabKey: 'fis.mm.tab', tab: 'score', why: 'Dependants change what counts as enough.' },
  ] },
  { id: 'home', title: 'Buying a home', intro: 'Decide with numbers, then choose the loan, then plan prepayment.', steps: [
    { label: 'Rent or buy?', to: '/investing', tabKey: 'fis.inv.tab', tab: 'rentbuy', why: 'Wealth after some years either way.' },
    { label: 'Decode the loan offer', to: '/protect', tabKey: 'fis.protect.tab', tab: 'loan', why: 'The true yearly cost including fees.' },
    { label: 'Compare two loan offers', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'loans', why: 'The lower rate is not always cheaper.' },
    { label: 'Prepay or invest later?', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'prepay', why: 'Decide what to do with spare money each month.' },
  ] },
  { id: 'business', title: 'Starting a business', intro: 'Price right, keep cash, look bankable.', steps: [
    { label: 'Set your price or hourly rate', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'rate', why: 'Cover your pay, costs and tax.' },
    { label: 'Break-even', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'breakeven', why: 'The sales needed before you make a profit.' },
    { label: 'How a lender will see you', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'lender', why: 'Fix red items before applying for credit.' },
    { label: 'Compliance dates', to: '/calendar', why: 'Never miss a filing.' },
  ] },
  { id: 'retire', title: 'Getting close to retirement', intro: 'Test the plan against bad markets, then protect the first years.', steps: [
    { label: 'Will my money last?', to: '/investing', tabKey: 'fis.inv.tab', tab: 'monte', why: '2,000 random futures, not one average.' },
    { label: 'Retirement fund needed', to: '/investing', tabKey: 'fis.inv.tab', tab: 'retire', why: 'The target and the monthly saving.' },
    { label: 'Find hidden fees', to: '/protect', tabKey: 'fis.protect.tab', tab: 'fees', why: 'Fees eat a large share of a long retirement.' },
  ] },
  { id: 'windfall', title: 'Received a bonus or windfall', intro: 'Safety first, then dear debt, then long-term.', steps: [
    { label: 'Top up the emergency fund', to: '/my-money', tabKey: 'fis.mm.tab', tab: 'runway', why: 'Six months of costs first.' },
    { label: 'Prepay or invest?', to: '/calculators', tabKey: 'fis.calc.tab', tab: 'prepay', why: 'Compare the loan rate with the return you expect.' },
    { label: 'Check any offer you are given', to: '/protect', tabKey: 'fis.protect.tab', tab: 'scam', why: 'Windfalls attract too-good-to-be-true offers.' },
  ] },
];

// ================================================================ decision journal
export interface Decision { id: string; made: string; title: string; expected: string; reviewOn: string; outcome?: string; reviewedOn?: string }
/** Decisions whose review date has come and that have not been reviewed yet, oldest first. */
export function dueReviews(list: Decision[], today: string): Decision[] {
  return list.filter((d) => !d.reviewedOn && d.reviewOn <= today).sort((a, b) => a.reviewOn.localeCompare(b.reviewOn));
}
export function addMonths(iso: string, months: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}

// ================================================================ spending from a bank statement
export const CATEGORIES: { name: string; words: string[] }[] = [
  { name: 'Salary and income', words: ['salary', 'sal ', 'payroll', 'interest credit', 'int.pd', 'dividend', 'refund', 'cashback'] },
  { name: 'Investments', words: ['sip', 'mutual fund', 'zerodha', 'groww', 'ppf', 'nps', 'kuvera', 'coin', 'upstox', 'smallcase', 'etf'] },
  { name: 'Loan and rent', words: ['emi', 'loan', 'rent', 'housing', 'nach', 'ecs'] },
  { name: 'Food and groceries', words: ['swiggy', 'zomato', 'restaurant', 'cafe', 'grocery', 'bigbasket', 'blinkit', 'zepto', 'dmart', 'instamart', 'food', 'bakery', 'supermarket'] },
  { name: 'Transport and fuel', words: ['uber', 'ola', 'rapido', 'fuel', 'petrol', 'diesel', 'hpcl', 'iocl', 'bpcl', 'metro', 'irctc', 'fastag', 'parking', 'airline', 'indigo'] },
  { name: 'Bills and utilities', words: ['electricity', 'bescom', 'tneb', 'msedcl', 'water', 'gas', 'recharge', 'airtel', 'jio', 'vodafone', 'vi ', 'broadband', 'dth', 'bill'] },
  { name: 'Subscriptions and fun', words: ['netflix', 'prime', 'hotstar', 'spotify', 'youtube', 'apple.com', 'google play', 'bookmyshow', 'movie', 'gaming', 'subscription'] },
  { name: 'Shopping', words: ['amazon', 'flipkart', 'myntra', 'ajio', 'meesho', 'nykaa', 'mall', 'store', 'shop'] },
  { name: 'Health', words: ['pharmacy', 'medical', 'hospital', 'clinic', 'apollo', 'medplus', '1mg', 'pharmeasy', 'diagnostic', 'lab'] },
  { name: 'Insurance', words: ['insurance', 'lic', 'premium', 'policy'] },
  { name: 'Education', words: ['school', 'college', 'tuition', 'fees', 'course', 'udemy', 'byju'] },
  { name: 'Cash withdrawals', words: ['atm', 'cash wdl', 'cash withdrawal'] },
];
export function categorise(description: string): string {
  const d = ` ${description.toLowerCase()} `;
  for (const c of CATEGORIES) if (c.words.some((w) => d.includes(w))) return c.name;
  return 'Other and transfers';
}

export interface Txn { date: string; description: string; amount: number; category: string }
const DATE_RE = /(\d{4}-\d{2}-\d{2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})/;
const toIso = (s: string): string => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s);
  if (!m) return s;
  const y = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};
const num = (s: string) => {
  // Banks write "500.00 Dr" for money out and "500.00 Cr" for money in.
  const side = /\d\s*(cr|dr)\.?$/i.exec(s)?.[1].toLowerCase();
  const t = s.replace(/\s*(cr|dr)\.?$/i, '').replace(/[₹$€£,\s]/g, '').replace(/^\((.*)\)$/, '-$1');
  if (!/^[-+]?\d+(\.\d+)?$/.test(t)) return NaN;
  return side === 'dr' ? -Math.abs(Number(t)) : Number(t);
};
const isBlank = (s: string) => s === '' || s === '-';
const isAmount = (s: string) => isBlank(s) || Number.isFinite(num(s));
const amountOf = (s: string) => (isBlank(s) ? 0 : num(s));

interface Columns { count: number; debit: number; credit: number; amount: number; balance: number }
/** Column positions from a heading row such as "Date, Narration, Withdrawal, Deposit, Balance". */
function headerColumns(parts: string[]): Columns | null {
  const find = (re: RegExp) => parts.findIndex((p, i) => i > 0 && re.test(p));
  const c = {
    count: parts.length, balance: find(/\bbal(ance)?\b/i), debit: find(/\b(debits?|withdrawals?|dr|paid out|money out)\b/i),
    credit: find(/\b(credits?|deposits?|cr|paid in|money in)\b/i), amount: find(/\bamount\b/i),
  };
  // "Withdrawal amount" and "Deposit amount" are two columns; "Amount (Dr/Cr)" is one.
  const two = c.debit > 0 && c.credit > 0 && c.debit !== c.credit;
  if (!two && c.amount < 0) return null;
  return two ? c : { ...c, debit: -1, credit: -1 };
}

/**
 * Lines "date, description, amount" (spending negative) or "date, description, debit, credit", each with or without a running
 * balance at the end. Headings are skipped, and used to tell the columns apart when there are any.
 */
export function parseStatement(text: string): { txns: Txn[]; skipped: string[] } {
  const skipped: string[] = [];
  const rows: { line: string; date: string; parts: string[] }[] = [];
  let head: Columns | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = joinThousands(line).split(/\t|;|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((x) => x.trim().replace(/^"|"$/g, ''));
    const dm = DATE_RE.exec(parts[0] ?? '');
    if (!dm || parts.length < 3) {
      if (!dm && !rows.length) head = headerColumns(parts) ?? head;
      skipped.push(line);
      continue;
    }
    rows.push({ line, date: toIso(dm[1]), parts });
  }

  const tail = (r: { parts: string[] }, back: number) => r.parts[r.parts.length - back];
  const pairs = rows.filter((r) => r.parts.length >= 4 && isAmount(tail(r, 2)) && isAmount(tail(r, 1)));
  // Without headings: money cannot go out and in on the same line, so two filled numbers are an amount and a balance.
  const amountAndBalance = !!pairs.length && pairs.every((r) => !isBlank(tail(r, 2)) && !isBlank(tail(r, 1)))
    && pairs.some((r) => amountOf(tail(r, 2)) < 0 || (amountOf(tail(r, 2)) !== 0 && amountOf(tail(r, 1)) !== 0));
  const debitCreditBalance = !!rows.length && rows.every((r) => r.parts.length >= 5 && [3, 2, 1].every((b) => isAmount(tail(r, b))) && !isBlank(tail(r, 1))
    && (amountOf(tail(r, 3)) !== 0) !== (amountOf(tail(r, 2)) !== 0));

  const read = rows.map((r) => {
    const n = r.parts.length;
    let debit = -1, credit = -1, amount = -1, balance = -1;
    if (head && head.count === n) ({ debit, credit, amount, balance } = head);
    else if (debitCreditBalance) [debit, credit, balance] = [n - 3, n - 2, n - 1];
    else if (pairs.includes(r)) {
      if (amountAndBalance) [amount, balance] = [n - 2, n - 1];
      else [debit, credit] = [n - 2, n - 1];
    } else amount = n - 1;
    const used = [debit, credit, amount, balance].filter((i) => i > 0);
    const description = r.parts.slice(1, Math.min(...used)).join(', ');
    const value = debit > 0 ? amountOf(r.parts[credit]) - Math.abs(amountOf(r.parts[debit])) : num(r.parts[amount]);
    const signed = debit > 0 || value < 0 || /\d\s*(cr|dr)\.?$/i.test(r.parts[amount] ?? '');
    return { ...r, description, value, signed, balance: balance > 0 ? num(r.parts[balance]) : NaN };
  });

  // Amounts without a sign next to a running balance: the balance going up or down says which way the money went.
  if (read.length > 1 && read.every((r) => !r.signed && Number.isFinite(r.balance))) {
    const signFrom = (step: 1 | -1) => read.map((r, i) => {
      const before = read[i - step];
      const change = before ? r.balance - before.balance : NaN;
      return Math.abs(Math.abs(change) - r.value) < 0.011 ? Math.sign(change) : 0;
    });
    const [oldestFirst, newestFirst] = [signFrom(1), signFrom(-1)];
    const known = (x: number[]) => x.filter(Boolean).length;
    const signs = known(newestFirst) > known(oldestFirst) ? newestFirst : oldestFirst;
    // A line whose direction cannot be worked out (usually the oldest) is reported as skipped, not guessed.
    if (known(signs)) read.forEach((r, i) => { r.value = signs[i] ? signs[i] * r.value : NaN; });
  }

  const txns: Txn[] = [];
  for (const r of read) {
    if (!Number.isFinite(r.value)) { skipped.push(r.line); continue; }
    txns.push({ date: r.date, description: r.description, amount: r.value, category: categorise(r.description) });
  }
  return { txns, skipped };
}

/** Totals by category, money in and out, and repeating payments that look like subscriptions. */
export function spendingSummary(txns: Txn[]) {
  const moneyIn = txns.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
  const moneyOut = -txns.filter((t) => t.amount < 0).reduce((a, t) => a + t.amount, 0);
  const byCat = new Map<string, number>();
  for (const t of txns) if (t.amount < 0) byCat.set(t.category, (byCat.get(t.category) ?? 0) - t.amount);
  const categories = [...byCat.entries()].map(([name, total]) => ({ name, total, share: moneyOut > 0 ? (total / moneyOut) * 100 : 0 })).sort((a, b) => b.total - a.total);
  // Same payee (first two words) seen in two or more different months with amounts within 10% of each other.
  const key = (d: string) => d.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).join(' ');
  const groups = new Map<string, Txn[]>();
  for (const t of txns) if (t.amount < 0 && key(t.description)) groups.set(key(t.description), [...(groups.get(key(t.description)) ?? []), t]);
  const repeating = [...groups.entries()].filter(([, g]) => {
    const months = new Set(g.map((t) => t.date.slice(0, 7)));
    if (months.size < 2) return false;
    const amts = g.map((t) => -t.amount);
    return Math.max(...amts) <= Math.min(...amts) * 1.1;
  }).map(([, g]) => ({ payee: g[0].description, monthly: -g[g.length - 1].amount, times: g.length, yearly: -g[g.length - 1].amount * 12 })).sort((a, b) => b.yearly - a.yearly);
  const months = new Set(txns.map((t) => t.date.slice(0, 7))).size || 1;
  return { moneyIn, moneyOut, net: moneyIn - moneyOut, categories, repeating, months };
}

// ================================================================ too good to be true
export type Per = 'day' | 'week' | 'month' | 'year';
const PER_YEAR: Record<Per, number> = { day: 365, week: 52, month: 12, year: 1 };
export const SCAM_FLAGS = [
  { id: 'guaranteed', text: 'The return is "guaranteed" or "risk-free"' },
  { id: 'recruit', text: 'You earn more by bringing in friends or family' },
  { id: 'urgent', text: 'You are pushed to decide quickly or keep it secret' },
  { id: 'unregistered', text: 'The firm is not registered with the market or banking regulator' },
  { id: 'crypto', text: 'Payment only in crypto, gift cards or to a personal account' },
  { id: 'withdraw', text: 'Taking money out is hard, delayed or needs a "fee" first' },
  { id: 'vague', text: 'Nobody can explain clearly how the money is earned' },
] as const;

/** Turns a promised return into a yearly figure and compares it with a safe rate the user trusts (a bank deposit, say). */
export function tooGoodToBeTrue(promisedPct: number, per: Per, safeRatePct: number, flags: string[]) {
  const n = PER_YEAR[per];
  const yearlyPct = (Math.pow(1 + promisedPct / 100, n) - 1) * 100;
  const doubleYears = yearlyPct > 0 ? Math.log(2) / Math.log(1 + yearlyPct / 100) : Infinity;
  const times = safeRatePct > 0 ? yearlyPct / safeRatePct : Infinity;
  const score = (yearlyPct > 30 ? 3 : yearlyPct > 18 ? 2 : yearlyPct > 12 ? 1 : 0) + flags.length;
  const level: 'danger' | 'caution' | 'plausible' = score >= 4 || yearlyPct > 50 ? 'danger' : score >= 2 ? 'caution' : 'plausible';
  return { yearlyPct, doubleYears, times, level, score };
}

// ================================================================ hidden fees
/** Growth of a lump sum plus monthly investing, with a yearly fee taken from the return. */
export function growWithFee(lump: number, monthly: number, years: number, grossPct: number, feePct: number): number {
  const r = Math.pow(1 + (grossPct - feePct) / 100, 1 / 12) - 1;
  let v = lump;
  for (let m = 0; m < Math.round(years * 12); m++) v = v * (1 + r) + monthly;
  return v;
}
export function feeDrag(lump: number, monthly: number, years: number, grossPct: number, feePct: number, cheaperFeePct: number) {
  const withFee = growWithFee(lump, monthly, years, grossPct, feePct);
  const cheaper = growWithFee(lump, monthly, years, grossPct, cheaperFeePct);
  const noFee = growWithFee(lump, monthly, years, grossPct, 0);
  return { withFee, cheaper, noFee, lostToFees: noFee - withFee, savedBySwitching: cheaper - withFee, shareLost: noFee > 0 ? ((noFee - withFee) / noFee) * 100 : 0 };
}

// ================================================================ loan offer decoder
export interface LoanOffer { amount: number; ratePct: number; rateType: 'reducing' | 'flat'; years: number; feePct: number; otherFees: number }
/** Monthly rate that makes the money received equal the instalments paid (bisection; instalments at each month end). */
export function monthlyIrr(received: number, payment: number, months: number): number {
  if (received <= 0 || payment <= 0 || months <= 0) return NaN;
  const pv = (r: number) => (r === 0 ? payment * months : payment * (1 - Math.pow(1 + r, -months)) / r);
  if (pv(0) < received) return NaN; // pays back less than received
  let lo = 0, hi = 1;
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (pv(mid) > received) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
/** What the offer really costs. A flat rate charges interest on the full amount for the whole term, so it is far dearer than it sounds;
 * fees taken at the start mean you receive less but repay the same. */
export function decodeLoan(o: LoanOffer) {
  const months = Math.round(o.years * 12);
  const emi = o.rateType === 'flat' ? (o.amount + o.amount * (o.ratePct / 100) * o.years) / months : emiForMonths(o.amount, o.ratePct, months);
  const fees = o.amount * (o.feePct / 100) + o.otherFees;
  const received = o.amount - fees;
  const r = monthlyIrr(received, emi, months);
  const totalPaid = emi * months;
  return {
    emi, months, fees, received, totalPaid, totalCost: totalPaid - received,
    trueRatePct: r * 1200, effectiveYearlyPct: (Math.pow(1 + r, 12) - 1) * 100,
    advertisedPct: o.ratePct,
  };
}

// ================================================================ typed sums in the search box
export interface QuickAnswer { title: string; answer: number; unit: 'money' | 'percent' | 'years'; detail: string }
const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, cr: 1e7, crore: 1e7, crores: 1e7, m: 1e6, mn: 1e6, million: 1e6, b: 1e9, bn: 1e9, billion: 1e9 };

/** Reads amounts like "50 lakh", "2.5cr", "10k", rates like "9%" and terms like "20y" or "240m" from free text. */
function tokens(text: string) {
  const t = text.toLowerCase().replace(/,/g, '');
  const amounts: number[] = [];
  const rates: number[] = [];
  let years: number | null = null;
  const re = /(\d+(?:\.\d+)?)\s*(%|years?|yrs?|y|months?|mos?|mo|lakhs?|lac|l|crores?|cr|k|thousand|m(?:n|illion)?|b(?:n|illion)?)?(?![a-z])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const v = Number(m[1]);
    const u = m[2] ?? '';
    if (u === '%') rates.push(v);
    else if (/^(y|yr|yrs|year|years)$/.test(u)) years = v;
    else if (/^(mo|mos|month|months)$/.test(u)) years = v / 12;
    else if (u && SCALE[u] !== undefined) amounts.push(v * SCALE[u]);
    else amounts.push(v);
  }
  return { amounts, rates, years };
}

/** Answers short typed or spoken sums: "emi 50 lakh 9% 20y", "sip 10k 12% 15y", "cagr 100 250 5y", "fd 1 lakh 7% 5y", "inflation 1 lakh 6% 10y", "double 8%". */
export function quickAnswer(text: string): QuickAnswer | null {
  const t = text.toLowerCase().trim();
  const { amounts, rates, years } = tokens(t);
  const has = (...w: string[]) => w.some((x) => new RegExp(`\\b${x}\\b`).test(t));
  if (has('emi', 'instalment', 'installment', 'loan') && amounts.length >= 1 && rates.length >= 1 && years) {
    const emi = emiForMonths(amounts[0], rates[0], Math.round(years * 12));
    return { title: 'Monthly loan instalment', answer: emi, unit: 'money', detail: `Borrow ${amounts[0].toLocaleString()} at ${rates[0]}% for ${years} years. Total interest: ${Math.round(emi * Math.round(years * 12) - amounts[0]).toLocaleString()}.` };
  }
  if (has('sip', 'monthly', 'invest') && amounts.length >= 1 && rates.length >= 1 && years) {
    // Same convention as the SIP calculators: monthly rate = yearly / 12, paid at the start of each month.
    const i = rates[0] / 1200, n = Math.round(years * 12);
    const fv = i === 0 ? amounts[0] * n : amounts[0] * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
    return { title: 'Value of a monthly investment', answer: fv, unit: 'money', detail: `${amounts[0].toLocaleString()} a month for ${years} years at ${rates[0]}% a year. You put in ${Math.round(amounts[0] * 12 * years).toLocaleString()}.` };
  }
  if (has('cagr', 'growth') && amounts.length >= 2 && years) {
    const g = (Math.pow(amounts[1] / amounts[0], 1 / years) - 1) * 100;
    return { title: 'Yearly growth rate (CAGR)', answer: g, unit: 'percent', detail: `From ${amounts[0].toLocaleString()} to ${amounts[1].toLocaleString()} in ${years} years.` };
  }
  if (has('fd', 'deposit', 'compound', 'grow') && amounts.length >= 1 && rates.length >= 1 && years) {
    const v = amounts[0] * Math.pow(1 + rates[0] / 100, years);
    return { title: 'Value after compounding yearly', answer: v, unit: 'money', detail: `${amounts[0].toLocaleString()} at ${rates[0]}% a year for ${years} years.` };
  }
  if (has('inflation', 'cost', 'future') && amounts.length >= 1 && rates.length >= 1 && years) {
    const v = amounts[0] * Math.pow(1 + rates[0] / 100, years);
    return { title: 'Future cost after inflation', answer: v, unit: 'money', detail: `What costs ${amounts[0].toLocaleString()} today, with prices rising ${rates[0]}% a year for ${years} years.` };
  }
  if (has('double', 'doubles') && rates.length >= 1) {
    const y = Math.log(2) / Math.log(1 + rates[0] / 100);
    return { title: 'Years for money to double', answer: y, unit: 'years', detail: `At ${rates[0]}% a year, compounded yearly.` };
  }
  return null;
}

// ================================================================ how a lender sees a person
export type PersonLight = 'green' | 'amber' | 'red';
export interface PersonInput { incomeMonthly: number; emiMonthly: number; expensesMonthly: number; cashSavings: number; loanOutstanding: number; newRatePct: number; newYears: number }
/** A personal loan officer's first look: share of take-home pay already going to instalments (FOIR), emergency cash,
 * and debt against yearly income, with the largest new loan that keeps instalments at half of take-home pay. */
export function personLenderView(x: PersonInput) {
  const inc = Math.max(0, x.incomeMonthly);
  const foir = inc > 0 ? x.emiMonthly / inc : Infinity;
  const burn = x.expensesMonthly + x.emiMonthly;
  const cashMonths = burn > 0 ? x.cashSavings / burn : Infinity;
  const debtToIncome = inc > 0 ? x.loanOutstanding / (inc * 12) : Infinity;
  const light = (v: number, g: number, a: number, higherBetter: boolean): PersonLight =>
    higherBetter ? (v >= g ? 'green' : v >= a ? 'amber' : 'red') : (v <= g ? 'green' : v <= a ? 'amber' : 'red');
  const rows = [
    { key: 'foir', name: 'Instalments as a share of take-home pay', value: foir * 100, unit: '%', light: light(foir, 0.4, 0.55, false), rule: 'Green at 40% or less, red above 55%', fix: 'Repay or close a small loan first; lenders count every instalment, card dues included.' },
    { key: 'cash', name: 'Emergency cash', value: cashMonths, unit: ' months', light: light(cashMonths, 6, 3, true), rule: 'Green at 6 months of costs and instalments, red below 3', fix: 'Build savings before borrowing more; some lenders ask for bank statements showing a buffer.' },
    { key: 'dti', name: 'Loans owed against yearly income', value: debtToIncome, unit: ' times', light: light(debtToIncome, 3, 5, false), rule: 'Green at 3 times yearly income or less, red above 5 (a home loan alone may go higher)', fix: 'Prepay the dearest loan, or borrow less.' },
  ];
  const overall: PersonLight = rows.some((r) => r.light === 'red') ? 'red' : rows.some((r) => r.light === 'amber') ? 'amber' : 'green';
  const roomEmi = Math.max(0, 0.5 * inc - x.emiMonthly);
  const r = x.newRatePct / 1200;
  const n = Math.max(1, Math.round(x.newYears * 12));
  const maxNewLoan = roomEmi <= 0 ? 0 : r === 0 ? roomEmi * n : (roomEmi * (1 - Math.pow(1 + r, -n))) / r;
  return { rows, overall, roomEmi, maxNewLoan };
}
