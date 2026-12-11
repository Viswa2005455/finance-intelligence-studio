import { debtPayoff, type Debt } from './planner';
import { emiFor } from './quickCalcs';

/** Monthly rate that makes the payments worth the money actually received (bisection). */
function monthlyIrr(received: number, payment: number, months: number): number {
  if (received <= 0 || payment * months <= received) return 0;
  let lo = 0, hi = 1;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const pv = mid === 0 ? payment * months : payment * (1 - Math.pow(1 + mid, -months)) / mid;
    if (pv > received) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// ---------------------------------------------------------------- true cost of a loan, fees included
export interface LoanOffer { principal: number; ratePct: number; years: number; upfrontFee: number; yearlyFee: number }
export function loanTrueCost(o: LoanOffer) {
  const months = Math.round(o.years * 12);
  const emi = emiFor(o.principal, o.ratePct, o.years);
  const payment = emi + o.yearlyFee / 12;
  const received = o.principal - o.upfrontFee;
  const totalPaid = emi * months + o.yearlyFee * o.years + o.upfrontFee;
  const apr = (Math.pow(1 + monthlyIrr(received, payment, months), 12) - 1) * 100;
  return { emi, payment, totalPaid, totalInterest: emi * months - o.principal, totalFees: o.upfrontFee + o.yearlyFee * o.years, costOfBorrowing: totalPaid - o.principal, effectiveAprPct: apr };
}

// ---------------------------------------------------------------- moving a card balance
function cardRun(balance: number, aprAt: (month: number) => number, pay: number) {
  let bal = balance, interest = 0, m = 0;
  while (bal > 0.005 && m < 600) {
    m++;
    const i = bal * aprAt(m) / 100 / 12;
    if (pay <= i && pay < bal) return { finished: false, months: m, interest };
    bal += i; interest += i; bal -= Math.min(bal, pay);
  }
  return { finished: bal <= 0.005, months: m, interest };
}
export function balanceTransfer(i: { balance: number; currentApr: number; promoApr: number; promoMonths: number; feePct: number; afterPromoApr: number; monthlyPay: number }) {
  const stay = cardRun(i.balance, () => i.currentApr, i.monthlyPay);
  const fee = i.balance * i.feePct / 100;
  const move = cardRun(i.balance + fee, (m) => (m <= i.promoMonths ? i.promoApr : i.afterPromoApr), i.monthlyPay);
  return { stay, move, fee, saving: stay.finished && move.finished ? stay.interest - (move.interest + fee) : null };
}

// ---------------------------------------------------------------- fixed or floating rate
/** Floating loan whose rate moves by `changePerYear` points each year; the instalment is reset yearly on the balance left. */
export function fixedVsFloating(i: { principal: number; years: number; fixedPct: number; floatStartPct: number; changePerYear: number }) {
  const fixedEmi = emiFor(i.principal, i.fixedPct, i.years);
  const fixedInterest = fixedEmi * Math.round(i.years * 12) - i.principal;
  let bal = i.principal, interest = 0;
  const path: { year: number; ratePct: number }[] = [];
  for (let y = 0; y < Math.ceil(i.years); y++) {
    const rate = Math.max(0, i.floatStartPct + i.changePerYear * y);
    path.push({ year: y + 1, ratePct: rate });
    const left = i.years - y;
    const emi = emiFor(bal, rate, left);
    for (let m = 0; m < 12 && m < left * 12; m++) { const int = bal * rate / 1200; interest += int; bal -= emi - int; }
  }
  return { fixedEmi, fixedInterest, floatInterest: interest, path, cheaper: interest < fixedInterest ? 'floating' as const : 'fixed' as const, difference: Math.abs(interest - fixedInterest) };
}

// ---------------------------------------------------------------- how much could I borrow
export function eligibility(i: { monthlyIncome: number; existingEmis: number; maxShareOfIncomePct: number; ratePct: number; years: number }) {
  const room = Math.max(0, i.monthlyIncome * i.maxShareOfIncomePct / 100 - i.existingEmis);
  const unit = emiFor(1, i.ratePct, i.years);
  return { room, maxLoan: unit > 0 ? room / unit : 0 };
}

// ---------------------------------------------------------------- merge several debts into one loan
export function consolidation(debts: Debt[], newRatePct: number, years: number, feePct: number) {
  const total = debts.reduce((s, d) => s + d.balance, 0);
  const now = debtPayoff(debts, 0, 'avalanche');
  const fee = total * feePct / 100;
  const emi = emiFor(total + fee, newRatePct, years);
  const newInterest = emi * Math.round(years * 12) - total;
  const nowMonthly = debts.reduce((s, d) => s + d.minPayment, 0);
  return { total, fee, emi, nowMonthly, nowInterest: now.totalInterest, nowMonths: now.months, nowFinished: now.finished, newInterest, newMonths: Math.round(years * 12), saves: now.finished ? now.totalInterest - newInterest : null };
}

// ---------------------------------------------------------------- buy now, pay later
export function payLater(i: { price: number; upfrontPct: number; instalments: number; feePerInstalment: number; monthsBetween: number }) {
  const upfront = i.price * i.upfrontPct / 100;
  const each = (i.price - upfront) / i.instalments + i.feePerInstalment;
  const total = upfront + each * i.instalments;
  // Monthly rate on the amount financed after the first payment, paid every `monthsBetween` months.
  const financed = i.price - upfront;
  const step = Math.max(1, i.monthsBetween);
  let lo = 0, hi = 2;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    let pv = 0;
    for (let n = 1; n <= i.instalments; n++) pv += each / Math.pow(1 + mid, n * step);
    if (pv > financed) lo = mid; else hi = mid;
  }
  const apr = financed > 0 && total > i.price ? (Math.pow(1 + (lo + hi) / 2, 12) - 1) * 100 : 0;
  return { upfront, each, total, extra: total - i.price, aprPct: apr };
}

// ---------------------------------------------------------------- overdraft
export function overdraftCost(i: { averageUsed: number; ratePct: number; daysUsed: number; monthlyFee: number; months: number }) {
  const interest = i.averageUsed * i.ratePct / 100 * i.daysUsed / 365;
  const fees = i.monthlyFee * i.months;
  return { interest, fees, total: interest + fees };
}
