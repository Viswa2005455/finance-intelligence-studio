/** Planning tools: prepay or invest, freelancer rate, a lender's view, a Monte Carlo retirement test,
 * calendar export and a paste detector. Every rate is typed in by the user; no tax rule is assumed. */
import { emiFor } from './quickCalcs';

// ---------------------------------------------------------------- prepay the home loan or invest the extra
export interface PrepayInput { outstanding: number; ratePct: number; yearsLeft: number; extraMonthly: number; investReturnPct: number }
export interface PrepayResult {
  emi: number; months: number;
  prepayMonths: number; interestSaved: number;
  /** Wealth at the end of the original term in each case (the loan is fully paid in both). */
  wealthIfPrepay: number; wealthIfInvest: number;
  better: 'prepay' | 'invest' | 'same';
}

/** Month by month. Prepay: the extra goes to principal; once the loan is gone, EMI plus extra is invested.
 * Invest: the EMI runs the full term and the extra is invested every month. Both are compared at the original end date. */
export function prepayVsInvest(i: PrepayInput): PrepayResult {
  const months = Math.max(1, Math.round(i.yearsLeft * 12));
  const r = i.ratePct / 1200, g = i.investReturnPct / 1200;
  const emi = emiFor(i.outstanding, i.ratePct, i.yearsLeft);
  const baseInterest = emi * months - i.outstanding;

  let bal = i.outstanding, interestA = 0, potA = 0, paidOff = months;
  for (let m = 1; m <= months; m++) {
    potA *= 1 + g;
    if (bal > 0.005) {
      const int = bal * r;
      interestA += int;
      const pay = Math.min(bal + int, emi + i.extraMonthly);
      bal = bal + int - pay;
      const left = emi + i.extraMonthly - pay;
      if (bal <= 0.005) { bal = 0; paidOff = m; potA += left; }
    } else potA += emi + i.extraMonthly;
  }
  let potB = 0;
  for (let m = 1; m <= months; m++) potB = potB * (1 + g) + i.extraMonthly;

  const diff = potA - potB;
  return {
    emi, months, prepayMonths: paidOff, interestSaved: baseInterest - interestA,
    wealthIfPrepay: potA, wealthIfInvest: potB,
    better: Math.abs(diff) < 1 ? 'same' : diff > 0 ? 'prepay' : 'invest',
  };
}

// ---------------------------------------------------------------- freelancer or service rate
export interface RateInput { takeHomeYear: number; costsYear: number; taxPct: number; hoursPerWeek: number; weeksPerYear: number; billablePct: number; hoursPerDay: number }
/** The hourly rate that covers the take-home you want, your costs and tax, given only part of your hours can be billed. */
export function serviceRate(i: RateInput) {
  const beforeTax = i.taxPct >= 100 ? NaN : i.takeHomeYear / (1 - i.taxPct / 100);
  const revenue = beforeTax + i.costsYear;
  const billableHours = i.hoursPerWeek * i.weeksPerYear * (i.billablePct / 100);
  const hourly = billableHours > 0 ? revenue / billableHours : NaN;
  return { revenue, billableHours, hourly, daily: hourly * i.hoursPerDay, monthly: revenue / 12 };
}

// ---------------------------------------------------------------- how a lender sees the business
export type Light = 'green' | 'amber' | 'red';
export interface LenderInput { dscr: number | null; currentRatio: number | null; debtEquity: number | null; interestCover: number | null; collectionDays: number | null; netMarginPct: number | null }
export interface LenderRow { key: keyof LenderInput; name: string; value: number; light: Light; rule: string; fix: string }

/** Common banking rules of thumb, not any one bank's policy. Ratios left blank are skipped. */
export function lenderView(i: LenderInput): { rows: LenderRow[]; overall: Light } {
  const rows: LenderRow[] = [];
  const add = (key: keyof LenderInput, name: string, light: (v: number) => Light, rule: string, fix: string) => {
    const v = i[key];
    if (v === null || !Number.isFinite(v)) return;
    rows.push({ key, name, value: v, light: light(v), rule, fix });
  };
  add('dscr', 'Debt service cover (DSCR)', (v) => (v >= 1.5 ? 'green' : v >= 1.2 ? 'amber' : 'red'), 'Green at 1.5 or more, red below 1.2', 'Lengthen the loan term, cut other debt or raise cash profit.');
  add('currentRatio', 'Current ratio', (v) => (v >= 1.33 ? 'green' : v >= 1 ? 'amber' : 'red'), 'Green at 1.33 or more, red below 1', 'Collect receivables faster or move short-term debt to long-term.');
  add('debtEquity', 'Debt to equity', (v) => (v <= 2 ? 'green' : v <= 3 ? 'amber' : 'red'), 'Green at 2 or less, red above 3', 'Bring in more equity or retain profits before borrowing more.');
  add('interestCover', 'Interest cover', (v) => (v >= 3 ? 'green' : v >= 1.5 ? 'amber' : 'red'), 'Green at 3 times or more, red below 1.5', 'Raise operating profit or refinance at a lower rate.');
  add('collectionDays', 'Days to collect from customers', (v) => (v <= 60 ? 'green' : v <= 90 ? 'amber' : 'red'), 'Green at 60 days or less, red above 90', 'Tighten credit terms and chase the oldest invoices first.');
  add('netMarginPct', 'Net profit margin', (v) => (v >= 5 ? 'green' : v >= 0 ? 'amber' : 'red'), 'Green at 5% or more, red below zero', 'Review pricing and the biggest cost lines.');
  const overall: Light = rows.some((r) => r.light === 'red') ? 'red' : rows.some((r) => r.light === 'amber') ? 'amber' : 'green';
  return { rows, overall };
}

// ---------------------------------------------------------------- Monte Carlo retirement test
/** A small, fast seeded random number generator (mulberry32), so a run gives the same answer every time. */
export function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A normally distributed number from two uniform ones (Box-Muller). */
export function normal(rand: () => number, mean: number, sd: number) {
  const u = Math.max(rand(), 1e-12), v = rand();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export interface MonteInput {
  savedNow: number; savePerYear: number; yearsToRetire: number; yearsInRetirement: number;
  expenseNowPerYear: number; inflationPct: number; meanReturnPct: number; volatilityPct: number; runs: number; seed: number;
}
export interface MonteResult { successPct: number; runs: number; p10: number; p50: number; p90: number; medianRunOutYear: number | null }

const percentile = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(p * (sorted.length - 1))))];

/** Each year's return is drawn at random around the mean. Saving happens at the end of each working year;
 * spending (today's expense grown by inflation) comes out at the start of each retirement year.
 * A run succeeds if money never runs out. Final balances are shown in today's money. */
export function monteCarloRetirement(i: MonteInput): MonteResult {
  const rand = seededRandom(i.seed);
  const runs = Math.max(1, Math.min(20_000, Math.round(i.runs)));
  const infl = i.inflationPct / 100, mu = i.meanReturnPct / 100, sd = i.volatilityPct / 100;
  const ends: number[] = [];
  const runOut: number[] = [];
  let ok = 0;
  for (let k = 0; k < runs; k++) {
    let pot = i.savedNow;
    for (let y = 0; y < i.yearsToRetire; y++) pot = pot * (1 + normal(rand, mu, sd)) + i.savePerYear;
    let failedAt: number | null = null;
    for (let y = 0; y < i.yearsInRetirement; y++) {
      pot -= i.expenseNowPerYear * Math.pow(1 + infl, i.yearsToRetire + y);
      if (pot < 0) { failedAt = y + 1; pot = 0; break; }
      pot *= 1 + normal(rand, mu, sd);
    }
    if (failedAt === null) ok++; else runOut.push(failedAt);
    ends.push(pot / Math.pow(1 + infl, i.yearsToRetire + i.yearsInRetirement));
  }
  ends.sort((a, b) => a - b);
  runOut.sort((a, b) => a - b);
  return {
    successPct: (ok / runs) * 100, runs,
    p10: percentile(ends, 0.1), p50: percentile(ends, 0.5), p90: percentile(ends, 0.9),
    medianRunOutYear: runOut.length ? percentile(runOut, 0.5) : null,
  };
}

// ---------------------------------------------------------------- calendar file (.ics)
export interface IcsEvent { id: string; date: string; title: string; detail: string }
const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** All-day events with a reminder the day before at 9am, readable by Google Calendar, Apple Calendar and Outlook. */
export function toIcs(events: IcsEvent[], stamp = new Date()): string {
  const dt = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Finlight//Compliance calendar//EN', 'CALSCALE:GREGORIAN'];
  for (const e of events) {
    const d = e.date.replace(/-/g, '');
    const next = new Date(`${e.date}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    lines.push('BEGIN:VEVENT', `UID:${e.id}@finlight`, `DTSTAMP:${dt}`, `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`,
      `SUMMARY:${icsEscape(e.title)}`, `DESCRIPTION:${icsEscape(e.detail)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEscape(e.title)}`, 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- what kind of data was pasted
export type PasteKind = 'flows' | 'ageing' | 'journal' | 'customers' | 'unknown';
export interface PasteGuess { kind: PasteKind; to: string; label: string; lines: number }

const DATE = /(\d{4}-\d{2}-\d{2}|\d{2}[-/]\d{2}[-/]\d{4})/;
const NUM = /-?\d[\d,]*(\.\d+)?/;

/** Guesses the shape of pasted lines so the right tool can open with them. */
export function detectPaste(text: string): PasteGuess {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const count = (re: RegExp) => lines.filter((l) => re.test(l)).length;
  const most = (k: number) => lines.length > 0 && k / lines.length >= 0.6;
  const g = (kind: PasteKind, to: string, label: string): PasteGuess => ({ kind, to, label, lines: lines.length });
  if (!lines.length) return g('unknown', '/upload', 'Upload and analyse');
  // "2025-01-05, -5000": a date then a signed amount → dated cash flows for XIRR
  if (most(count(new RegExp(`^${DATE.source}\\s*[,;\\t]\\s*${NUM.source}$`)))) return g('flows', '/investing', 'XIRR (true yearly return)');
  // "Asha Traders, 2025-01-10, 50000": name, date, amount → receivables ageing
  if (most(count(new RegExp(`^[^,;\\t]*[A-Za-z][^,;\\t]*[,;\\t]\\s*${DATE.source}\\s*[,;\\t]\\s*${NUM.source}$`)))) return g('ageing', '/calculators', 'Receivables ageing');
  // "Cash, 1000, 0": account, debit, credit → journal
  if (most(count(new RegExp(`^[A-Za-z][^,;\\t]*[,;\\t]\\s*${NUM.source}\\s*[,;\\t]\\s*${NUM.source}$`)))) return g('journal', '/accountant', 'Journal and trial balance');
  // "Asha Traders, 600000": name and amount → customer concentration
  if (most(count(new RegExp(`^[A-Za-z][^,;\\t]*[,;\\t]\\s*${NUM.source}$`)))) return g('customers', '/calculators', 'Customer concentration');
  return g('unknown', '/upload', 'Upload and analyse');
}
