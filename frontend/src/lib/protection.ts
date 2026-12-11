// ---------------------------------------------------------------- policy renewals
export interface Policy { name: string; insurer: string; premium: number; renewOn: string }
export type RenewStatus = 'overdue' | 'soon' | 'ok';
const DAY = 86_400_000;
export function policyRenewals(policies: Policy[], today: Date) {
  const t0 = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return policies
    .map((p) => {
      const d = /^\d{4}-\d{2}-\d{2}$/.test(p.renewOn) ? Date.parse(p.renewOn + 'T00:00:00Z') : NaN;
      const daysLeft = Number.isNaN(d) ? null : Math.round((d - t0) / DAY);
      const status: RenewStatus = daysLeft === null ? 'ok' : daysLeft < 0 ? 'overdue' : daysLeft <= 30 ? 'soon' : 'ok';
      return { ...p, daysLeft, status };
    })
    .sort((a, b) => (a.daysLeft ?? 99999) - (b.daysLeft ?? 99999));
}
export const yearlyPremiums = (policies: Policy[]) => policies.reduce((s, p) => s + Math.max(0, p.premium), 0);

// ---------------------------------------------------------------- how much life cover
export function lifeCoverNeed(i: { annualIncome: number; yearsToCover: number; debts: number; savings: number; existingCover: number }) {
  const need = i.annualIncome * i.yearsToCover + i.debts;
  const gap = Math.max(0, need - i.savings - i.existingCover);
  return { need, gap, covered: gap === 0 };
}

// ---------------------------------------------------------------- health cover gap
export function healthCoverGap(i: { members: number; perPerson: number; existing: number }) {
  const recommended = Math.max(1, i.members) * i.perPerson;
  return { recommended, gap: Math.max(0, recommended - i.existing), enough: i.existing >= recommended };
}

// ---------------------------------------------------------------- term plan or endowment
/** Yearly premium paid at the start of each year, lump sum at the end. Rate that makes both equal. */
export function endowmentReturnPct(yearlyPremium: number, years: number, maturity: number): number {
  if (yearlyPremium <= 0 || years <= 0) return 0;
  const fv = (r: number) => { let s = 0; for (let k = 0; k < years; k++) s += yearlyPremium * Math.pow(1 + r, years - k); return s; };
  let lo = -0.9, hi = 1;
  for (let n = 0; n < 200; n++) { const mid = (lo + hi) / 2; if (fv(mid) < maturity) lo = mid; else hi = mid; }
  return ((lo + hi) / 2) * 100;
}
export function termVsEndowment(i: { termPremium: number; endowPremium: number; years: number; endowMaturity: number; investReturnPct: number }) {
  const diff = Math.max(0, i.endowPremium - i.termPremium);
  const r = i.investReturnPct / 100;
  let invested = 0;
  for (let k = 0; k < i.years; k++) invested += diff * Math.pow(1 + r, i.years - k);
  const endowReturn = endowmentReturnPct(i.endowPremium, i.years, i.endowMaturity);
  return { difference: diff, termAndInvest: invested, endowMaturity: i.endowMaturity, endowReturnPct: endowReturn, termWins: invested > i.endowMaturity };
}
