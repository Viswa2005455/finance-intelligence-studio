/** Holdings and debts typed by the user. Prices are typed too, with the date they were typed; nothing is fetched. */
import { debtPayoff } from './planner';

const r2 = (n: number) => Math.round(n * 100) / 100;
const MS = 86400000;
const utc = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / MS);

export type Kind = 'shares' | 'fund' | 'gold' | 'fd' | 'property' | 'pf' | 'crypto' | 'cash' | 'other';
export const KINDS: Record<Kind, { label: string; locked: boolean; unit: string }> = {
  shares: { label: 'Shares', locked: false, unit: 'shares' }, fund: { label: 'Mutual funds', locked: false, unit: 'units' },
  gold: { label: 'Gold', locked: false, unit: 'grams' }, fd: { label: 'Fixed deposits', locked: true, unit: 'deposit' },
  property: { label: 'Property', locked: true, unit: 'property' }, pf: { label: 'PF and PPF', locked: true, unit: 'account' },
  crypto: { label: 'Crypto (manual value)', locked: false, unit: 'coins' }, cash: { label: 'Cash and foreign currency', locked: false, unit: 'units' },
  other: { label: 'Other', locked: false, unit: 'units' },
};
export interface Holding { id: string; name: string; kind: Kind; units: number; buyPrice: number; price: number; priceDate: string; fx?: number; maturity?: string; ratePct?: number; nominee?: string; expenseRatio?: number }

export const value = (h: Holding) => r2(h.units * h.price * (h.fx && h.fx > 0 ? h.fx : 1));
export const cost = (h: Holding) => r2(h.units * h.buyPrice * (h.fx && h.fx > 0 ? h.fx : 1));
export const gainPct = (h: Holding) => (cost(h) > 0 ? r2(((value(h) - cost(h)) / cost(h)) * 100) : null);
export const total = (list: Holding[]) => r2(list.reduce((a, h) => a + value(h), 0));

export function allocation(list: Holding[]) {
  const t = total(list), m = new Map<Kind, number>();
  for (const h of list) m.set(h.kind, r2((m.get(h.kind) ?? 0) + value(h)));
  return [...m.entries()].map(([kind, v]) => ({ kind, value: v, pct: t ? r2((v / t) * 100) : 0 })).sort((a, b) => b.value - a.value);
}
/** Moves needed to reach a target mix. Positive means put money in. Targets are rescaled to 100. */
export function rebalance(list: Holding[], target: Partial<Record<Kind, number>>) {
  const t = total(list), sum = Object.values(target).reduce((a, b) => a + (b ?? 0), 0);
  if (!t || !sum) return [];
  const now = new Map(allocation(list).map((a) => [a.kind, a.value]));
  const kinds = [...new Set([...now.keys(), ...(Object.keys(target) as Kind[])])];
  return kinds.map((k) => ({ kind: k, move: r2(((target[k] ?? 0) / sum) * t - (now.get(k) ?? 0)) })).filter((x) => Math.abs(x.move) >= 1).sort((a, b) => b.move - a.move);
}
export function liquidSplit(list: Holding[]) {
  const locked = r2(list.filter((h) => KINDS[h.kind].locked).reduce((a, h) => a + value(h), 0));
  return { locked, liquid: r2(total(list) - locked) };
}
export const stalePrices = (list: Holding[], todayISO: string, days = 30) => list.filter((h) => daysBetween(h.priceDate, todayISO) > days);
export const maturing = (list: Holding[], todayISO: string, days = 60) => list.filter((h) => h.maturity && daysBetween(todayISO, h.maturity) >= 0 && daysBetween(todayISO, h.maturity) <= days).sort((a, b) => a.maturity!.localeCompare(b.maturity!));
/** Interest an FD earns to maturity, compounded quarterly. */
export function fdMaturityValue(principal: number, ratePct: number, fromISO: string, toISO: string) {
  const years = Math.max(0, daysBetween(fromISO, toISO)) / 365;
  return r2(principal * (1 + ratePct / 400) ** (4 * years));
}
/** Yearly fund fees from expense ratios typed for each holding. */
export const yearlyFees = (list: Holding[]) => r2(list.reduce((a, h) => a + (h.expenseRatio ? (value(h) * h.expenseRatio) / 100 : 0), 0));

/** Value of a monthly SIP after some years at an assumed yearly return. */
export function sipValue(monthly: number, years: number, ratePct: number) {
  const n = Math.round(years * 12), i = ratePct / 100 / 12;
  return r2(i === 0 ? monthly * n : monthly * (((1 + i) ** n - 1) / i) * (1 + i));
}
/** XIRR of dated cash flows (money in negative, money out positive). Null when it cannot be found. */
export function xirr(flows: { date: string; amount: number }[]): number | null {
  if (flows.length < 2 || !flows.some((f) => f.amount < 0) || !flows.some((f) => f.amount > 0)) return null;
  const t0 = utc([...flows].sort((a, b) => a.date.localeCompare(b.date))[0].date);
  const yrs = flows.map((f) => (utc(f.date) - t0) / MS / 365);
  const npv = (r: number) => flows.reduce((a, f, k) => a + f.amount / (1 + r) ** yrs[k], 0);
  let lo = -0.99, hi = 10;
  if (npv(lo) * npv(hi) > 0) return null;
  for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (npv(lo) * npv(mid) <= 0) hi = mid; else lo = mid; }
  return r2(((lo + hi) / 2) * 100);
}
/** Money needed at retirement: spending grown by inflation, divided by a safe withdrawal rate. */
export function retirementNumber(yearlySpend: number, years: number, inflationPct: number, withdrawalPct: number) {
  const then = yearlySpend * (1 + inflationPct / 100) ** years;
  return { spendThen: Math.round(then), needed: withdrawalPct > 0 ? Math.round(then / (withdrawalPct / 100)) : null };
}
/** Life cover often suggested: about 10 times yearly income, plus debts, less what you already hold. */
export function coverGap(yearlyIncome: number, debts: number, cover: number, multiple = 10) {
  const need = Math.round(yearlyIncome * multiple + debts);
  return { need, gap: Math.max(0, need - cover) };
}
export interface Dividend { id: string; date: string; from: string; amount: number }
export const dividendsByYear = (list: Dividend[]) => {
  const m = new Map<string, number>(); for (const d of list) m.set(d.date.slice(0, 4), r2((m.get(d.date.slice(0, 4)) ?? 0) + d.amount));
  return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([year, total]) => ({ year, total }));
};
/** What a monthly spend would have grown to if invested instead. Hypothetical only. */
export const ifInvested = (monthly: number, years: number, ratePct: number) => sipValue(monthly, years, ratePct);
/** Months of spending the liquid money covers. */
export const monthsCovered = (liquid: number, monthlySpend: number) => (monthlySpend > 0 ? r2(liquid / monthlySpend) : null);

// ------------------------------------------------ debts
export type DebtKind = 'loan' | 'card' | 'bnpl' | 'gold' | 'friend';
export const DEBT_KINDS: Record<DebtKind, string> = { loan: 'Loan', card: 'Credit card', bnpl: 'Buy now, pay later', gold: 'Gold loan', friend: 'Borrowed from a friend' };
export interface DebtItem { id: string; name: string; kind: DebtKind; balance: number; ratePct: number; emi: number; dueDay?: number; limit?: number; cycleDay?: number; docs?: string[] }
export interface Lent { id: string; person: string; amount: number; date: string; back: number; note: string }

export function payoffCompare(list: DebtItem[], extra: number) {
  const d = list.filter((x) => x.balance > 0).map((x) => ({ name: x.name, balance: x.balance, aprPct: x.ratePct, minPayment: x.emi }));
  return { snowball: debtPayoff(d, extra, 'snowball'), avalanche: debtPayoff(d, extra, 'avalanche') };
}
export function debtFreeDate(todayISO: string, months: number) {
  const [y, m] = todayISO.split('-').map(Number); const t = y * 12 + (m - 1) + months;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}
/** Interest saved and months cut by paying a lump sum now, keeping the EMI the same. */
export function prepay(balance: number, ratePct: number, emi: number, lump: number) {
  const run = (b: number) => { let m = 0, int = 0; const i = ratePct / 1200; while (b > 0.005 && m < 1200) { const x = b * i; if (emi <= x) return null; int += x; b = b + x - emi; m++; } return { months: m, interest: int }; };
  const a = run(balance), b = run(Math.max(0, balance - lump));
  if (!a || !b) return null;
  return { monthsSaved: a.months - b.months, interestSaved: r2(a.interest - b.interest) };
}
/** Credit card: utilisation and the interest-free days for a purchase made today. */
export function cardInfo(balance: number, limit: number, cycleDay: number, dueGapDays: number, todayISO: string) {
  const [y, m, d] = todayISO.split('-').map(Number);
  const stmt = d <= cycleDay ? Date.UTC(y, m - 1, cycleDay) : Date.UTC(y, m, cycleDay);
  const due = stmt + dueGapDays * MS;
  return { utilPct: limit > 0 ? r2((balance / limit) * 100) : null, freeDays: Math.round((due - utc(todayISO)) / MS), due: new Date(due).toISOString().slice(0, 10) };
}
/** EMIs due in a month, from each debt's due day. */
export const emiCalendar = (list: DebtItem[]) => list.filter((d) => d.emi > 0 && d.dueDay).map((d) => ({ day: d.dueDay!, name: d.name, emi: d.emi })).sort((a, b) => a.day - b.day);
export const emiShare = (list: DebtItem[], monthlyIncome: number) => (monthlyIncome > 0 ? r2((list.reduce((a, d) => a + d.emi, 0) / monthlyIncome) * 100) : null);
/** Rough interest this year: each balance at its rate for the months left, ignoring payments. An upper estimate. */
export const interestThisYear = (list: DebtItem[]) => r2(list.reduce((a, d) => a + (d.balance * d.ratePct) / 100, 0));
/** Compare keeping a loan with moving it to a new rate with a fee. */
export function refinance(balance: number, oldRate: number, newRate: number, months: number, feePct: number) {
  const emi = (r: number) => { const i = r / 1200; return i === 0 ? balance / months : (balance * i) / (1 - (1 + i) ** -months); };
  const oldCost = emi(oldRate) * months, newCost = emi(newRate) * months + (balance * feePct) / 100;
  return { oldEmi: r2(emi(oldRate)), newEmi: r2(emi(newRate)), saving: r2(oldCost - newCost) };
}
export const LOAN_DOCS = ['Sanction letter', 'Loan agreement', 'Repayment schedule', 'Interest certificate for this year', 'Insurance linked to the loan', 'No-objection certificate on closing'];
export const owedToMe = (list: Lent[]) => list.filter((l) => l.amount - l.back > 0.005).map((l) => ({ ...l, left: r2(l.amount - l.back) }));
