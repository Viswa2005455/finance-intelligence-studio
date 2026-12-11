import { describe, expect, it } from 'vitest';
import { FRAUD_QUESTIONS, breakEven, cashBridge, commonSize, covenantStatus, customerRisk, dupont, dupontDriver, fraudScore, mulberry32, simulateProfit, triangular, workingCapitalDays } from './analysisLab';

describe('breakEven', () => {
  it('units and revenue', () => {
    const b = breakEven({ price: 100, variableCost: 60, fixedCosts: 20000 });
    expect(b.units).toBe(500);
    expect(b.revenue).toBe(50000);
    expect(b.profitAt(500)).toBe(0);
    expect(b.profitAt(600)).toBe(4000);
    expect(b.marginPct).toBe(40);
  });
  it('no margin means never', () => expect(breakEven({ price: 50, variableCost: 60, fixedCosts: 100 })).toMatchObject({ possible: false, units: Infinity }));
});

describe('simulation', () => {
  it('seeded and reproducible', () => { const a = mulberry32(5), b = mulberry32(5); expect([a(), a()]).toEqual([b(), b()]); });
  it('triangular stays inside its range', () => { for (const u of [0, 0.3, 0.5, 0.99]) { const x = triangular(u, { low: 10, likely: 12, high: 20 }); expect(x).toBeGreaterThanOrEqual(10); expect(x).toBeLessThanOrEqual(20); } });
  it('certain inputs give the exact profit and no loss', () => {
    const r = simulateProfit({ price: { low: 100, likely: 100, high: 100 }, volume: { low: 1000, likely: 1000, high: 1000 }, variableCost: { low: 60, likely: 60, high: 60 }, fixedCosts: 20000, runs: 500, seed: 1 });
    expect(r.p50).toBe(20000);
    expect(r.probLoss).toBe(0);
  });
  it('wide ranges give a spread and a chance of loss', () => {
    const r = simulateProfit({ price: { low: 80, likely: 100, high: 110 }, volume: { low: 300, likely: 1000, high: 1200 }, variableCost: { low: 50, likely: 60, high: 90 }, fixedCosts: 30000, runs: 5000, seed: 7 });
    expect(r.p95).toBeGreaterThan(r.p5);
    expect(r.probLoss).toBeGreaterThan(0);
    expect(r.hist.reduce((s, h) => s + h.count, 0)).toBe(5000);
  });
});

describe('covenants and credit risk', () => {
  it('min and max covenants with headroom', () => {
    expect(covenantStatus({ name: 'ICR', actual: 3, limit: 2, kind: 'min' })).toMatchObject({ ok: true, headroomPct: 50, tight: false });
    expect(covenantStatus({ name: 'D/E', actual: 2.8, limit: 3, kind: 'max' }).tight).toBe(true);
    expect(covenantStatus({ name: 'D/E', actual: 3.5, limit: 3, kind: 'max' }).ok).toBe(false);
  });
  it('risk bands', () => {
    expect(customerRisk({ yearsTrading: 10, currentRatio: 1.8, debtToEquity: 0.5, latePaymentsPct: 0, disputes: 0, creditRequestedVsRevenuePct: 5 })).toMatchObject({ score: 100, band: 'Low risk' });
    const bad = customerRisk({ yearsTrading: 1, currentRatio: 0.7, debtToEquity: 3, latePaymentsPct: 50, disputes: 3, creditRequestedVsRevenuePct: 40 });
    expect(bad.band).toBe('High risk');
    expect(bad.notes.length).toBeGreaterThan(3);
  });
});

describe('ratios and charts', () => {
  it('DuPont multiplies back to ROE', () => {
    const d = dupont({ label: 'Y1', revenue: 1000, netIncome: 100, assets: 500, equity: 250 });
    expect(d.roePct).toBeCloseTo(40);
    expect([d.marginPct, d.turnover, d.leverage]).toEqual([10, 2, 2]);
  });
  it('driver names the biggest mover', () => {
    const a = dupont({ label: 'Y1', revenue: 1000, netIncome: 100, assets: 500, equity: 250 });
    const b = dupont({ label: 'Y2', revenue: 1000, netIncome: 200, assets: 500, equity: 250 });
    expect(dupontDriver([a, b])).toMatchObject({ driver: 'profit margin', up: true });
    expect(dupontDriver([a])).toBeNull();
  });
  it('common size', () => expect(commonSize([{ label: 'COGS', amount: 600 }], 1000)[0].pct).toBe(60));
  it('cash bridge closes', () => {
    const b = cashBridge(1000, [{ label: 'Sales', amount: 500 }, { label: 'Rent', amount: -200 }]);
    expect(b.closing).toBe(1300);
    expect(b.bars[2]).toMatchObject({ from: 1500, to: 1300, kind: 'down' });
  });
  it('working capital days', () => {
    const w = workingCapitalDays({ label: 'Q', revenue: 1000, cogs: 600, receivables: 100, inventory: 120, payables: 60, days: 90 });
    expect(w.dso).toBe(9);
    expect(w.dio).toBe(18);
    expect(w.dpo).toBe(9);
    expect(w.ccc).toBe(18);
  });
  it('fraud score', () => {
    expect(fraudScore(FRAUD_QUESTIONS.map(() => false)).level).toBe('Low exposure');
    expect(fraudScore(FRAUD_QUESTIONS.map(() => true)).pct).toBe(100);
  });
});
