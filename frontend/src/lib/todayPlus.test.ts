import { describe, expect, it } from 'vitest';
import type { Bill } from './bills';
import { calendarPrompts, dailyTip, festivalHeadsUp, next7Days, pushRecent, suggestPages } from './todayPlus';

describe('todayPlus', () => {
  it('prompts on Sunday, month ends, new year and salary day', () => {
    expect(calendarPrompts('2026-12-13', null).map((p) => p.key)).toContain('weekly'); // a Sunday
    expect(calendarPrompts('2026-12-31', null).map((p) => p.key)).toContain('month-end');
    expect(calendarPrompts('2026-12-02', null).map((p) => p.key)).toContain('month-start');
    expect(calendarPrompts('2027-01-05', null).map((p) => p.key)).toContain('year-start');
    expect(calendarPrompts('2026-12-15', 15).map((p) => p.key)).toContain('salary');
    expect(calendarPrompts('2026-12-16', 15).map((p) => p.key)).not.toContain('salary');
    expect(calendarPrompts('2026-02-28', 31).map((p) => p.key)).toContain('salary'); // short month
  });
  it('lists festivals coming up', () => {
    const l = [{ id: '1', name: 'A', date: '2026-12-25', budget: null }, { id: '2', name: 'B', date: '2026-12-20', budget: 5000 }, { id: '3', name: 'C', date: '2027-06-01', budget: null }, { id: '4', name: 'Past', date: '2026-12-01', budget: null }];
    expect(festivalHeadsUp(l, '2026-12-14').map((f) => f.name)).toEqual(['B', 'A']);
  });
  it('gives the same tip all day and a new one tomorrow', () => {
    const t = ['a', 'b', 'c'];
    expect(dailyTip(t, '2026-12-14')).toBe(dailyTip(t, '2026-12-14')); expect(dailyTip(t, '2026-12-14')).not.toBe(dailyTip(t, '2026-12-15')); expect(dailyTip([], '2026-12-14')).toBe('');
  });
  it('totals bills in the next week', () => {
    const b = (id: string, due: string, amount: number): Bill => ({ id, name: id, amount, freq: 'once', due, autopay: false });
    const r = next7Days([b('a', '2026-12-16', 500), b('b', '2026-12-18', 250), b('c', '2027-02-01', 999)], '2026-12-14');
    expect(r.total).toBe(750); expect(r.list.length).toBe(2);
  });
  it('keeps recent searches tidy', () => { expect(pushRecent(['rent'], 'Rent')).toEqual(['Rent']); expect(pushRecent([], 'a')).toEqual([]); expect(pushRecent(['a1', 'b1', 'c1', 'd1', 'e1'], 'f1')).toEqual(['f1', 'a1', 'b1', 'c1', 'd1']); });
  it('suggests pages from typed words', () => {
    const pages = [{ to: '/bills', label: 'Bills and subscriptions' }, { to: '/goals', label: 'Savings goals' }, { to: '/shop', label: 'Shop book', hint: 'sales and stock' }];
    expect(suggestPages('my subscription list', pages)[0].to).toBe('/bills'); expect(suggestPages('stock', pages)[0].to).toBe('/shop'); expect(suggestPages('zz', pages)).toEqual([]);
  });
});
