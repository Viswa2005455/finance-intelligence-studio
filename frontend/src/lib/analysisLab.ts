// ---------------------------------------------------------------- break-even
export function breakEven(i: { price: number; variableCost: number; fixedCosts: number }) {
  const unitMargin = i.price - i.variableCost;
  const units = unitMargin > 0 ? i.fixedCosts / unitMargin : Infinity;
  const profitAt = (u: number) => u * unitMargin - i.fixedCosts;
  const top = Number.isFinite(units) ? Math.max(units * 2, 10) : 100;
  const points = Array.from({ length: 21 }, (_, k) => { const u = top * k / 20; return { units: u, revenue: u * i.price, cost: i.fixedCosts + u * i.variableCost }; });
  return { unitMargin, marginPct: i.price > 0 ? unitMargin / i.price * 100 : 0, units, revenue: units * i.price, profitAt, points, possible: unitMargin > 0 };
}

// ---------------------------------------------------------------- Monte Carlo profit
export interface Tri { low: number; likely: number; high: number }
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function triangular(u: number, t: Tri): number {
  const { low: a, likely: c, high: b } = t;
  if (b <= a) return a;
  const f = (c - a) / (b - a);
  return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c));
}
export function simulateProfit(i: { price: Tri; volume: Tri; variableCost: Tri; fixedCosts: number; runs: number; seed: number }) {
  const rnd = mulberry32(i.seed);
  const runs = Math.max(100, Math.min(50_000, Math.round(i.runs)));
  const res: number[] = [];
  for (let k = 0; k < runs; k++) res.push(triangular(rnd(), i.volume) * (triangular(rnd(), i.price) - triangular(rnd(), i.variableCost)) - i.fixedCosts);
  res.sort((x, y) => x - y);
  const q = (p: number) => res[Math.min(res.length - 1, Math.floor(p * res.length))];
  const mean = res.reduce((s, x) => s + x, 0) / res.length;
  const lo = res[0], hi = res[res.length - 1], bins = 20, w = (hi - lo) / bins || 1;
  const hist = Array.from({ length: bins }, (_, b) => ({ from: lo + b * w, to: lo + (b + 1) * w, count: 0 }));
  for (const x of res) hist[Math.min(bins - 1, Math.floor((x - lo) / w))].count++;
  return { runs, mean, p5: q(0.05), p50: q(0.5), p95: q(0.95), probLoss: res.filter((x) => x < 0).length / res.length * 100, hist };
}

// ---------------------------------------------------------------- loan covenants
export interface Covenant { name: string; actual: number; limit: number; kind: 'min' | 'max' }
export function covenantStatus(c: Covenant) {
  const ok = c.kind === 'min' ? c.actual >= c.limit : c.actual <= c.limit;
  const headroomPct = c.limit !== 0 ? (c.kind === 'min' ? (c.actual - c.limit) / Math.abs(c.limit) : (c.limit - c.actual) / Math.abs(c.limit)) * 100 : 0;
  return { ok, headroomPct, tight: ok && headroomPct < 10 };
}

// ---------------------------------------------------------------- credit risk of a customer
export function customerRisk(i: { yearsTrading: number; currentRatio: number; debtToEquity: number; latePaymentsPct: number; disputes: number; creditRequestedVsRevenuePct: number }) {
  let score = 100;
  const notes: string[] = [];
  if (i.yearsTrading < 2) { score -= 15; notes.push('Trading for under two years'); }
  if (i.currentRatio < 1) { score -= 20; notes.push('Current ratio below 1: short-term debts exceed short-term assets'); }
  if (i.debtToEquity > 2) { score -= 15; notes.push('Heavily borrowed (debt over twice equity)'); }
  score -= Math.min(30, Math.round(i.latePaymentsPct * 0.6));
  if (i.latePaymentsPct > 20) notes.push('Pays late more than one time in five');
  score -= Math.min(15, i.disputes * 5);
  if (i.disputes > 0) notes.push(`${i.disputes} past dispute${i.disputes > 1 ? 's' : ''}`);
  if (i.creditRequestedVsRevenuePct > 25) { score -= 10; notes.push('Credit asked for is large next to their sales'); }
  score = Math.max(0, score);
  const band = score >= 75 ? 'Low risk' : score >= 50 ? 'Medium risk' : 'High risk';
  const limitAdvice = score >= 75 ? 'Normal terms' : score >= 50 ? 'Shorter terms or a lower limit' : 'Pay in advance or deposit';
  return { score, band, limitAdvice, notes };
}

// ---------------------------------------------------------------- DuPont
export interface Year { label: string; revenue: number; netIncome: number; assets: number; equity: number }
export function dupont(y: Year) {
  const margin = y.revenue ? y.netIncome / y.revenue : 0, turnover = y.assets ? y.revenue / y.assets : 0, leverage = y.equity ? y.assets / y.equity : 0;
  return { label: y.label, marginPct: margin * 100, turnover, leverage, roePct: margin * turnover * leverage * 100 };
}
export function dupontDriver(rows: ReturnType<typeof dupont>[]) {
  if (rows.length < 2) return null;
  const a = rows[rows.length - 2], b = rows[rows.length - 1];
  const dm = Math.log((b.marginPct || 1e-9) / (a.marginPct || 1e-9)), dt = Math.log(b.turnover / (a.turnover || 1e-9)), dl = Math.log(b.leverage / (a.leverage || 1e-9));
  const arr: [string, number][] = [['profit margin', dm], ['asset turnover', dt], ['leverage', dl]];
  arr.sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
  return { driver: arr[0][0], up: arr[0][1] > 0, roeChange: b.roePct - a.roePct };
}

// ---------------------------------------------------------------- common-size statement
export function commonSize(lines: { label: string; amount: number }[], base: number) {
  return lines.map((l) => ({ ...l, pct: base ? l.amount / base * 100 : 0 }));
}

// ---------------------------------------------------------------- cash bridge
export function cashBridge(opening: number, steps: { label: string; amount: number }[]) {
  let run = opening;
  const bars = [{ label: 'Opening cash', from: 0, to: opening, kind: 'total' as const }];
  for (const s of steps) { bars.push({ label: s.label, from: run, to: run + s.amount, kind: (s.amount >= 0 ? 'up' : 'down') as 'total' }); run += s.amount; }
  bars.push({ label: 'Closing cash', from: 0, to: run, kind: 'total' });
  return { closing: run, bars };
}

// ---------------------------------------------------------------- working-capital days
export interface WcPeriod { label: string; revenue: number; cogs: number; receivables: number; inventory: number; payables: number; days: number }
export function workingCapitalDays(p: WcPeriod) {
  const dso = p.revenue ? p.receivables / p.revenue * p.days : 0;
  const dio = p.cogs ? p.inventory / p.cogs * p.days : 0;
  const dpo = p.cogs ? p.payables / p.cogs * p.days : 0;
  return { label: p.label, dso, dio, dpo, ccc: dso + dio - dpo };
}

// ---------------------------------------------------------------- fraud risk checklist (owners of small businesses)
export const FRAUD_QUESTIONS: { q: string; weight: number }[] = [
  { q: 'One person both handles cash and records it', weight: 3 }, { q: 'Bank statements are not reconciled every month', weight: 3 },
  { q: 'Suppliers can be added or paid by one person alone', weight: 3 }, { q: 'Blank or pre-signed cheques are kept', weight: 2 },
  { q: 'Stock is not counted at least once a year', weight: 2 }, { q: 'Staff rarely take leave, or no one covers their work', weight: 2 },
  { q: 'Refunds, discounts and write-offs need no approval', weight: 2 }, { q: 'Expense claims are paid without receipts', weight: 2 },
  { q: 'Passwords or the accounting login are shared', weight: 1 }, { q: 'Owners never look at the monthly figures', weight: 1 },
];
export function fraudScore(answers: boolean[]) {
  const total = FRAUD_QUESTIONS.reduce((s, q) => s + q.weight, 0);
  const got = FRAUD_QUESTIONS.reduce((s, q, i) => s + (answers[i] ? q.weight : 0), 0);
  const pct = got / total * 100;
  return { got, total, pct, level: pct >= 50 ? 'High exposure' : pct >= 25 ? 'Some exposure' : 'Low exposure' };
}
