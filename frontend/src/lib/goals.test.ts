import { describe, expect, it } from 'vitest';
import { addDeposit, allocate, crossed, emergencyTarget, milestones, monthsWithGrowth, addMonthsISO, finishDate, isDone, monthsBetween, monthsToFinish, neededPerMonth, percent, plannedPerMonth, remaining, saved, statusOf, totalSaved, totalTarget, validDate, type Goal } from './goals';

const g = (o: Partial<Goal> & { priority?: number; paused?: boolean } = {}): Goal => ({ id: 'a', name: 'Bike', target: 12000, deadline: null, monthly: null, deposits: [], start: '2026-01-01', ...o });

describe('progress', () => {
  it('adds deposits, caps percent at 100 and never reports negative remaining', () => {
    const x = g({ deposits: [{ date: '2026-01-05', amount: 3000 }, { date: '2026-02-05', amount: 3000 }] });
    expect(saved(x)).toBe(6000); expect(remaining(x)).toBe(6000); expect(percent(x)).toBe(50); expect(isDone(x)).toBe(false);
    const over = g({ deposits: [{ date: '2026-01-05', amount: 20000 }] });
    expect(percent(over)).toBe(100); expect(remaining(over)).toBe(0); expect(isDone(over)).toBe(true);
  });
  it('handles a zero target without dividing by zero', () => { expect(percent(g({ target: 0 }))).toBe(0); expect(isDone(g({ target: 0 }))).toBe(false); });
  it('rejects bad deposits and rounds to two places', () => {
    const x = g();
    expect(addDeposit(x, '2026-01-01', 0)).toBe(x);
    expect(addDeposit(x, '2026-02-31', 10)).toBe(x);
    expect(addDeposit(x, '2026-01-01', 10.005).deposits[0].amount).toBe(10.01);
  });
});

describe('time maths', () => {
  it('counts part months as whole and never goes negative', () => {
    expect(monthsBetween('2026-01-15', '2026-04-15')).toBe(3);
    expect(monthsBetween('2026-01-15', '2026-04-16')).toBe(4);
    expect(monthsBetween('2026-05-01', '2026-01-01')).toBe(0);
  });
  it('clamps month ends', () => { expect(addMonthsISO('2026-01-31', 1)).toBe('2026-02-28'); expect(addMonthsISO('2026-11-30', 3)).toBe('2027-02-28'); });
  it('validates dates', () => { expect(validDate('2025-02-29')).toBe(false); expect(validDate('2024-02-29')).toBe(true); });
});

describe('plans', () => {
  it('works out the monthly amount needed, rounding up to the cent', () => {
    expect(neededPerMonth(g({ deadline: '2026-07-01' }), '2026-01-01')).toBe(2000);
    expect(neededPerMonth(g({ target: 1000, deadline: '2026-04-01' }), '2026-01-01')).toBe(333.34);
    expect(neededPerMonth(g(), '2026-01-01')).toBeNull();
  });
  it('asks for everything at once when the deadline is today or past, and nothing when done', () => {
    expect(neededPerMonth(g({ deadline: '2026-01-01' }), '2026-01-01')).toBe(12000);
    expect(neededPerMonth(g({ deadline: '2026-01-01', deposits: [{ date: '2026-01-01', amount: 12000 }] }), '2026-01-01')).toBe(0);
  });
  it('finishes after the right number of months', () => {
    const x = g({ monthly: 5000 });
    expect(monthsToFinish(x)).toBe(3); expect(finishDate(x, '2026-01-31')).toBe('2026-04-30');
    expect(monthsToFinish(g())).toBeNull(); expect(finishDate(g(), '2026-01-01')).toBeNull();
    expect(monthsToFinish(g({ deposits: [{ date: '2026-01-01', amount: 12000 }] }))).toBe(0);
  });
  it('labels status', () => {
    const t = '2026-01-01';
    expect(statusOf(g({ deadline: '2026-07-01', monthly: 2000 }), t)).toBe('on-track');
    expect(statusOf(g({ deadline: '2026-07-01', monthly: 1999 }), t)).toBe('behind');
    expect(statusOf(g({ deadline: '2026-07-01' }), t)).toBe('no-plan');
    expect(statusOf(g({ monthly: 100 }), t)).toBe('no-deadline');
    expect(statusOf(g(), t)).toBe('no-plan');
    expect(statusOf(g({ deposits: [{ date: t, amount: 12000 }] }), t)).toBe('done');
  });
});

describe('totals', () => {
  it('sums across goals and only plans for unfinished ones', () => {
    const l = [g({ id: '1', monthly: 1000, deposits: [{ date: '2026-01-01', amount: 500 }] }), g({ id: '2', target: 100, monthly: 50, deposits: [{ date: '2026-01-01', amount: 100 }] })];
    expect(totalSaved(l)).toBe(600); expect(totalTarget(l)).toBe(12100); expect(plannedPerMonth(l)).toBe(1000);
  });
});


describe('goal upgrades', () => {
  it('fills goals in priority order and skips paused or finished ones', () => {
    const list = [
      g({ id: 'a', name: 'A', target: 1000, priority: 2 }),
      g({ id: 'b', name: 'B', target: 300, priority: 1 }),
      g({ id: 'c', name: 'C', target: 500, priority: 0, paused: true }),
      g({ id: 'd', name: 'D', target: 100, deposits: [{ date: '2026-01-01', amount: 100 }] }),
    ];
    expect(allocate(list, 500)).toEqual([{ id: 'b', name: 'B', amount: 300 }, { id: 'a', name: 'A', amount: 200 }]);
    expect(allocate(list, 0)).toEqual([]);
  });
  it('counts months with monthly compounding, and plainly without a rate', () => {
    expect(monthsWithGrowth(0, 1200, 100)).toBe(12);
    expect(monthsWithGrowth(0, 1200, 100, 12)).toBe(12);
    expect(monthsWithGrowth(0, 1300, 100, 12)).toBe(13);
    expect(monthsWithGrowth(0, 100000, 100, 12)).toBe(241);
    expect(monthsWithGrowth(500, 400, 0)).toBe(0);
    expect(monthsWithGrowth(0, 100, 0)).toBeNull();
  });
  it('reports milestones and the one just crossed', () => {
    const before = g({ deposits: [{ date: 'x', amount: 2000 }] });
    const after = g({ deposits: [{ date: 'x', amount: 6100 }] });
    expect(milestones(after)).toEqual([25, 50]);
    expect(crossed(before, after)).toBe(50);
    expect(crossed(after, after)).toBeNull();
  });
  it('sizes an emergency fund from recent full months, ignoring savings and income', () => {
    const tx = [
      { date: '2026-02-03', kind: 'out' as const, amount: 20000, category: 'Rent' },
      { date: '2026-02-05', kind: 'out' as const, amount: 5000, category: 'Savings' },
      { date: '2026-01-10', kind: 'out' as const, amount: 10000, category: 'Food' },
      { date: '2026-01-11', kind: 'in' as const, amount: 90000, category: 'Other' },
      { date: '2026-03-01', kind: 'out' as const, amount: 99999, category: 'Food' },
    ];
    expect(emergencyTarget(tx, '2026-03-15', 6, 3)).toBe(90000);
    expect(emergencyTarget([], '2026-03-15')).toBeNull();
  });
});
