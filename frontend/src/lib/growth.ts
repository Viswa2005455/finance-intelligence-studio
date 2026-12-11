import { emiFor } from './quickCalcs';

// ---------------------------------------------------------------- customer value and acquisition cost
export function customerValue(i: { avgOrder: number; ordersPerYear: number; marginPct: number; lifetimeYears: number; acquisitionCost: number }) {
  const yearlyMargin = i.avgOrder * i.ordersPerYear * i.marginPct / 100;
  const lifetimeValue = yearlyMargin * i.lifetimeYears;
  const ratio = i.acquisitionCost > 0 ? lifetimeValue / i.acquisitionCost : Infinity;
  const paybackMonths = yearlyMargin > 0 ? i.acquisitionCost / (yearlyMargin / 12) : Infinity;
  return { yearlyMargin, lifetimeValue, ratio, paybackMonths, verdict: ratio >= 3 ? 'Healthy' : ratio >= 1 ? 'Thin' : 'Losing money on each customer' };
}
export interface Channel { name: string; spend: number; customers: number }
export function acquisition(ch: Channel[]) {
  const rows = ch.map((c) => ({ ...c, cac: c.customers > 0 ? c.spend / c.customers : null }));
  const spend = ch.reduce((s, c) => s + c.spend, 0), cust = ch.reduce((s, c) => s + c.customers, 0);
  const ranked = rows.filter((r) => r.cac !== null).sort((a, b) => (a.cac as number) - (b.cac as number));
  return { rows, blended: cust > 0 ? spend / cust : null, best: ranked[0]?.name ?? null, worst: ranked.length > 1 ? ranked.at(-1)!.name : null };
}

// ---------------------------------------------------------------- sales funnel
export function funnel(stages: { name: string; count: number }[], marketingSpend: number) {
  const rows = stages.map((s, i) => ({ ...s, stepPct: i === 0 ? 100 : stages[i - 1].count > 0 ? s.count / stages[i - 1].count * 100 : 0, overallPct: stages[0].count > 0 ? s.count / stages[0].count * 100 : 0 }));
  let weakest = '';
  let worst = Infinity;
  rows.slice(1).forEach((r) => { if (r.stepPct < worst) { worst = r.stepPct; weakest = `${rows[rows.indexOf(r) - 1].name} to ${r.name}`; } });
  const last = stages.at(-1)?.count ?? 0;
  return { rows, weakest, costPerCustomer: last > 0 ? marketingSpend / last : null, costPerLead: stages[0]?.count ? marketingSpend / stages[0].count : null };
}

// ---------------------------------------------------------------- seasonal sales
export function seasonality(monthly: number[]) {
  const avg = monthly.reduce((s, x) => s + x, 0) / (monthly.length || 1);
  const index = monthly.map((x) => (avg > 0 ? x / avg * 100 : 0));
  const peak = index.indexOf(Math.max(...index)), low = index.indexOf(Math.min(...index));
  return { avg, index, peak, low };
}

// ---------------------------------------------------------------- suppliers
export interface Supplier { name: string; price: number; shippingPerOrder: number; minOrder: number }
export function compareSuppliers(list: Supplier[], annualNeed: number, orderSize: number) {
  return list.map((s) => {
    const size = Math.max(orderSize, s.minOrder, 1);
    const orders = Math.ceil(annualNeed / size);
    const total = s.price * annualNeed + s.shippingPerOrder * orders;
    return { ...s, orders, total, perUnit: annualNeed > 0 ? total / annualNeed : 0 };
  }).sort((a, b) => a.total - b.total);
}
export function reorder(i: { yearlyDemand: number; leadDays: number; safetyDays: number; orderCost: number; holdingCostPerUnit: number }) {
  const daily = i.yearlyDemand / 365;
  const point = daily * (i.leadDays + i.safetyDays);
  const eoq = i.holdingCostPerUnit > 0 ? Math.sqrt(2 * i.yearlyDemand * i.orderCost / i.holdingCostPerUnit) : 0;
  return { daily, reorderPoint: Math.ceil(point), eoq: Math.ceil(eoq), ordersPerYear: eoq > 0 ? i.yearlyDemand / eoq : 0 };
}

// ---------------------------------------------------------------- staff scheduling cost
export interface Shift { role: string; staff: number; hoursPerWeek: number; hourlyWage: number }
export function staffCost(shifts: Shift[], onCostPct: number, monthlySales: number) {
  const weekly = shifts.reduce((s, x) => s + x.staff * x.hoursPerWeek * x.hourlyWage, 0) * (1 + onCostPct / 100);
  const monthly = weekly * 52 / 12;
  return { weekly, monthly, pctOfSales: monthlySales > 0 ? monthly / monthlySales * 100 : 0, hours: shifts.reduce((s, x) => s + x.staff * x.hoursPerWeek, 0) };
}

// ---------------------------------------------------------------- a new shop or branch
export function newShop(i: { setupCost: number; monthlySales: number; grossMarginPct: number; monthlyRent: number; monthlyStaff: number; monthlyOther: number; rampMonths: number }) {
  const matureProfit = i.monthlySales * i.grossMarginPct / 100 - i.monthlyRent - i.monthlyStaff - i.monthlyOther;
  let cum = -i.setupCost, payback: number | null = null, lowest = cum;
  for (let m = 1; m <= 120; m++) {
    const ramp = i.rampMonths > 0 ? Math.min(1, m / i.rampMonths) : 1;
    cum += i.monthlySales * ramp * i.grossMarginPct / 100 - i.monthlyRent - i.monthlyStaff - i.monthlyOther;
    lowest = Math.min(lowest, cum);
    if (payback === null && cum >= 0) payback = m;
  }
  const monthlyFixed = i.monthlyRent + i.monthlyStaff + i.monthlyOther;
  return { matureProfit, payback, cashNeeded: -lowest, breakEvenSales: i.grossMarginPct > 0 ? monthlyFixed / (i.grossMarginPct / 100) : Infinity };
}

// ---------------------------------------------------------------- loan or equity
export function loanVsEquity(i: { need: number; loanRatePct: number; years: number; equityGivenPct: number; valueAtEnd: number }) {
  const emi = emiFor(i.need, i.loanRatePct, i.years);
  const loanCost = emi * Math.round(i.years * 12) - i.need;
  const equityCost = i.valueAtEnd * i.equityGivenPct / 100 - i.need;
  return { emi, loanCost, equityCost, cheaper: loanCost <= equityCost ? 'loan' as const : 'equity' as const, monthlyPressure: emi };
}

// ---------------------------------------------------------------- three-year projection
export function projection(i: { revenue: number; growthPct: [number, number, number]; grossMarginPct: number; opexPctOfRevenue: number; taxPct: number }) {
  let rev = i.revenue;
  return [1, 2, 3].map((y) => {
    rev *= 1 + i.growthPct[y - 1] / 100;
    const gross = rev * i.grossMarginPct / 100, opex = rev * i.opexPctOfRevenue / 100, pbt = gross - opex, tax = Math.max(0, pbt) * i.taxPct / 100;
    return { year: y, revenue: rev, gross, opex, profitBeforeTax: pbt, tax, netProfit: pbt - tax };
  });
}

// ---------------------------------------------------------------- pricing tests and product profit
export function pricingTests(tests: { price: number; units: number }[], unitCost: number) {
  const rows = tests.map((t) => ({ ...t, revenue: t.price * t.units, profit: (t.price - unitCost) * t.units }));
  const best = rows.length ? rows.reduce((a, b) => (b.profit > a.profit ? b : a)) : null;
  return { rows, bestPrice: best?.price ?? null };
}
export function productProfit(items: { name: string; price: number; cost: number; units: number }[]) {
  const rows = items.map((p) => ({ ...p, profit: (p.price - p.cost) * p.units, marginPct: p.price > 0 ? (p.price - p.cost) / p.price * 100 : 0, revenue: p.price * p.units }));
  const total = rows.reduce((s, r) => s + r.profit, 0);
  return rows.sort((a, b) => b.profit - a.profit).map((r, i) => ({ ...r, rank: i + 1, shareOfProfitPct: total ? r.profit / total * 100 : 0 }));
}
