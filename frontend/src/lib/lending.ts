export interface Lent { id: string; person: string; amount: number; date: string; due: string; repaid: number; note: string }
export const outstanding = (l: Lent) => Math.max(0, Math.round((l.amount - l.repaid) * 100) / 100);
export const totalOutstanding = (list: Lent[]) => Math.round(list.reduce((s, l) => s + outstanding(l), 0) * 100) / 100;
export const overdue = (l: Lent, todayISO: string) => outstanding(l) > 0 && !!l.due && l.due < todayISO;

/** A polite reminder text for money lent. Tone: 'soft' or 'firm'. */
export function reminderText(l: Lent, fmt: (v: number) => string, tone: 'soft' | 'firm' = 'soft'): string {
  const left = fmt(outstanding(l));
  if (tone === 'soft') return `Hi ${l.person}, hope you are well. A gentle reminder about the ${left} I lent you${l.due ? ` (we had said by ${l.due})` : ''}. Whenever you can, please send it across. Thank you!`;
  return `Hi ${l.person}, the ${left} I lent you${l.due ? ` was due on ${l.due}` : ''} is still pending. Please let me know today when you will pay it back.`;
}

/** Gold loan: simple interest accrued and the loan-to-value on today's gold price. */
export function goldLoan(i: { grams: number; pricePerGram: number; loan: number; ratePct: number; months: number }) {
  const value = i.grams * i.pricePerGram;
  const interest = (i.loan * i.ratePct / 100) * (i.months / 12);
  return { value: Math.round(value), interest: Math.round(interest), toRepay: Math.round(i.loan + interest), ltvPct: value > 0 ? Math.round((i.loan / value) * 1000) / 10 : 0 };
}

export interface Missed { id: string; date: string; what: string; cost: number }
export const missedTotal = (m: Missed[]) => Math.round(m.reduce((s, x) => s + x.cost, 0) * 100) / 100;

/** Debt-to-income: share of monthly income that goes to EMIs. */
export function debtToIncome(income: number, emis: number) {
  const pct = income > 0 ? Math.round((emis / income) * 1000) / 10 : 0;
  const band = pct <= 20 ? 'comfortable' : pct <= 36 ? 'manageable' : pct <= 50 ? 'heavy' : 'risky';
  return { pct, band };
}

/** Interest paid so far on an EMI loan after `paid` instalments. */
export function interestPaidSoFar(principal: number, ratePct: number, years: number, paid: number) {
  const r = ratePct / 1200; const n = years * 12;
  const emi = r === 0 ? principal / n : (principal * r * (1 + r) ** n) / ((1 + r) ** n - 1);
  let bal = principal; let interest = 0;
  for (let k = 0; k < Math.min(paid, n); k++) { const i = bal * r; interest += i; bal -= emi - i; }
  return { emi: Math.round(emi), interestPaid: Math.round(interest), balance: Math.max(0, Math.round(bal)) };
}

/** Milestones for paying down a debt. */
export const payoffMilestones = (start: number, balance: number) => [25, 50, 75, 100].filter((m) => start > 0 && ((start - balance) / start) * 100 >= m);

export function lowerRateScript(bank: string, rate: number, years: number): string {
  return `Hello, I have been a customer of ${bank || 'your bank'} for ${years} year${years === 1 ? '' : 's'} and have paid every EMI on time. My loan is at ${rate}%. I have seen lower offers elsewhere. Can you review my rate, or tell me what it would cost to move to a lower one? Please share the answer in writing.`;
}

export const FORECLOSURE_NOTES = [
  'Ask the lender for the exact foreclosure amount on a named date, in writing.',
  'For floating-rate loans taken by individuals, RBI rules say there is generally no foreclosure charge. Check your own agreement.',
  'Fixed-rate loans may charge a fee. Compare it with the interest you would save.',
  'After closing, collect the no-dues letter and the return of original documents.',
  'Check your credit report a month later to confirm the loan shows as closed.',
];
