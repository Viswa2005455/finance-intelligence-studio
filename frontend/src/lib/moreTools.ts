/** Investing, accounting and costing formulas. Standard textbook methods; every rate is typed in by the person. */
import { emiFor, monthlySavingFor } from './quickCalcs';
import { joinThousands } from './thousands';

/** Finds x in [lo, hi] where f(x) = 0 by halving the interval; null when f does not change sign there. */
export function bisect(f: (x: number) => number, lo: number, hi: number, tol = 1e-10, maxIter = 300): number | null {
  let a = lo, b = hi, fa = f(a);
  const fb = f(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb) || fa * fb > 0) return null;
  for (let i = 0; i < maxIter; i++) {
    const m = (a + b) / 2, fm = f(m);
    if (Math.abs(fm) < tol || (b - a) / 2 < tol) return m;
    if (fa * fm < 0) b = m; else { a = m; fa = fm; }
  }
  return (a + b) / 2;
}

// ---------------------------------------------------------------- XIRR
export interface DatedFlow { date: string; amount: number }
export function parseFlows(text: string): { flows: DatedFlow[]; skipped: string[] } {
  const flows: DatedFlow[] = [];
  const skipped: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(\d{4}-\d{2}-\d{2}|\d{2}[-/]\d{2}[-/]\d{4})\s*[,\t;]\s*(-?[₹]?[\d,]+(?:\.\d+)?)\s*$/.exec(line);
    if (!m) { skipped.push(line); continue; }
    const d = /^\d{4}/.test(m[1]) ? m[1] : (() => { const x = m[1].split(/[-/]/); return `${x[2]}-${x[1]}-${x[0]}`; })();
    const amount = Number(m[2].replace(/[₹,]/g, ''));
    if (Number.isNaN(Date.parse(d)) || !Number.isFinite(amount)) { skipped.push(line); continue; }
    flows.push({ date: d, amount });
  }
  return { flows, skipped };
}
/** Yearly return that makes the dated cash flows worth zero today (money in negative, money out positive), on a 365-day year. */
export function xirr(flows: DatedFlow[]): number | null {
  if (flows.length < 2 || !flows.some((f) => f.amount > 0) || !flows.some((f) => f.amount < 0)) return null;
  const t0 = Math.min(...flows.map((f) => Date.parse(f.date)));
  const years = flows.map((f) => (Date.parse(f.date) - t0) / (365 * 86_400_000));
  const npv = (r: number) => flows.reduce((s, f, i) => s + f.amount / Math.pow(1 + r, years[i]), 0);
  return bisect(npv, -0.9999, 100);
}

// ---------------------------------------------------------------- retirement, real return, insurance
/** Corpus at retirement to pay this year's expenses grown by inflation, paid at the start of each retirement year and earning `postReturnPct`. */
export function retirementPlan(annualExpenses: number, inflationPct: number, yearsToRetire: number, yearsInRetirement: number, preReturnPct: number, postReturnPct: number, savedSoFar: number) {
  const i = inflationPct / 100, r = postReturnPct / 100;
  const firstYear = annualExpenses * Math.pow(1 + i, yearsToRetire);
  let corpus = 0;
  for (let t = 0; t < yearsInRetirement; t++) corpus += firstYear * Math.pow((1 + i) / (1 + r), t);
  return { firstYearExpenses: firstYear, corpus, monthlySaving: monthlySavingFor(corpus, savedSoFar, yearsToRetire, preReturnPct) };
}
export const realReturn = (nominalPct: number, inflationPct: number) => ((1 + nominalPct / 100) / (1 + inflationPct / 100) - 1) * 100;
/** Present value of a level yearly amount for n years at rate r (paid at year end). */
export const annuityPv = (amount: number, years: number, ratePct: number) => {
  const r = ratePct / 100;
  return r === 0 ? amount * years : amount * (1 - Math.pow(1 + r, -years)) / r;
};
/** Cover needed = today's value of the family's yearly needs for the years they depend on you, plus debts, less cover and savings you already have. */
export function insuranceNeed(yearlyNeed: number, years: number, discountPct: number, debts: number, existingCover: number, savings: number) {
  const pv = annuityPv(yearlyNeed, years, discountPct);
  return { pvOfNeeds: pv, need: Math.max(0, pv + debts - existingCover - savings) };
}

// ---------------------------------------------------------------- rent or buy (monthly simulation)
export interface RentBuyInput { price: number; downPayment: number; loanRatePct: number; loanYears: number; maintenancePerYear: number; homeGrowthPct: number; rentPerMonth: number; rentGrowthPct: number; investReturnPct: number; horizonYears: number }
/** Buyer's net worth = home value less loan left. Renter invests the down payment, and each month the amount the buyer pays above the rent. */
export function rentOrBuy(i: RentBuyInput) {
  const loan = Math.max(0, i.price - i.downPayment);
  const emi = emiFor(loan, i.loanRatePct, i.loanYears);
  const months = Math.round(i.horizonYears * 12), loanMonths = Math.round(i.loanYears * 12);
  const rl = i.loanRatePct / 100 / 12, ri = i.investReturnPct / 100 / 12;
  let balance = loan, invest = i.downPayment, rent = i.rentPerMonth;
  for (let m = 1; m <= months; m++) {
    if (m > 1 && (m - 1) % 12 === 0) rent *= 1 + i.rentGrowthPct / 100;
    const pay = m <= loanMonths ? emi : 0;
    if (m <= loanMonths) balance = Math.max(0, balance * (1 + rl) - emi);
    invest = invest * (1 + ri) + (pay + i.maintenancePerYear / 12 - rent);
  }
  const home = i.price * Math.pow(1 + i.homeGrowthPct / 100, i.horizonYears);
  const buyer = home - balance, renter = invest;
  return { emi, homeValue: home, loanLeft: balance, buyerWorth: buyer, renterWorth: renter, better: buyer > renter ? 'buy' as const : renter > buyer ? 'rent' as const : 'same' as const };
}

// ---------------------------------------------------------------- bonds, dividend discount, comparables
/** Price of a bond paying `couponPct` of face a year in `freq` instalments, at a yearly yield, with `years` left. */
export function bondPrice(face: number, couponPct: number, yieldPct: number, years: number, freq = 2) {
  const n = Math.round(years * freq), c = face * couponPct / 100 / freq, y = yieldPct / 100 / freq;
  let price = 0, weighted = 0;
  for (let t = 1; t <= n; t++) {
    const cf = c + (t === n ? face : 0);
    const pv = cf / Math.pow(1 + y, t);
    price += pv; weighted += (t / freq) * pv;
  }
  const macaulay = price > 0 ? weighted / price : 0;
  return { price, macaulay, modified: macaulay / (1 + y) };
}
export function yieldToMaturity(price: number, face: number, couponPct: number, years: number, freq = 2) {
  const y = bisect((x) => bondPrice(face, couponPct, x * 100, years, freq).price - price, -0.5, 2);
  return y === null ? null : y * 100;
}
/** Gordon growth: value = next year's dividend / (required return - growth). Needs required return above growth. */
export function dividendDiscount(lastDividend: number, growthPct: number, requiredPct: number) {
  if (requiredPct <= growthPct) return null;
  const d1 = lastDividend * (1 + growthPct / 100);
  return { nextDividend: d1, value: d1 / ((requiredPct - growthPct) / 100) };
}
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n === 0 ? null : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
/** Peers as lines "name, EV/EBITDA, P/E". Uses the median multiple, which a single odd peer cannot drag. */
export function comparables(text: string, ebitda: number, netIncome: number, netDebt: number) {
  const peers: { name: string; evEbitda: number; pe: number }[] = [];
  const skipped: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const p = line.split(/[,\t;]/).map((s) => s.trim());
    const a = Number(p[1]), b = Number(p[2]);
    if (p.length < 3 || !Number.isFinite(a) || !Number.isFinite(b)) { skipped.push(line); continue; }
    peers.push({ name: p[0], evEbitda: a, pe: b });
  }
  const mEv = median(peers.map((x) => x.evEbitda)), mPe = median(peers.map((x) => x.pe));
  return { peers, skipped, medianEvEbitda: mEv, medianPe: mPe,
    equityFromEv: mEv === null ? null : mEv * ebitda - netDebt, equityFromPe: mPe === null ? null : mPe * netIncome };
}

// ---------------------------------------------------------------- cash flow statement (indirect method)
export interface CashFlowInput {
  profitAfterTax: number; depreciation: number; openingReceivables: number; closingReceivables: number; openingInventory: number; closingInventory: number;
  openingPayables: number; closingPayables: number; capex: number; assetSales: number; openingDebt: number; closingDebt: number; equityRaised: number; dividendsPaid: number;
  openingCash: number; closingCash: number;
}
export function cashFlowStatement(i: CashFlowInput) {
  const wc = -(i.closingReceivables - i.openingReceivables) - (i.closingInventory - i.openingInventory) + (i.closingPayables - i.openingPayables);
  const operating = i.profitAfterTax + i.depreciation + wc;
  const investing = -i.capex + i.assetSales;
  const financing = (i.closingDebt - i.openingDebt) + i.equityRaised - i.dividendsPaid;
  const net = operating + investing + financing;
  const expectedClosing = i.openingCash + net;
  return { workingCapitalChange: wc, operating, investing, financing, net, expectedClosing, difference: i.closingCash - expectedClosing };
}

// ---------------------------------------------------------------- journal entries and trial balance
/** Entries separated by a blank line; each line "account, debit, credit". Every entry must balance. */
export function journal(text: string) {
  const entries: { lines: { account: string; dr: number; cr: number }[]; dr: number; cr: number; balanced: boolean }[] = [];
  const skipped: string[] = [];
  let cur: { account: string; dr: number; cr: number }[] = [];
  const close = () => { if (cur.length) { const dr = cur.reduce((a, l) => a + l.dr, 0), cr = cur.reduce((a, l) => a + l.cr, 0); entries.push({ lines: cur, dr, cr, balanced: Math.abs(dr - cr) < 0.005 }); cur = []; } };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { close(); continue; }
    const p = joinThousands(line).split(/[\t;]|,(?=\s*-?[\d.]*\s*(?:,|$))/).map((s) => s.trim());
    const dr = Number((p[1] || '0').replace(/,/g, '')), cr = Number((p[2] || '0').replace(/,/g, ''));
    if (!p[0] || !Number.isFinite(dr) || !Number.isFinite(cr) || dr < 0 || cr < 0 || (dr === 0 && cr === 0)) { skipped.push(line); continue; }
    cur.push({ account: p[0], dr, cr });
  }
  close();
  const tb = new Map<string, number>();
  for (const e of entries) for (const l of e.lines) tb.set(l.account, (tb.get(l.account) ?? 0) + l.dr - l.cr);
  const trial = [...tb.entries()].map(([account, bal]) => ({ account, debit: bal > 0 ? bal : 0, credit: bal < 0 ? -bal : 0 })).sort((a, b) => a.account.localeCompare(b.account));
  const totDr = trial.reduce((a, t) => a + t.debit, 0), totCr = trial.reduce((a, t) => a + t.credit, 0);
  return { entries, skipped, trial, totalDebit: totDr, totalCredit: totCr, allBalanced: entries.every((e) => e.balanced) };
}

// ---------------------------------------------------------------- inventory: FIFO and moving weighted average
/** Lines "buy, quantity, unit cost" or "sell, quantity". Returns cost of goods sold and closing stock under both methods. */
export function inventoryValuation(text: string) {
  const moves: { kind: 'buy' | 'sell'; qty: number; cost: number }[] = [];
  const skipped: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const p = joinThousands(line).split(/[,\t;]/).map((s) => s.trim().toLowerCase());
    const qty = Number(p[1]), cost = Number(p[2] ?? 0);
    if ((p[0] !== 'buy' && p[0] !== 'sell') || !(qty > 0) || (p[0] === 'buy' && !(cost >= 0))) { skipped.push(raw.trim()); continue; }
    moves.push({ kind: p[0] as 'buy' | 'sell', qty, cost: p[0] === 'buy' ? cost : 0 });
  }
  const layers: { qty: number; cost: number }[] = [];
  let fifoCogs = 0, avgQty = 0, avgValue = 0, avgCogs = 0, shortfall = 0;
  for (const m of moves) {
    if (m.kind === 'buy') { layers.push({ qty: m.qty, cost: m.cost }); avgQty += m.qty; avgValue += m.qty * m.cost; continue; }
    let need = m.qty;
    while (need > 0 && layers.length) { const l = layers[0]; const take = Math.min(need, l.qty); fifoCogs += take * l.cost; l.qty -= take; need -= take; if (l.qty === 0) layers.shift(); }
    shortfall += need;
    const avgCost = avgQty > 0 ? avgValue / avgQty : 0;
    const sold = Math.min(m.qty, avgQty);
    avgCogs += sold * avgCost; avgQty -= sold; avgValue -= sold * avgCost;
  }
  const fifoClosing = layers.reduce((a, l) => a + l.qty * l.cost, 0);
  return { fifoCogs, fifoClosing, avgCogs, avgClosing: avgValue, closingQty: layers.reduce((a, l) => a + l.qty, 0), shortfall, skipped };
}

// ---------------------------------------------------------------- audit: sample size and materiality
/** Attribute sampling with no deviations expected: the smallest n with (1 - tolerable rate)^n <= 1 - confidence. */
export function sampleSize(confidencePct: number, tolerableRatePct: number) {
  const c = confidencePct / 100, t = tolerableRatePct / 100;
  if (!(c > 0 && c < 1 && t > 0 && t < 1)) return null;
  return Math.ceil(Math.log(1 - c) / Math.log(1 - t) - 1e-9);
}
export function materiality(benchmark: number, overallPct: number, performancePct: number, triviallyPct: number) {
  const overall = benchmark * overallPct / 100;
  return { overall, performance: overall * performancePct / 100, clearlyTrivial: overall * triviallyPct / 100 };
}

// ---------------------------------------------------------------- standard costing variances
/** Favourable is positive. Price/rate variance = (standard price - actual price) x actual quantity; usage/efficiency = (standard quantity - actual quantity) x standard price. */
export function costVariances(stdQty: number, stdPrice: number, actQty: number, actPrice: number) {
  const price = (stdPrice - actPrice) * actQty;
  const usage = (stdQty - actQty) * stdPrice;
  return { price, usage, total: stdQty * stdPrice - actQty * actPrice };
}
