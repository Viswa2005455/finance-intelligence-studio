import { describe, expect, it } from 'vitest';
import { buildBottomLine, type ProfileIn } from './bottomLine';
import { nextSteps, plainWords, reportCharts, trendSvg, whatIf, yearOnYear } from './reportExtras';

const profile: ProfileIn = {
  periods: ['FY24', 'FY25'], highlights: [], scores: {}, cagr: {},
  series: { revenue: [100, 112], net_income: [10, 9], net_margin: [0.1, 0.0804], receivable_days: [40, 55], debt_equity: [1.2, 1.1] },
  metrics: {
    revenue: { label: 'Revenue', unit: 'amount' }, net_income: { label: 'Net profit', unit: 'amount' }, net_margin: { label: 'Net margin', unit: '%' },
    receivable_days: { label: 'Receivable days', unit: 'days' }, debt_equity: { label: 'Debt / equity', unit: 'x' },
  },
};

describe('yearOnYear', () => {
  const y = yearOnYear(profile);
  const f = (k: string) => y.find((r) => r.key === k)!;
  it('measures the change and says whether it is good', () => {
    expect(f('revenue')).toMatchObject({ arrow: '▲', good: true, changeText: '+12.0%' });
    expect(f('net_income')).toMatchObject({ arrow: '▼', good: false });
    expect(f('net_margin').changeText).toBe('−2.0 points');
  });
  it('a lower number is good for days and debt', () => {
    expect(f('receivable_days')).toMatchObject({ arrow: '▲', good: false });
    expect(f('debt_equity')).toMatchObject({ arrow: '▼', good: true });
  });
  it('needs two periods', () => expect(yearOnYear({ ...profile, series: { revenue: [100] } })).toEqual([]));
});

describe('plain words and next steps', () => {
  const summary = { overall: 'Watch', headline: 'Margins slipped', strengths: [{ name: 'Debt', headline: 'Borrowing is falling' }], concerns: [{ name: 'Receivables', level: 'concern', headline: 'Customers pay slowly' }] };
  const b = buildBottomLine('Acme', profile, null, summary, null);
  it('reads like a person wrote it', () => {
    const w = plainWords(b, profile).join(' ');
    expect(w).toContain('Sales rose 12.0% to 112');
    expect(w).toContain('Profit fell 10.0% to 9');
    expect(w).toContain('Going well: Borrowing is falling');
    expect(w).toContain('Needs attention: Customers pay slowly');
  });
  it('turns concerns into steps without repeating them', () => {
    const s = nextSteps(b);
    expect(s[0]).toMatch(/Customers are paying slowly/);
    expect(new Set(s).size).toBe(s.length);
    expect(nextSteps(buildBottomLine('x', null, null, null, null))[0]).toMatch(/Nothing urgent/);
  });
});

describe('whatIf', () => {
  it('moves sales and costs and reports the new profit', () => {
    // revenue 112, profit 9, costs 103
    const w = whatIf(profile, 10, 0)!;
    expect(w.revenue).toBeCloseTo(123.2);
    expect(w.profit).toBeCloseTo(123.2 - 103);
    const c = whatIf(profile, 0, -10)!;
    expect(c.profit).toBeCloseTo(112 - 92.7);
    expect(whatIf(profile, 0, 0)!.profitChange).toBeCloseTo(0);
    expect(whatIf({ ...profile, series: {} }, 5, 5)).toBeNull();
  });
});

describe('charts', () => {
  it('draws escaped bar charts and skips single points', () => {
    const svg = trendSvg('Rev <b>', ['A&B', 'C'], [10, 20]);
    expect(svg).toContain('Rev &lt;b&gt;');
    expect(svg).toContain('A&amp;B');
    expect(svg).not.toContain('<b>');
    expect(trendSvg('x', ['a'], [1])).toBe('');
    expect(reportCharts(profile).map((c) => c.key)).toEqual(['revenue', 'net_income', 'net_margin']);
  });
});
