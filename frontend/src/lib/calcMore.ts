/** More everyday calculators and planning helpers. Every function states its assumptions in its comment; results are estimates. */
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Future value of a monthly SIP that rises by stepUpPct each year. annualReturnPct is a flat assumption, not a promise. */
export function sipStepUp(monthly: number, annualReturnPct: number, years: number, stepUpPct = 0) {
  const r = annualReturnPct / 100 / 12; let bal = 0, put = 0, m = monthly;
  for (let y = 0; y < years; y++) { for (let k = 0; k < 12; k++) { bal = (bal + m) * (1 + r); put += m; } m *= 1 + stepUpPct / 100; }
  return { invested: r2(put), value: r2(bal), gain: r2(bal - put) };
}
/** Lump sum grown for whole years with yearly compounding. */
export const lumpSum = (amount: number, annualReturnPct: number, years: number) => r2(amount * Math.pow(1 + annualReturnPct / 100, years));
/** Same amount in today's money after inflation. */
export const realValue = (future: number, inflationPct: number, years: number) => r2(future / Math.pow(1 + inflationPct / 100, years));
/** Years to double at a yearly rate (rule of 72, with the exact answer beside it). */
export function doubling(ratePct: number) { return ratePct <= 0 ? null : { rule72: r2(72 / ratePct), exact: r2(Math.log(2) / Math.log(1 + ratePct / 100)) }; }
/** Fixed deposit with quarterly compounding, and a recurring deposit with monthly deposits and quarterly compounding (the usual bank method). */
export const fdMaturity = (p: number, ratePct: number, years: number) => r2(p * Math.pow(1 + ratePct / 400, 4 * years));
export function rdMaturity(monthly: number, ratePct: number, months: number) {
  let total = 0; const q = ratePct / 400;
  for (let i = 1; i <= months; i++) total += monthly * Math.pow(1 + q, ((months - i + 1) / 3));
  return r2(total);
}
/** Gratuity for jobs covered by the Payment of Gratuity Act: last basic+DA x 15/26 x completed years, where a part-year of more than six months
 * counts as a full year, up to the statutory ceiling of ₹20 lakh. Check your own terms. */
export const GRATUITY_CEILING = 2_000_000;
export function gratuity(lastBasicPlusDa: number, yearsServed: number, monthsExtra = 0) {
  const months = Math.round(yearsServed * 12 + monthsExtra), y = Math.floor(months / 12) + (months % 12 > 6 ? 1 : 0);
  return Math.min(GRATUITY_CEILING, r2(lastBasicPlusDa * 15 / 26 * y));
}
export const percentChange = (from: number, to: number) => from === 0 ? null : r2(((to - from) / Math.abs(from)) * 100);
export const discountedPrice = (price: number, discountPct: number) => r2(price * (1 - discountPct / 100));
export const markup = (cost: number, marginPct: number) => marginPct >= 100 ? null : r2(cost / (1 - marginPct / 100));
export const marginPct = (cost: number, price: number) => price === 0 ? null : r2(((price - cost) / price) * 100);
/** Which pack is cheaper per unit? */
export function unitPrice(options: { name: string; price: number; qty: number }[]) {
  const o = options.filter((x) => x.qty > 0).map((x) => ({ ...x, per: r2(x.price / x.qty) })).sort((a, b) => a.per - b.per);
  return { ranked: o, saving: o.length > 1 ? r2(o[o.length - 1].per - o[0].per) : 0 };
}
/** Split a bill with optional tip. The last person takes the odd paisa so the parts add up exactly. */
export function splitBill(total: number, people: number, tipPct = 0) {
  if (people < 1) return null;
  const all = Math.round(total * (1 + tipPct / 100) * 100), base = Math.floor(all / people), rem = all - base * people;
  return { total: all / 100, each: base / 100, last: (base + rem) / 100 };
}
/** Months until a goal is reached by saving the same amount each month (no interest). */
export const monthsToGoal = (target: number, saved: number, perMonth: number) => perMonth <= 0 ? null : Math.max(0, Math.ceil((target - saved) / perMonth));
/** What a small daily habit costs over a year and over ten years at a given yearly return. */
export function habitCost(perDay: number, daysPerYear = 365, returnPct = 0) {
  const yearly = perDay * daysPerYear; let fv = 0; for (let y = 0; y < 10; y++) fv = (fv + yearly) * (1 + returnPct / 100);
  return { yearly: r2(yearly), tenYears: r2(yearly * 10), tenYearsInvested: r2(fv) };
}
export const fuelCost = (km: number, kmPerLitre: number, pricePerLitre: number) => kmPerLitre > 0 ? r2((km / kmPerLitre) * pricePerLitre) : null;

// ---- Planning
/** Months you could live on savings: savings divided by monthly costs. */
export const runwayMonths = (savings: number, monthlyCost: number) => monthlyCost > 0 ? r2(savings / monthlyCost) : null;
/** Money you can spend per day for the rest of the month after bills still to pay. */
export function safeToSpend(balance: number, billsDue: number, daysLeft: number) { const free = balance - billsDue; return { free: r2(free), perDay: daysLeft > 0 ? r2(Math.max(0, free) / daysLeft) : 0, short: free < 0 }; }
/** Straight-line month-end spending guess from the days passed so far. */
export const monthEndSpend = (spentSoFar: number, dayOfMonth: number, daysInMonth: number) => dayOfMonth > 0 ? r2((spentSoFar / dayOfMonth) * daysInMonth) : null;
export interface Event { day: number; amount: number; label: string }
/** Day-by-day balance for N days from a start balance and dated events (negative = money out). Returns the first day it goes below zero. */
export function cashCalendar(start: number, events: Event[], days: number) {
  const bal: number[] = []; let b = start, firstNegative: number | null = null;
  for (let d = 1; d <= days; d++) { b += events.filter((e) => e.day === d).reduce((s, e) => s + e.amount, 0); bal.push(r2(b)); if (b < 0 && firstNegative === null) firstNegative = d; }
  return { balances: bal, firstNegative, lowest: Math.min(start, ...bal) };
}
/** Compare a base plan with "what if" changes to monthly income and costs over N months. */
export function whatIf(base: { income: number; costs: number; savings: number }, change: { income?: number; costs?: number }, months: number) {
  const f = (inc: number, cost: number) => r2(base.savings + (inc - cost) * months);
  const now = f(base.income, base.costs), then = f(base.income + (change.income ?? 0), base.costs + (change.costs ?? 0));
  return { now, then, difference: r2(then - now), runsOut: then < 0 };
}
/** Split a one-off windfall by percentages that must add to 100. */
export function splitWindfall(amount: number, parts: { name: string; pct: number }[]) {
  const total = parts.reduce((s, p) => s + p.pct, 0);
  if (Math.abs(total - 100) > 0.01) return null;
  return parts.map((p) => ({ name: p.name, amount: r2(amount * p.pct / 100) }));
}
/** A yearly cost turned into a monthly saving, with how much should already be set aside this far into the year. */
export function sinkingPlan(yearlyCost: number, monthsPassed: number) { const m = r2(yearlyCost / 12); return { monthly: m, shouldHave: r2(m * monthsPassed) }; }

// ---- Budget methods
/** 50/30/20: how your actual needs, wants and saving compare with 50%, 30% and 20% of take-home pay. A rough guide, not a rule. */
export function fiftyThirtyTwenty(income: number, needs: number, wants: number) {
  if (income <= 0) return null;
  const saving = income - needs - wants, pct = (x: number) => r2((x / income) * 100);
  return { target: { needs: r2(income * .5), wants: r2(income * .3), saving: r2(income * .2) }, actual: { needs, wants, saving: r2(saving) }, pct: { needs: pct(needs), wants: pct(wants), saving: pct(saving) } };
}
/** Zero-based: income minus every planned amount. Zero means every rupee has a job. */
export const zeroBased = (income: number, planned: number[]) => { const left = r2(income - planned.reduce((s, x) => s + x, 0)); return { left, status: left === 0 ? 'balanced' : left > 0 ? 'unassigned' : 'overplanned' } as const; };
/** Carry unspent budget into next month (never a negative carry unless allowDebt). */
export const rollover = (budget: number, spent: number, carried = 0, allowDebt = false) => { const left = r2(budget + carried - spent); return { left, nextCarry: allowDebt ? left : Math.max(0, left) }; };
/** Lean-month plan: keep essentials, drop the rest, and say how much that frees. */
export function leanPlan(costs: { name: string; amount: number; essential: boolean }[]) {
  const keep = costs.filter((c) => c.essential), drop = costs.filter((c) => !c.essential);
  return { keep: r2(keep.reduce((s, c) => s + c.amount, 0)), freed: r2(drop.reduce((s, c) => s + c.amount, 0)), dropped: drop.map((c) => c.name) };
}
/** Daily allowance for one category for the rest of the month. */
export const dailyAllowance = (limit: number, spent: number, daysLeft: number) => daysLeft > 0 ? r2(Math.max(0, limit - spent) / daysLeft) : 0;
