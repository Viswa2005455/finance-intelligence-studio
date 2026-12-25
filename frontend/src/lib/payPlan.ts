/** The next 90 days of payments (bills and loan EMIs) against the money you expect, and the first day it runs short. */
import { addMonths, diffDays, type Bill } from './bills';
import type { DebtItem } from './portfolio';

export interface Payment { date: string; name: string; amount: number; source: 'bill' | 'emi' }
export interface PlanDay { date: string; items: Payment[]; income: number; balance: number }
const STEP = { monthly: 1, quarterly: 3, yearly: 12, once: 0 } as const;
const clampDay = (ym: string, day: number) => {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym}-${String(Math.min(day, last)).padStart(2, '0')}`;
};
const endOf = (todayISO: string, days: number) => { const d = new Date(`${todayISO}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

export function payments(bills: Bill[], debts: DebtItem[], todayISO: string, days = 90): Payment[] {
  const end = endOf(todayISO, days);
  const out: Payment[] = [];
  for (const b of bills) {
    let d = b.due, guard = 0;
    while (d <= end && guard++ < 400) {
      out.push({ date: d < todayISO ? todayISO : d, name: b.name, amount: b.amount, source: 'bill' });
      if (b.freq === 'once') break;
      d = addMonths(d, STEP[b.freq], b.anchor);
    }
  }
  for (const x of debts) {
    if (!(x.emi > 0) || !x.dueDay) continue;
    for (let m = 0; m <= Math.ceil(days / 28) + 1; m++) {
      const date = clampDay(addMonths(`${todayISO.slice(0, 7)}-01`, m).slice(0, 7), x.dueDay);
      if (date >= todayISO && date <= end) out.push({ date, name: x.name, amount: x.emi, source: 'emi' });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

export interface PlanInput { cash: number; salary: number; salaryDay: number | null }
export function plan(pay: Payment[], todayISO: string, inp: PlanInput, days = 90): { days: PlanDay[]; firstShort: PlanDay | null; total: number; lowest: PlanDay | null } {
  const byDate = new Map<string, Payment[]>();
  pay.forEach((p) => byDate.set(p.date, [...(byDate.get(p.date) ?? []), p]));
  let bal = inp.cash;
  const out: PlanDay[] = [];
  for (let i = 0; i <= days; i++) {
    const date = endOf(todayISO, i);
    const income = inp.salaryDay && inp.salary > 0 && Number(date.slice(8)) === Math.min(inp.salaryDay, new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0)).getUTCDate()) && i > 0 ? inp.salary : 0;
    const items = byDate.get(date) ?? [];
    bal += income - items.reduce((a, p) => a + p.amount, 0);
    if (items.length || income) out.push({ date, items, income, balance: Math.round(bal * 100) / 100 });
  }
  const firstShort = out.find((d) => d.balance < 0) ?? null;
  const lowest = out.length ? out.reduce((m, d) => (d.balance < m.balance ? d : m)) : null;
  return { days: out, firstShort, total: pay.reduce((a, p) => a + p.amount, 0), lowest };
}
export const daysUntil = (todayISO: string, date: string) => diffDays(todayISO, date);
