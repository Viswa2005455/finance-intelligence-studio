import { describe, expect, it } from 'vitest';
import { bottomLineCsv, bottomLineHtml, bottomLineSheets, buildBottomLine, showValue } from './bottomLine';

const profile = {
  periods: ['FY24', 'FY25'], highlights: ['Revenue grew 12%'], scores: {},
  series: { revenue: [100, 112], net_margin: [0.1, 0.12] },
  metrics: { revenue: { label: 'Revenue', unit: 'amount' }, net_margin: { label: 'Net margin', unit: '%', formula: 'Net income ÷ revenue' } },
  cagr: { revenue: { label: 'Revenue', value: 0.12 } },
};
const ratios = [
  { key: 'current_ratio', name: 'Current ratio', category: 'Liquidity', value: 1.8, unit: 'x', status: 'ok', formula: 'CA ÷ CL', insight: { level: 'good', headline: 'Comfortable' } },
  { key: 'gpm', name: 'Gross profit margin', category: 'Profitability', value: 39.3, unit: '%', status: 'ok', formula: '' },
  { key: 'x', name: 'Missing', category: 'Liquidity', value: null, unit: 'x', status: 'missing_inputs', formula: '' },
];
const summary = { overall: 'Healthy', headline: 'Sound liquidity, rising margins', strengths: [{ name: 'Liquidity', headline: 'Strong' }], concerns: [{ name: 'Debt', level: 'concern', headline: 'High, "check" it' }] };
const forensic = {
  current: 'FY25', flags: [{ severity: 'high' as const, title: 'Receivables up', detail: 'Faster than sales', period: 'FY25' }],
  beneish: { status: 'ok', value: -2.5, verdict_text: 'Unlikely' }, altman: [{ name: 'Altman Z', status: 'ok', value: 3.1, verdict_text: 'Safe' }],
  piotroski: { status: 'ok', score: 7, tested: 9, verdict_text: 'Strong' },
};

describe('Bottom Line', () => {
  const b = buildBottomLine('Acme', profile, ratios, summary, forensic);
  it('gathers every section in order and skips missing ratios', () => {
    const sections = [...new Set(b.rows.map((r) => r.section))];
    expect(sections).toEqual(['Short answer', 'Key figures (FY25)', 'Growth over the years', 'Ratios: Liquidity', 'Ratios: Profitability', 'Red flags and scores']);
    expect(b.rows.some((r) => r.item === 'Missing')).toBe(false);
    expect(b.verdict).toBe('Healthy: Sound liquidity, rising margins');
    expect(b.rows.find((r) => r.item === 'Net margin')?.value).toBe('12.0%');
    expect(b.rows.find((r) => r.item.startsWith('High warning'))?.tone).toBe('neg');
  });
  it('shows ratio percentages as given, not multiplied again', () => {
    expect(b.rows.find((r) => r.item === 'Gross profit margin')?.value).toBe('39.3%');
  });
  it('exports CSV with quoting, a self-contained HTML page and Excel sheets', () => {
    const csv = bottomLineCsv(b);
    expect(csv.split('\r\n')[0]).toBe('Section,Item,Value,What it means');
    expect(csv).toContain('"High, ""check"" it"');
    const html = bottomLineHtml(b, '6 December 2026');
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).not.toContain('<script');
    const sheets = bottomLineSheets(b);
    expect(sheets[0].name).toBe('Bottom Line');
    expect(sheets.length).toBeGreaterThan(3);
    expect(sheets.every((s) => s.name.length <= 31)).toBe(true);
  });
  it('works without red-flag data and formats values', () => {
    const one = buildBottomLine('Solo', profile, null, null, null);
    expect(one.rows.some((r) => r.section === 'Red flags and scores')).toBe(false);
    expect(showValue(null, 'x')).toBe('—');
    expect(showValue(1.234, 'x')).toBe('1.23×');
  });
});
