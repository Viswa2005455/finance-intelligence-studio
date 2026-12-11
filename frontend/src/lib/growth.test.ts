import { describe, expect, it } from 'vitest';
import { acquisition, compareSuppliers, customerValue, funnel, loanVsEquity, newShop, pricingTests, productProfit, projection, reorder, seasonality, staffCost } from './growth';

describe('customers', () => {
  it('lifetime value, ratio and payback', () => {
    const c = customerValue({ avgOrder: 1000, ordersPerYear: 4, marginPct: 30, lifetimeYears: 3, acquisitionCost: 1200 });
    expect(c.yearlyMargin).toBe(1200);
    expect(c.lifetimeValue).toBe(3600);
    expect(c.ratio).toBe(3);
    expect(c.paybackMonths).toBe(12);
    expect(c.verdict).toBe('Healthy');
  });
  it('loss-making customers are flagged', () => expect(customerValue({ avgOrder: 100, ordersPerYear: 1, marginPct: 10, lifetimeYears: 1, acquisitionCost: 500 }).verdict).toMatch(/Losing/));
  it('cost per channel with best and worst', () => {
    const a = acquisition([{ name: 'Ads', spend: 1000, customers: 5 }, { name: 'Referral', spend: 200, customers: 10 }, { name: 'None', spend: 50, customers: 0 }]);
    expect(a.best).toBe('Referral');
    expect(a.worst).toBe('Ads');
    expect(a.blended).toBeCloseTo(1250 / 15);
    expect(a.rows[2].cac).toBeNull();
  });
});

describe('funnel and seasons', () => {
  it('finds the leakiest step', () => {
    const f = funnel([{ name: 'Visits', count: 1000 }, { name: 'Enquiries', count: 100 }, { name: 'Quotes', count: 80 }, { name: 'Sales', count: 4 }], 4000);
    expect(f.weakest).toBe('Quotes to Sales');
    expect(f.rows[3].overallPct).toBe(0.4);
    expect(f.costPerCustomer).toBe(1000);
  });
  it('seasonal index averages 100 and finds peak and low', () => {
    const s = seasonality([100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 300]);
    expect(s.peak).toBe(11);
    expect(s.low).toBe(0);
    expect(s.index.reduce((a, b) => a + b, 0) / 12).toBeCloseTo(100);
  });
});

describe('buying and staffing', () => {
  it('cheapest total wins including shipping and minimum orders', () => {
    const r = compareSuppliers([{ name: 'A', price: 10, shippingPerOrder: 500, minOrder: 100 }, { name: 'B', price: 10.5, shippingPerOrder: 0, minOrder: 10 }], 1000, 100);
    expect(r[0]).toMatchObject({ name: 'B' });
    expect(r[1].total).toBe(10000 + 500 * 10);
  });
  it('reorder point and EOQ', () => {
    const r = reorder({ yearlyDemand: 3650, leadDays: 7, safetyDays: 3, orderCost: 50, holdingCostPerUnit: 2 });
    expect(r.reorderPoint).toBe(100);
    expect(r.eoq).toBe(428);
  });
  it('staff cost', () => {
    const s = staffCost([{ role: 'Cashier', staff: 2, hoursPerWeek: 40, hourlyWage: 100 }], 10, 100000);
    expect(s.weekly).toBeCloseTo(8800);
    expect(s.monthly).toBeCloseTo(8800 * 52 / 12);
    expect(s.hours).toBe(80);
  });
});

describe('expansion and funding', () => {
  it('new shop payback and cash need', () => {
    const s = newShop({ setupCost: 500000, monthlySales: 400000, grossMarginPct: 40, monthlyRent: 50000, monthlyStaff: 60000, monthlyOther: 10000, rampMonths: 6 });
    expect(s.matureProfit).toBe(40000);
    expect(s.payback).not.toBeNull();
    expect(s.cashNeeded).toBeGreaterThanOrEqual(500000);
    expect(s.breakEvenSales).toBe(300000);
  });
  it('a shop that loses money never pays back', () => expect(newShop({ setupCost: 100, monthlySales: 100, grossMarginPct: 10, monthlyRent: 50, monthlyStaff: 0, monthlyOther: 0, rampMonths: 0 }).payback).toBeNull());
  it('loan against equity', () => {
    expect(loanVsEquity({ need: 1_000_000, loanRatePct: 12, years: 5, equityGivenPct: 20, valueAtEnd: 20_000_000 }).cheaper).toBe('loan');
    expect(loanVsEquity({ need: 1_000_000, loanRatePct: 12, years: 5, equityGivenPct: 5, valueAtEnd: 5_000_000 }).cheaper).toBe('equity');
  });
  it('projection compounds growth', () => {
    const p = projection({ revenue: 1000, growthPct: [10, 10, 10], grossMarginPct: 50, opexPctOfRevenue: 30, taxPct: 25 });
    expect(p[0].revenue).toBeCloseTo(1100);
    expect(p[2].revenue).toBeCloseTo(1331);
    expect(p[0].netProfit).toBeCloseTo(1100 * 0.2 * 0.75);
  });
});

describe('pricing and products', () => {
  it('best price is by profit, not revenue', () => {
    const r = pricingTests([{ price: 100, units: 100 }, { price: 80, units: 130 }, { price: 120, units: 70 }], 70);
    expect(r.rows[1].revenue).toBe(10400);
    expect(r.bestPrice).toBe(120);
    expect(r.rows.reduce((a, b) => (b.revenue > a.revenue ? b : a)).price).toBe(80);
  });
  it('products ranked by profit', () => {
    const p = productProfit([{ name: 'A', price: 100, cost: 90, units: 100 }, { name: 'B', price: 50, cost: 20, units: 100 }]);
    expect(p[0]).toMatchObject({ name: 'B', rank: 1 });
    expect(p[0].shareOfProfitPct + p[1].shareOfProfitPct).toBeCloseTo(100);
  });
});
