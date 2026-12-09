/** Bottom Line: every answer the app works out for one set of statements, gathered into a single list that can be
 * read on one page or downloaded as Excel, CSV, HTML or a printed PDF. The separate pages (Statements, Ratios,
 * Red flags) still show the detail; this collects their results. */
import type { Cell, Sheet } from './xlsx';

export interface BLRow { section: string; item: string; value: string; meaning: string; tone?: 'pos' | 'neg' | 'warn' | 'muted' }
export interface BottomLine { title: string; subtitle: string; verdict: string; rows: BLRow[] }

export interface ProfileIn {
  periods: string[]; series: Record<string, (number | null)[]>; metrics: Record<string, { label: string; unit: string; group?: string; formula?: string }>;
  cagr?: Record<string, { label: string; value: number | null }>; highlights: string[];
  scores: Record<string, { value: number | null; verdict?: string | null; tested?: number }>;
}
export interface RatioIn { key: string; name: string; category: string; value: number | null; unit: string; status: string; formula: string; insight?: { level: string; headline: string } | null; interpretation?: string }
export interface RatioSummaryIn { overall: string; headline: string; strengths: { name: string; headline: string }[]; concerns: { name: string; level: string; headline: string }[] }
export interface ForensicIn {
  current: string; flags: { severity: 'high' | 'medium' | 'low'; title: string; detail: string; period: string | null }[];
  beneish: { status: string; value: number | null; verdict_text: string }; altman: { name: string; status: string; value: number | null; verdict_text: string }[];
  piotroski: { status: string; score: number; tested: number; verdict_text: string };
}

const num = (v: number, d = 2) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export function showValue(v: number | null | undefined, unit: string): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  if (unit === '%' || unit === 'pct' || unit === 'percent') return `${num(v * 100, 1)}%`;
  if (unit === 'x' || unit === 'times') return `${num(v, 2)}×`;
  if (unit === 'days') return `${num(v, 0)} days`;
  if (unit === 'amount') return num(v, 0);
  return num(v, 2);
}
const last = (a: (number | null)[] | undefined) => { for (let i = (a?.length ?? 0) - 1; i >= 0; i--) if (a![i] !== null && Number.isFinite(a![i]!)) return a![i] as number; return null; };
const TONE: Record<string, BLRow['tone']> = { strong: 'pos', good: 'pos', watch: 'warn', concern: 'neg', info: 'muted' };

export function buildBottomLine(company: string, profile: ProfileIn | null, ratios: RatioIn[] | null, summary: RatioSummaryIn | null, forensic: ForensicIn | null): BottomLine {
  const rows: BLRow[] = [];
  const period = profile?.periods.at(-1) ?? forensic?.current ?? '';
  // 1. the short answers
  if (summary) rows.push({ section: 'Short answer', item: 'Overall', value: summary.overall, meaning: summary.headline });
  for (const s of summary?.strengths ?? []) rows.push({ section: 'Short answer', item: `Strength: ${s.name}`, value: '', meaning: s.headline, tone: 'pos' });
  for (const c of summary?.concerns ?? []) rows.push({ section: 'Short answer', item: `Concern: ${c.name}`, value: '', meaning: c.headline, tone: c.level === 'concern' ? 'neg' : 'warn' });
  for (const h of profile?.highlights ?? []) rows.push({ section: 'Short answer', item: 'Highlight', value: '', meaning: h });
  // 2. key figures for the latest period, by group
  if (profile) {
    for (const [k, m] of Object.entries(profile.metrics)) {
      const v = last(profile.series[k]);
      if (v === null) continue;
      rows.push({ section: `Key figures (${period})`, item: m.label, value: showValue(v, m.unit), meaning: m.formula ?? '' });
    }
    for (const c of Object.values(profile.cagr ?? {})) if (c.value !== null && Number.isFinite(c.value)) rows.push({ section: 'Growth over the years', item: c.label, value: showValue(c.value, '%'), meaning: 'Compound yearly growth' });
  }
  // 3. ratios (the ratios service already reports percentages as 39.3, not 0.393)
  for (const r of ratios ?? []) {
    if (r.status !== 'ok') continue;
    rows.push({ section: `Ratios: ${r.category}`, item: r.name, value: r.unit === '%' || r.unit === 'pct' || r.unit === 'percent' ? (r.value === null || !Number.isFinite(r.value) ? '—' : `${num(r.value, 1)}%`) : showValue(r.value, r.unit), meaning: r.insight?.headline || r.interpretation || r.formula, tone: r.insight ? TONE[r.insight.level] : undefined });
  }
  // 4. red flags and scores
  if (forensic) {
    const sc = (name: string, s: { status: string; value: number | null; verdict_text: string }) => {
      if (s.status === 'ok') rows.push({ section: 'Red flags and scores', item: name, value: s.value === null ? '—' : num(s.value, 2), meaning: s.verdict_text });
    };
    sc('Beneish M-score (earnings manipulation)', forensic.beneish);
    for (const a of forensic.altman) sc(a.name, a);
    if (forensic.piotroski.tested) rows.push({ section: 'Red flags and scores', item: 'Piotroski F-score (financial strength)', value: `${forensic.piotroski.score} of ${forensic.piotroski.tested}`, meaning: forensic.piotroski.verdict_text });
    for (const f of forensic.flags) rows.push({ section: 'Red flags and scores', item: `${f.severity === 'high' ? 'High' : f.severity === 'medium' ? 'Medium' : 'Low'} warning: ${f.title}`, value: f.period ?? '', meaning: f.detail, tone: f.severity === 'high' ? 'neg' : 'warn' });
    if (!forensic.flags.length) rows.push({ section: 'Red flags and scores', item: 'Warning signs', value: 'None found', meaning: 'No rule-based warning sign was triggered for the periods given.', tone: 'pos' });
  }
  const concerns = rows.filter((r) => r.tone === 'neg').length;
  const verdict = summary ? `${summary.overall}: ${summary.headline}` : concerns ? `${concerns} point${concerns === 1 ? '' : 's'} need attention.` : 'Nothing alarming in the figures given.';
  return { title: `Bottom Line: ${company}`, subtitle: period ? `Latest period ${period}. Every answer from Statements, Ratios and Red flags in one place.` : 'Every answer in one place.', verdict, rows };
}

// ------------------------------------------------------------------ exports
const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export function bottomLineCsv(b: BottomLine): string {
  return ['Section,Item,Value,What it means', ...b.rows.map((r) => [r.section, r.item, r.value, r.meaning].map(csvCell).join(','))].join('\r\n');
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
/** A self-contained web page: opens in any browser, offline, and prints cleanly. */
export interface ReportExtra { plain: string[]; steps: string[]; charts: string[]; yoy: { label: string; now: string; changeText: string; arrow: string }[] }
export function bottomLineHtml(b: BottomLine, preparedOn: string, extra?: ReportExtra): string {
  const ul = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const extras = extra ? [
    extra.plain.length ? `<h2>In plain words</h2>${ul(extra.plain)}` : '',
    extra.steps.length ? `<h2>What to do next</h2>${ul(extra.steps)}` : '',
    extra.charts.length ? `<h2>Trends</h2><div class="charts">${extra.charts.join('')}</div>` : '',
    extra.yoy.length ? `<h2>Change from the year before</h2><table><thead><tr><th>Item</th><th>Now</th><th>Change</th></tr></thead><tbody>${extra.yoy.map((y) => `<tr><td>${esc(y.label)}</td><td class="v">${esc(y.now)}</td><td class="v">${esc(y.arrow)} ${esc(y.changeText)}</td></tr>`).join('')}</tbody></table>` : '',
  ].join('') : '';
  const sections = [...new Set(b.rows.map((r) => r.section))];
  const body = sections.map((s) => `<h2>${esc(s)}</h2><table><thead><tr><th>Item</th><th>Value</th><th>What it means</th></tr></thead><tbody>${
    b.rows.filter((r) => r.section === s).map((r) => `<tr class="${r.tone ?? ''}"><td>${esc(r.item)}</td><td class="v">${esc(r.value)}</td><td>${esc(r.meaning)}</td></tr>`).join('')}</tbody></table>`).join('\n');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(b.title)}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;max-width:960px;margin:24px auto;padding:0 16px;color:#111}h1{margin:0 0 4px}h2{margin:28px 0 8px;font-size:17px}
.verdict{padding:12px 14px;border-radius:10px;background:#eef4ff;margin:14px 0}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #ddd;vertical-align:top}
td.v{white-space:nowrap;font-variant-numeric:tabular-nums}tr.neg td:first-child{color:#b91c1c}tr.warn td:first-child{color:#b45309}tr.pos td:first-child{color:#15803d}small{color:#666}.charts{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}li{margin:3px 0}</style></head>
<body><h1>${esc(b.title)}</h1><small>${esc(b.subtitle)} Prepared ${esc(preparedOn)} with Finlight. Figures come from the statements given; check them before relying on them.</small>
<div class="verdict"><b>${esc(b.verdict)}</b></div>${extras}${body}</body></html>`;
}

export function bottomLineSheets(b: BottomLine): Sheet[] {
  const head: Cell[] = [{ v: 'Section', bold: true }, { v: 'Item', bold: true }, { v: 'Value', bold: true }, { v: 'What it means', bold: true }];
  const all: Sheet = { name: 'Bottom Line', widths: [26, 42, 16, 80], rows: [[{ v: b.title, bold: true }], [b.verdict], [], head, ...b.rows.map((r) => [r.section, r.item, r.value, r.meaning])] };
  const bySection = [...new Set(b.rows.map((r) => r.section.split(':')[0].split(' (')[0]))].slice(0, 8).map((s): Sheet => ({
    name: s.slice(0, 31), widths: [42, 16, 80],
    rows: [[{ v: 'Item', bold: true }, { v: 'Value', bold: true }, { v: 'What it means', bold: true }], ...b.rows.filter((r) => r.section.startsWith(s)).map((r) => [r.item, r.value, r.meaning])],
  }));
  return [all, ...bySection];
}
