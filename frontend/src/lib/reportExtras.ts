/** Extras for the Bottom Line report: change on last year, plain-language wording, next steps, a what-if and small charts. */
import type { BottomLine, ProfileIn } from './bottomLine';
import { showValue } from './bottomLine';

const fin = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);
/** Metrics where a lower figure is the better one. */
const LOWER_IS_BETTER = new Set(['receivable_days', 'debt_equity', 'employee_cost_pct', 'payout_ratio']);

export interface YoY { key: string; label: string; unit: string; now: number; prior: number; change: number; changeText: string; arrow: '▲' | '▼' | '▬'; good: boolean | null }

/** Latest figure against the one before it, for every metric that has both. */
export function yearOnYear(p: ProfileIn): YoY[] {
  const out: YoY[] = [];
  for (const [key, m] of Object.entries(p.metrics)) {
    const s = p.series[key] ?? [];
    let i = s.length - 1;
    while (i >= 0 && !fin(s[i])) i--;
    let j = i - 1;
    while (j >= 0 && !fin(s[j])) j--;
    if (i < 1 || j < 0) continue;
    const now = s[i] as number, prior = s[j] as number;
    const isRatio = m.unit === '%' || m.unit === 'pct';
    const change = isRatio ? now - prior : prior !== 0 ? (now - prior) / Math.abs(prior) : 0;
    const flat = Math.abs(change) < (isRatio ? 0.0005 : 0.0005);
    const up = change > 0;
    const good = flat ? null : LOWER_IS_BETTER.has(key) ? !up : up;
    const changeText = isRatio ? `${change >= 0 ? '+' : '−'}${(Math.abs(change) * 100).toFixed(1)} points` : prior === 0 ? 'new' : `${change >= 0 ? '+' : '−'}${(Math.abs(change) * 100).toFixed(1)}%`;
    out.push({ key, label: m.label, unit: m.unit, now, prior, change, changeText, arrow: flat ? '▬' : up ? '▲' : '▼', good });
  }
  return out;
}

const KEEP = ['revenue', 'net_income', 'ebitda', 'free_cash_flow', 'net_margin'];

/** A few sentences anyone can read, from the same numbers. */
export function plainWords(b: BottomLine, p: ProfileIn | null): string[] {
  const lines: string[] = [];
  lines.push(b.verdict.endsWith('.') ? b.verdict : `${b.verdict}.`);
  if (p) {
    const yoy = yearOnYear(p);
    const f = (k: string) => yoy.find((y) => y.key === k);
    const rev = f('revenue'), ni = f('net_income'), nm = f('net_margin');
    if (rev) lines.push(`Sales ${rev.change >= 0 ? 'rose' : 'fell'} ${rev.changeText.replace(/^[+−]/, '')} to ${showValue(rev.now, rev.unit)}.`);
    if (ni) lines.push(`Profit ${ni.change >= 0 ? 'rose' : 'fell'} ${ni.changeText.replace(/^[+−]/, '')} to ${showValue(ni.now, ni.unit)}.`);
    if (nm) lines.push(`Out of every 100 of sales, about ${(nm.now * 100).toFixed(0)} is kept as profit${nm.change < 0 ? ', less than the year before' : nm.change > 0 ? ', more than the year before' : ''}.`);
  }
  const good = b.rows.filter((r) => r.tone === 'pos' && r.item.startsWith('Strength')).slice(0, 2).map((r) => r.meaning);
  const bad = b.rows.filter((r) => (r.tone === 'neg' || r.tone === 'warn') && r.section === 'Short answer').slice(0, 2).map((r) => r.meaning);
  if (good.length) lines.push(`Going well: ${good.join('; ')}.`);
  if (bad.length) lines.push(`Needs attention: ${bad.join('; ')}.`);
  const high = b.rows.filter((r) => r.item.startsWith('High warning')).length;
  if (high) lines.push(`${high} high warning sign${high === 1 ? '' : 's'} in the red-flag checks: look at those first.`);
  return lines;
}

const ADVICE: [RegExp, string][] = [
  [/current ratio|quick ratio|cash ratio|liquidity/i, 'Short-term bills are tight: build cash, speed up collections or move some short-term debt to longer terms.'],
  [/debt|leverage|gearing/i, 'Debt looks heavy: pay it down before taking more, or add owner capital.'],
  [/interest cover|coverage/i, 'Profit barely covers interest: reduce borrowing or refinance at a lower rate.'],
  [/receivable|collection|debtor/i, 'Customers are paying slowly: follow up late invoices and tighten payment terms.'],
  [/inventory|stock/i, 'Stock is building up: slow purchasing and clear slow-moving items.'],
  [/margin|profitab/i, 'Margins are thin: review prices and your biggest costs.'],
  [/cash conversion|cash flow|free cash/i, 'Profit is not turning into cash: check customer payments and stock.'],
  [/beneish|manipulat/i, 'Earnings quality score is a warning: have the accounting policies and unusual entries reviewed.'],
  [/altman|distress|bankrupt/i, 'Distress score is weak: see a plan to improve cash and reduce debt soon.'],
  [/receivables up|faster than sales/i, 'Receivables grew faster than sales: check whether sales are being booked early.'],
];

/** Concrete next steps for each concern or warning, without repeating the same advice. */
export function nextSteps(b: BottomLine): string[] {
  const out: string[] = [];
  for (const r of b.rows) {
    if (r.tone !== 'neg' && r.tone !== 'warn') continue;
    const hit = ADVICE.find(([re]) => re.test(`${r.item} ${r.meaning}`));
    const step = hit ? hit[1] : `Look into: ${r.item.replace(/^(Concern|High warning|Medium warning|Low warning): /, '')}.`;
    if (!out.includes(step)) out.push(step);
  }
  if (!out.length) out.push('Nothing urgent. Keep the books up to date and review these figures each quarter.');
  return out.slice(0, 8);
}

export interface WhatIf { revenue: number; profit: number; margin: number; profitChange: number }

/** Latest revenue and profit with sales and costs moved by a percentage each. All costs are treated as one pool (sales minus profit). */
export function whatIf(p: ProfileIn, salesPct: number, costPct: number): WhatIf | null {
  const last = (k: string) => { const s = p.series[k] ?? []; for (let i = s.length - 1; i >= 0; i--) if (fin(s[i])) return s[i] as number; return null; };
  const R = last('revenue'), N = last('net_income');
  if (R === null || N === null || R <= 0) return null;
  const costs = R - N;
  const r2 = R * (1 + salesPct / 100);
  const profit = r2 - costs * (1 + costPct / 100);
  return { revenue: r2, profit, margin: r2 > 0 ? profit / r2 : 0, profitChange: profit - N };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const short = (v: number) => { const a = Math.abs(v); const s = a >= 1e9 ? `${(a / 1e9).toFixed(1)}B` : a >= 1e6 ? `${(a / 1e6).toFixed(1)}M` : a >= 1e3 ? `${(a / 1e3).toFixed(1)}K` : a.toFixed(0); return v < 0 ? `−${s}` : s; };

/** One small bar chart as a self-contained SVG string, so it prints and downloads with the report. */
export function trendSvg(title: string, periods: string[], values: (number | null)[], unit = 'amount'): string {
  const pts = values.map((v, i) => ({ v: fin(v) ? v : null, p: periods[i] ?? '' })).filter((x) => x.v !== null) as { v: number; p: string }[];
  if (pts.length < 2) return '';
  const W = 320, H = 170, L = 8, B = 38, T = 30;
  const hi = Math.max(0, ...pts.map((x) => x.v)), lo = Math.min(0, ...pts.map((x) => x.v));
  const y = (v: number) => T + ((hi - v) / (hi - lo || 1)) * (H - T - B);
  const bw = (W - 2 * L) / pts.length;
  const label = (v: number) => (unit === '%' || unit === 'pct' ? `${(v * 100).toFixed(1)}%` : short(v));
  const bars = pts.map((x, i) => {
    const top = Math.min(y(x.v), y(0)), h = Math.max(1.5, Math.abs(y(x.v) - y(0)));
    const cx = L + i * bw + bw / 2;
    return `<rect x="${(L + i * bw + bw * 0.18).toFixed(1)}" y="${top.toFixed(1)}" width="${(bw * 0.64).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${x.v < 0 ? '#dc2626' : '#4f46e5'}"/>`
      + `<text x="${cx.toFixed(1)}" y="${(top - 4).toFixed(1)}" font-size="10" text-anchor="middle" fill="#333">${esc(label(x.v))}</text>`
      + `<text x="${cx.toFixed(1)}" y="${H - 20}" font-size="10" text-anchor="middle" fill="#666">${esc(x.p.slice(0, 10))}</text>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)} by period" width="100%"><text x="${L}" y="16" font-size="12" font-weight="600" fill="#111">${esc(title)}</text>`
    + `<line x1="${L}" x2="${W - L}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}" stroke="#bbb"/>${bars}</svg>`;
}

/** The charts worth printing: sales, profit, EBITDA, free cash flow and net margin, where the file has them. */
export function reportCharts(p: ProfileIn): { key: string; svg: string }[] {
  return KEEP.map((k) => ({ key: k, svg: trendSvg(p.metrics[k]?.label ?? k, p.periods, p.series[k] ?? [], p.metrics[k]?.unit) })).filter((c) => c.svg);
}
