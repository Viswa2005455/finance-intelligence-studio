import { csvCell } from './format';
// ---------------------------------------------------------------- invoice
export interface InvoiceLine { description: string; qty: number; price: number }
export interface InvoiceTotals { subtotal: number; discount: number; taxable: number; tax: number; total: number }

/** Totals for an invoice: line totals, a percentage discount, then tax on what is left. */
export function invoiceTotals(lines: InvoiceLine[], discountPct: number, taxPct: number): InvoiceTotals {
  const subtotal = lines.reduce((s, l) => s + Math.max(0, l.qty) * Math.max(0, l.price), 0);
  const discount = subtotal * Math.min(100, Math.max(0, discountPct)) / 100;
  const taxable = subtotal - discount;
  const tax = taxable * Math.max(0, taxPct) / 100;
  return { subtotal, discount, taxable, tax, total: taxable + tax };
}

export function invoiceCsv(lines: InvoiceLine[], t: InvoiceTotals): string {
  const q = csvCell;
  return ['Description,Quantity,Unit price,Amount',
    ...lines.map((l) => `${q(l.description)},${l.qty},${l.price},${l.qty * l.price}`),
    `Subtotal,,,${t.subtotal}`, `Discount,,,${-t.discount}`, `Tax,,,${t.tax}`, `Total,,,${t.total}`].join('\r\n');
}

// ---------------------------------------------------------------- what people really cost
export interface PayrollInput { headcount: number; grossMonthly: number; employerContribPct: number; benefitsMonthly: number; oneOffYearly: number }

/** Employer cost of a team: salary, employer-side contributions (a rate you type), benefits and yearly extras per person. */
export function payrollCost(i: PayrollInput) {
  const perPersonMonthly = i.grossMonthly * (1 + i.employerContribPct / 100) + i.benefitsMonthly + i.oneOffYearly / 12;
  const monthly = perPersonMonthly * i.headcount;
  return { perPersonMonthly, perPersonYearly: perPersonMonthly * 12, monthly, yearly: monthly * 12, overheadShare: i.grossMonthly > 0 ? perPersonMonthly / i.grossMonthly - 1 : 0 };
}

// ---------------------------------------------------------------- cash runway projection
export interface CashPoint { month: number; cash: number }
/** Month-by-month cash with sales that grow or shrink at a steady rate. Stops after `maxMonths` or when cash runs out. */
export function cashProjection(opening: number, monthlyIncome: number, monthlyCosts: number, growthPct: number, maxMonths = 36) {
  const points: CashPoint[] = [{ month: 0, cash: opening }];
  let cash = opening;
  let income = monthlyIncome;
  let outAt: number | null = null;
  for (let m = 1; m <= maxMonths; m++) {
    cash += income - monthlyCosts;
    income *= 1 + growthPct / 100;
    points.push({ month: m, cash });
    if (cash < 0 && outAt === null) { outAt = m; break; }
  }
  return { points, outAt, lowest: Math.min(...points.map((p) => p.cash)) };
}

// ---------------------------------------------------------------- is a small business ready to borrow?
export interface Readiness {
  yearsTrading: number; marginPct: number; debtServiceCover: number; debtToEquity: number;
  creditBand: 'strong' | 'fair' | 'weak'; hasCollateral: boolean; recordsUpToDate: boolean;
}
export interface ReadinessResult { score: number; verdict: 'Ready' | 'Nearly ready' | 'Not yet'; points: { label: string; got: number; of: number; tip?: string }[] }

/** A plain 100-point checklist of what lenders usually look at. It is a guide to what to fix, not a lender's decision. */
export function loanReadiness(r: Readiness): ReadinessResult {
  const pts = [
    { label: 'Time in business', of: 15, got: r.yearsTrading >= 3 ? 15 : r.yearsTrading >= 2 ? 10 : r.yearsTrading >= 1 ? 5 : 0, tip: 'Lenders prefer two to three years of history.' },
    { label: 'Profit margin', of: 15, got: r.marginPct >= 10 ? 15 : r.marginPct >= 5 ? 10 : r.marginPct > 0 ? 5 : 0, tip: 'Raise prices or cut costs to lift margin.' },
    { label: 'Can it cover the repayments', of: 25, got: r.debtServiceCover >= 1.5 ? 25 : r.debtServiceCover >= 1.25 ? 18 : r.debtServiceCover >= 1 ? 8 : 0, tip: 'Aim for earnings at least 1.25 times the loan payments.' },
    { label: 'Existing debt compared with owners’ money', of: 15, got: r.debtToEquity <= 1 ? 15 : r.debtToEquity <= 2 ? 10 : r.debtToEquity <= 3 ? 5 : 0, tip: 'Pay down debt or add owner capital first.' },
    { label: 'Credit record', of: 15, got: r.creditBand === 'strong' ? 15 : r.creditBand === 'fair' ? 8 : 0, tip: 'Clear late payments and avoid new credit before applying.' },
    { label: 'Security to offer', of: 5, got: r.hasCollateral ? 5 : 0, tip: 'Some loans need an asset as security.' },
    { label: 'Books up to date', of: 10, got: r.recordsUpToDate ? 10 : 0, tip: 'Have recent statements and tax filings ready.' },
  ];
  const score = pts.reduce((s, p) => s + p.got, 0);
  return { score, verdict: score >= 75 ? 'Ready' : score >= 50 ? 'Nearly ready' : 'Not yet', points: pts.map((p) => (p.got < p.of ? p : { ...p, tip: undefined })) };
}

// ---------------------------------------------------------------- discounts
/** Extra units to sell so a discount does not cut total profit. Null when the discount wipes out the unit profit. */
export function discountBreakEven(price: number, unitCost: number, discountPct: number) {
  const margin = price - unitCost;
  const newMargin = price * (1 - discountPct / 100) - unitCost;
  if (margin <= 0 || newMargin <= 0) return null;
  return { margin, newMargin, extraSalesPct: (margin / newMargin - 1) * 100 };
}

// ---------------------------------------------------------------- sales tax / VAT / GST to pay
export interface TaxLine { label: string; net: number; ratePct: number }
/** Tax collected on sales less tax paid on purchases, grouped by rate. Positive means money to pay over. */
export function netTaxPayable(sales: TaxLine[], purchases: TaxLine[]) {
  const sum = (ls: TaxLine[]) => ls.reduce((s, l) => s + Math.max(0, l.net) * Math.max(0, l.ratePct) / 100, 0);
  const output = sum(sales);
  const input = sum(purchases);
  return { output, input, payable: output - input };
}
