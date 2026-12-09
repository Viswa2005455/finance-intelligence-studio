import { describe, expect, it } from 'vitest';
import { calendarMonths, heatLevel, incomeFlows, linearForecast, parseChangeLines, profitWaterfall, spendByDay, topChanges, unusualSpending } from './insights';

const t = (date: string, description: string, amount: number, category = 'Food') => ({ date, description, amount, category });

describe('heatmap', () => {
  it('adds up each day and ignores income', () => {
    const d = spendByDay([t('2026-03-02', 'a', -100), t('2026-03-02', 'b', -50), t('2026-03-03', 'pay', 5000)]);
    expect(d).toEqual([{ date: '2026-03-02', total: 150, count: 2 }]);
  });
  it('levels by share of the busiest day', () => {
    expect([0, 10, 30, 60, 100].map((v) => heatLevel(v, 100))).toEqual([0, 1, 2, 3, 4]);
  });
  it('lays out whole months in Monday-first weeks', () => {
    const m = calendarMonths(spendByDay([t('2026-03-02', 'a', -100), t('2026-04-10', 'b', -300)]));
    expect(m.map((x) => x.label)).toEqual(['2026-03', '2026-04']);
    // 1 March 2026 is a Sunday: six empty cells before it
    expect(m[0].weeks[0].filter((c) => c === null)).toHaveLength(6);
    expect(m[0].weeks.every((w) => w.length === 7)).toBe(true);
    expect(m[1].weeks.flat().find((c) => c?.date === '2026-04-10')?.level).toBe(4);
  });
});

describe('flows', () => {
  it('income splits into categories and what is saved', () => {
    const f = incomeFlows([t('2026-03-01', 'pay', 1000, 'Income'), t('2026-03-02', 'a', -300), t('2026-03-03', 'b', -200, 'Bills')]);
    expect(f).toMatchObject({ income: 1000, spent: 500, saved: 500 });
    expect(f.items[0]).toEqual({ name: 'Food', amount: 300 });
  });
});

describe('unusualSpending', () => {
  it('flags a month far above the usual and a payment far above the usual payment', () => {
    const rows = [t('2026-01-05', 'x', -100), t('2026-02-05', 'x', -100), t('2026-03-05', 'x', -100), t('2026-04-05', 'x', -400), t('2026-04-06', 'x', -90)];
    const u = unusualSpending(rows);
    expect(u.some((x) => x.kind === 'month' && x.label === '2026-04')).toBe(true);
    expect(u.some((x) => x.kind === 'payment' && x.amount === 400)).toBe(true);
  });
  it('is quiet for steady spending', () => {
    expect(unusualSpending(['01', '02', '03', '04'].map((m) => t(`2026-${m}-05`, 'x', -100)))).toEqual([]);
  });
});

describe('profitWaterfall', () => {
  it('runs from revenue to profit after tax and the totals agree', () => {
    const s = profitWaterfall({ revenue: 1000, cogs: 600, opex: 250, interest: 20, tax: 30 });
    expect(s.map((x) => x.label)).toEqual(['Revenue', 'Cost of sales', 'Gross profit', 'Running costs', 'Operating profit', 'Interest', 'Tax', 'Profit after tax']);
    expect(s.find((x) => x.label === 'Gross profit')!.value).toBe(400);
    expect(s.at(-1)!.value).toBe(100);
    expect(s[1]).toMatchObject({ start: 1000, end: 400, kind: 'down' });
  });
});

describe('linearForecast', () => {
  it('extends a straight line exactly', () => {
    const f = linearForecast([10, 20, 30, 40], 2)!;
    expect(f.slope).toBeCloseTo(10);
    expect(f.next[0]).toBeCloseTo(50);
    expect(f.next[1]).toBeCloseTo(60);
    expect(f.band).toBeCloseTo(0);
  });
  it('needs at least two points', () => expect(linearForecast([5], 3)).toBeNull());
});

describe('topChanges', () => {
  it('parses lines and ranks by size of change', () => {
    const rows = parseChangeLines('Rent, 1000, 1000\nFuel, 200, 500\n"Food, out", 800, 600\nbad, x, y\nNew item, 0, 300');
    expect(rows).toHaveLength(4);
    const c = topChanges(rows, 3);
    expect(c.map((x) => x.name)).toEqual(['Fuel', 'New item', 'Food, out']);
    expect(c[0].pct).toBeCloseTo(150);
    expect(c[1].pct).toBeNull();
  });
});
