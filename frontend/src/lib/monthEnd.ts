/** A month-end checklist: some steps check themselves from your data, the rest you tick. */
import { backupDue } from './dataSafety';
import { monthOf, type Txn } from './ledger';

export interface Step { id: string; text: string; page?: string; auto: boolean; done: boolean; note?: string }
export interface MonthEndInput { txns: Txn[]; billDueDates: string[]; lastBackup: string | null; todayISO: string; ym: string; ticks: string[] }

export function monthEndSteps(i: MonthEndInput): Step[] {
  const inMonth = i.txns.filter((t) => monthOf(t.date) === i.ym);
  const other = inMonth.filter((t) => !t.category || t.category === 'Other').length;
  const overdue = i.billDueDates.filter((d) => d < i.todayISO).length;
  const ticked = (id: string) => i.ticks.includes(id);
  return [
    { id: 'income', text: 'Income for the month is logged', page: '/money-log', auto: true, done: inMonth.some((t) => t.kind === 'in'), note: inMonth.some((t) => t.kind === 'in') ? undefined : 'No income logged yet this month.' },
    { id: 'cats', text: 'Entries have a real category', page: '/money-log', auto: true, done: other === 0, note: other ? `${other} entr${other === 1 ? 'y is' : 'ies are'} in Other.` : undefined },
    { id: 'bills', text: 'No bill is past its due date', page: '/bills', auto: true, done: overdue === 0, note: overdue ? `${overdue} bill${overdue === 1 ? ' is' : 's are'} overdue.` : undefined },
    { id: 'backup', text: 'A backup was taken in the last week', page: '/device-data', auto: true, done: !backupDue(i.lastBackup, i.todayISO, 7) },
    { id: 'balances', text: 'Account balances match the bank', page: '/money-log', auto: false, done: ticked('balances') },
    { id: 'budget', text: 'Budget limits reviewed for next month', page: '/budget-vs-actual', auto: false, done: ticked('budget') },
    { id: 'goal', text: 'Leftover money moved to a goal', page: '/goals', auto: false, done: ticked('goal') },
  ];
}
export const progress = (s: Step[]) => ({ done: s.filter((x) => x.done).length, total: s.length });
