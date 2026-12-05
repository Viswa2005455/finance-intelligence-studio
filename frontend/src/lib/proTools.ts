/** Advisory tools for accountants, analysts and founders. Every rate and limit is typed in; methods are the commonly used ones and are labelled as such. */

// ---------------------------------------------------------------- project report (term loan, DSCR)
export interface DprInput { revenue1: number; growthPct: number; ebitdaMarginPct: number; depreciation: number; taxPct: number; loan: number; ratePct: number; years: number }
export interface DprYear { year: number; revenue: number; ebitda: number; interest: number; principal: number; pat: number; dscr: number | null; closingLoan: number }
/** Equal yearly principal repayments; interest on the opening balance; tax only on positive profit.
 * DSCR = (profit after tax + depreciation + interest) / (interest + principal). */
export function projectReport(i: DprInput) {
  const years = Math.max(1, Math.round(i.years));
  const principalPerYear = i.loan / years;
  let loan = i.loan;
  let revenue = i.revenue1;
  const rows: DprYear[] = [];
  for (let y = 1; y <= years; y++) {
    if (y > 1) revenue *= 1 + i.growthPct / 100;
    const ebitda = revenue * i.ebitdaMarginPct / 100;
    const interest = loan * i.ratePct / 100;
    const pbt = ebitda - i.depreciation - interest;
    const pat = pbt > 0 ? pbt * (1 - i.taxPct / 100) : pbt;
    const service = interest + principalPerYear;
    const dscr = service > 0 ? (pat + i.depreciation + interest) / service : null;
    loan = Math.max(0, loan - principalPerYear);
    rows.push({ year: y, revenue, ebitda, interest, principal: principalPerYear, pat, dscr, closingLoan: loan });
  }
  const ds = rows.map((r) => r.dscr).filter((d): d is number => d !== null);
  return { rows, averageDscr: ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : null, minimumDscr: ds.length ? Math.min(...ds) : null };
}

// ---------------------------------------------------------------- working-capital limit
/** Two methods banks in India have long used. Turnover method: requirement 25% of projected turnover, of which 5% from the borrower and 20% from the bank.
 * Second method of lending: 75% of current assets less current liabilities other than bank borrowings. */
export function workingCapitalLimit(projectedTurnover: number, currentAssets: number, otherCurrentLiabilities: number) {
  const turnover = { requirement: projectedTurnover * 0.25, borrowerMargin: projectedTurnover * 0.05, bankFinance: projectedTurnover * 0.20 };
  const secondMethod = Math.max(0, currentAssets * 0.75 - otherCurrentLiabilities);
  return { turnover, secondMethod };
}

// ---------------------------------------------------------------- startup valuation
/** VC method: today's post-money value = expected exit value / (1 + target return)^years; pre-money = post-money - investment. */
export function vcMethod(exitValue: number, targetReturnPct: number, years: number, investment: number) {
  const post = exitValue / Math.pow(1 + targetReturnPct / 100, years);
  return { postMoney: post, preMoney: post - investment, investorShare: post > 0 ? investment / post : null };
}
/** Scorecard: the average pre-money value of comparable funded startups, scaled by the weighted sum of how this company compares (1 = as good as average). */
export function scorecard(averagePreMoney: number, factors: { weightPct: number; comparedTo: number }[]) {
  const totalWeight = factors.reduce((a, f) => a + f.weightPct, 0);
  const multiplier = factors.reduce((a, f) => a + (f.weightPct / 100) * f.comparedTo, 0);
  return { value: averagePreMoney * multiplier, multiplier, weightsAddTo100: Math.abs(totalWeight - 100) < 1e-9 };
}
/** Berkus: each element earns a value up to the cap you set; the total is the pre-revenue valuation. */
export function berkus(values: number[], capEach: number) {
  const capped = values.map((v) => Math.max(0, Math.min(v, capEach)));
  return { total: capped.reduce((a, b) => a + b, 0), capped };
}

// ---------------------------------------------------------------- cap table
export interface Round { name: string; preMoney: number; investment: number; newPoolShares: number }
export interface Holder { name: string; shares: number }
/** Price per share = pre-money / fully diluted shares before the round (including any new option pool added before it). */
export function capTable(founders: Holder[], rounds: Round[]) {
  const holders = new Map<string, number>(founders.map((f) => [f.name, f.shares]));
  const steps: { round: string; price: number; newShares: number; postMoney: number; table: { name: string; shares: number; pct: number }[] }[] = [];
  for (const r of rounds) {
    if (r.newPoolShares > 0) holders.set('Option pool', (holders.get('Option pool') ?? 0) + r.newPoolShares);
    const before = [...holders.values()].reduce((a, b) => a + b, 0);
    const price = before > 0 ? r.preMoney / before : 0;
    const newShares = price > 0 ? r.investment / price : 0;
    holders.set(`${r.name} investors`, (holders.get(`${r.name} investors`) ?? 0) + newShares);
    const total = before + newShares;
    steps.push({ round: r.name, price, newShares, postMoney: r.preMoney + r.investment, table: [...holders.entries()].map(([name, shares]) => ({ name, shares, pct: total ? (shares / total) * 100 : 0 })) });
  }
  return steps;
}

// ---------------------------------------------------------------- unit economics
/** Monthly figures. Lifetime value = monthly revenue per customer x gross margin / monthly churn. */
export function unitEconomics(arpuMonthly: number, grossMarginPct: number, monthlyChurnPct: number, cac: number) {
  const contribution = arpuMonthly * grossMarginPct / 100;
  const ltv = monthlyChurnPct > 0 ? contribution / (monthlyChurnPct / 100) : null;
  return { contribution, ltv, ltvToCac: ltv !== null && cac > 0 ? ltv / cac : null, paybackMonths: contribution > 0 ? cac / contribution : null, lifetimeMonths: monthlyChurnPct > 0 ? 100 / monthlyChurnPct : null };
}

// ---------------------------------------------------------------- foreign exchange exposure
/** Net exposure in foreign currency (receivables minus payables) times the rate; a move of shockPct in the rupee changes its value by that share. */
export function fxExposure(receivablesFx: number, payablesFx: number, rate: number, shockPct: number) {
  const net = receivablesFx - payablesFx;
  const valueNow = net * rate;
  return { net, valueNow, rupeeWeakens: net * rate * (1 + shockPct / 100) - valueNow, rupeeStrengthens: net * rate * (1 - shockPct / 100) - valueNow };
}

// ---------------------------------------------------------------- bank reconciliation
export interface Entry { date: string; text: string; amount: number; line: string }
function parseEntries(text: string): { rows: Entry[]; skipped: string[] } {
  const rows: Entry[] = [];
  const skipped: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(\d{4}-\d{2}-\d{2}|\d{2}[-/]\d{2}[-/]\d{4})\s*[,\t;]\s*(.*?)[,\t;]\s*(-?[₹]?[\d,]+(?:\.\d+)?)\s*$/.exec(line);
    if (!m) { skipped.push(line); continue; }
    const d = /^\d{4}/.test(m[1]) ? m[1] : (() => { const x = m[1].split(/[-/]/); return `${x[2]}-${x[1]}-${x[0]}`; })();
    const amount = Number(m[3].replace(/[₹,]/g, ''));
    if (!Number.isFinite(amount) || Number.isNaN(Date.parse(d))) { skipped.push(line); continue; }
    rows.push({ date: d, text: m[2].trim(), amount, line });
  }
  return { rows, skipped };
}
/** Pairs each bank line with a book line of the same amount within `days` days (closest date first). What is left unmatched explains the difference. */
export function bankReconciliation(bankText: string, bookText: string, days = 5) {
  const bank = parseEntries(bankText);
  const book = parseEntries(bookText);
  const used = new Set<number>();
  const matched: { bank: Entry; book: Entry; gapDays: number }[] = [];
  const onlyBank: Entry[] = [];
  for (const b of bank.rows) {
    let best = -1, bestGap = Infinity;
    book.rows.forEach((k, idx) => {
      if (used.has(idx) || Math.abs(k.amount - b.amount) > 0.005) return;
      const gap = Math.abs(Date.parse(k.date) - Date.parse(b.date)) / 86_400_000;
      if (gap <= days && gap < bestGap) { best = idx; bestGap = gap; }
    });
    if (best >= 0) { used.add(best); matched.push({ bank: b, book: book.rows[best], gapDays: Math.round(bestGap) }); } else onlyBank.push(b);
  }
  const onlyBook = book.rows.filter((_, i) => !used.has(i));
  const sum = (xs: Entry[]) => xs.reduce((a, e) => a + e.amount, 0);
  return { matched, onlyBank, onlyBook, bankTotal: sum(bank.rows), bookTotal: sum(book.rows), difference: sum(bank.rows) - sum(book.rows), skipped: [...bank.skipped, ...book.skipped] };
}

// ---------------------------------------------------------------- sensitivity and goal seek on the project report
/** Lowest DSCR over the loan's life for each pair of interest rate and revenue growth. */
export function dscrGrid(i: DprInput, rates: number[], growths: number[]) {
  return growths.map((g) => rates.map((r) => projectReport({ ...i, ratePct: r, growthPct: g }).minimumDscr));
}
/** The largest loan for which the lowest DSCR stays at or above `target`, found by halving the range. Null when even a tiny loan misses it. */
export function maxLoanForDscr(i: DprInput, target: number): number | null {
  const ok = (loan: number) => { const m = projectReport({ ...i, loan }).minimumDscr; return m !== null && m >= target; };
  if (!ok(1)) return null;
  let lo = 1, hi = Math.max(2, i.revenue1 * 50);
  if (ok(hi)) return hi;
  for (let k = 0; k < 200 && hi - lo > 1; k++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; }
  return lo;
}
