import { monthlySavingFor } from './quickCalcs';
import { worldTax, type Country } from './worldTax';
import type { Txn } from './money';

// ---------------------------------------------------------------- paying off several debts
export interface Debt { name: string; balance: number; aprPct: number; minPayment: number }
export interface PayoffResult {
  finished: boolean; months: number; totalInterest: number;
  order: { name: string; month: number }[];
}

/**
 * Pay the minimum on every debt, put all extra money on one debt at a time, and roll each cleared debt's payment forward.
 * Snowball clears the smallest balance first; avalanche clears the highest interest rate first.
 */
export function debtPayoff(debts: Debt[], extraMonthly: number, method: 'snowball' | 'avalanche'): PayoffResult {
  const live = debts.filter((d) => d.balance > 0).map((d) => ({ ...d }));
  const budget = live.reduce((s, d) => s + d.minPayment, 0) + Math.max(0, extraMonthly);
  const order: PayoffResult['order'] = [];
  let totalInterest = 0;
  let month = 0;
  const open = () => live.filter((d) => d.balance > 0.005);
  while (open().length && month < 1200) {
    month += 1;
    for (const d of open()) { const i = d.balance * d.aprPct / 100 / 12; d.balance += i; totalInterest += i; }
    let pool = budget;
    const todo = open();
    for (const d of todo) { const pay = Math.min(d.balance, d.minPayment, pool); d.balance -= pay; pool -= pay; }
    const target = open().sort((a, b) => (method === 'snowball' ? a.balance - b.balance : b.aprPct - a.aprPct))[0];
    for (const d of target ? [target, ...open().filter((x) => x !== target)] : []) {
      if (pool <= 0) break;
      const pay = Math.min(d.balance, pool); d.balance -= pay; pool -= pay;
    }
    for (const d of live) if (d.balance <= 0.005 && !order.some((o) => o.name === d.name)) { d.balance = 0; order.push({ name: d.name, month }); }
    // Nothing can ever clear: payments do not cover the interest.
    if (month === 1200 || (pool >= budget - 0.005 && open().length)) break;
  }
  return { finished: open().length === 0, months: month, totalInterest, order };
}

// ---------------------------------------------------------------- one credit card
export interface CardResult { finished: boolean; months: number; totalInterest: number; firstPayment: number }

/** Months and interest to clear a card paying a fixed amount, or the usual minimum (a share of the balance, never below a floor). */
export function cardPayoff(balance: number, aprPct: number, pay: { fixed: number } | { minPct: number; floor: number }): CardResult {
  let bal = Math.max(0, balance);
  let interest = 0;
  let months = 0;
  let first = 0;
  while (bal > 0.005 && months < 1200) {
    months += 1;
    const i = bal * aprPct / 100 / 12;
    bal += i; interest += i;
    const due = 'fixed' in pay ? pay.fixed : Math.max(pay.floor, bal * pay.minPct / 100);
    const p = Math.min(bal, due);
    if (months === 1) first = p;
    if (p <= i + 1e-9 && p < bal) return { finished: false, months, totalInterest: interest, firstPayment: first };
    bal -= p;
  }
  return { finished: bal <= 0.005, months, totalInterest: interest, firstPayment: first };
}

// ---------------------------------------------------------------- a child's education fund
export function educationFund(costToday: number, yearsAway: number, inflationPct: number, alreadySaved: number, returnPct: number) {
  const futureCost = costToday * Math.pow(1 + inflationPct / 100, Math.max(0, yearsAway));
  const monthly = monthlySavingFor(futureCost, alreadySaved, yearsAway, returnPct);
  return { futureCost, monthly, savedGrows: alreadySaved * Math.pow(1 + returnPct / 100 / 12, Math.round(yearsAway * 12)) };
}

// ---------------------------------------------------------------- what a raise is worth after tax
export function raiseWorth(c: Country, gross: number, raisePct: number) {
  const before = worldTax(c, gross);
  const after = worldTax(c, gross * (1 + raisePct / 100));
  if (!before || !after) return null;
  const grossGain = after.gross - before.gross;
  const netGain = after.takeHome - before.takeHome;
  return { grossGain, netGain, keepShare: grossGain > 0 ? netGain / grossGain : 0, taxBefore: before.total, taxAfter: after.total };
}

// ---------------------------------------------------------------- freelancer: how much to set aside
export function freelancerSetAside(c: Country, yearlyIncome: number, yearlyExpenses: number) {
  const profit = Math.max(0, yearlyIncome - yearlyExpenses);
  const t = worldTax(c, profit);
  if (!t) return null;
  return { profit, tax: t.total, shareOfIncome: yearlyIncome > 0 ? t.total / yearlyIncome : 0, perMonth: t.total / 12, perInvoice: yearlyIncome > 0 ? t.total / yearlyIncome : 0 };
}

// ---------------------------------------------------------------- emergency fund
export function emergencyFund(savings: number, monthlySpend: number, targetMonths: number) {
  const covered = monthlySpend > 0 ? savings / monthlySpend : Infinity;
  const target = monthlySpend * targetMonths;
  return { covered, target, gap: Math.max(0, target - savings), status: covered >= targetMonths ? 'ok' as const : covered >= targetMonths / 2 ? 'building' as const : 'low' as const };
}

// ---------------------------------------------------------------- net worth
export interface NetItem { name: string; amount: number; kind: 'asset' | 'debt' }
export function netWorth(items: NetItem[]) {
  const assets = items.filter((i) => i.kind === 'asset').reduce((s, i) => s + Math.max(0, i.amount), 0);
  const debts = items.filter((i) => i.kind === 'debt').reduce((s, i) => s + Math.max(0, i.amount), 0);
  return { assets, debts, net: assets - debts };
}

// ---------------------------------------------------------------- subscriptions hiding in a statement
export interface Subscription { name: string; times: number; average: number; yearly: number; lastDate: string }

const key = (d: string) => d.toLowerCase().replace(/[0-9#*/\\-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28);
const days = (a: string, b: string) => Math.abs((Date.parse(a) - Date.parse(b)) / 86_400_000);

/** Spending that repeats about once a month for a similar amount, three or more times. */
export function findSubscriptions(txns: Txn[]): Subscription[] {
  const groups = new Map<string, Txn[]>();
  for (const t of txns) if (t.amount < 0) { const k = key(t.description); if (k) groups.set(k, [...(groups.get(k) ?? []), t]); }
  const out: Subscription[] = [];
  for (const [name, list] of groups) {
    if (list.length < 3) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const gaps = sorted.slice(1).map((t, i) => days(t.date, sorted[i].date));
    const monthly = gaps.every((g) => g >= 25 && g <= 35);
    const avg = sorted.reduce((s, t) => s + Math.abs(t.amount), 0) / sorted.length;
    const steady = sorted.every((t) => Math.abs(Math.abs(t.amount) - avg) <= avg * 0.1);
    if (monthly && steady) out.push({ name, times: sorted.length, average: avg, yearly: avg * 12, lastDate: sorted[sorted.length - 1].date });
  }
  return out.sort((a, b) => b.yearly - a.yearly);
}
