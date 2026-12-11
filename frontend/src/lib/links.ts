/** Small bridges between pages, so a payment entered once shows up everywhere it matters. All pure: the pages decide when to call them. */
import type { Goal } from './goals';
import type { Invoice } from './invoices';
import { guessCategory, type Txn } from './ledger';
import type { Account } from './netWorth';
import { splitFor, type Expense } from './shared';
import { yearOf, type Item } from './taxFolder';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Money in from a customer, for the Money log. */
export function invoiceTxn(i: Invoice, amount: number, date: string, id: string): Txn {
  return { id, date, kind: 'in', amount: r2(amount), category: 'Other', note: `Invoice${i.ref ? ` ${i.ref}` : ''} from ${i.customer}` };
}

/** Money put towards a goal. The Money log already treats Savings as money set aside. */
export function goalTxn(g: Goal, amount: number, date: string, id: string): Txn {
  return { id, date, kind: 'out', amount: r2(amount), category: 'Savings', note: `Goal: ${g.name}` };
}

/** Your own share of a shared expense, or null if you were not part of it. */
export function sharedTxn(e: Expense, me: string, date: string, id: string): Txn | null {
  const share = e.settle || !(e.amount > 0) ? undefined : splitFor(e)[me];
  if (share === undefined) return null;
  const cat = guessCategory(e.what);
  return { id, date, kind: 'out', amount: share, category: cat, note: `${e.what} (my share)` };
}

const TAX_RULES: [RegExp, string][] = [
  [/insur|premium|policy|lic\b/i, 'Insurance premium'],
  [/donat|charity|temple|church|mosque|ngo/i, 'Donation'],
  [/school|college|tuition|fees/i, 'Education'],
  [/doctor|hospital|clinic|medic|pharma|chemist/i, 'Medical'],
];
/** Which tax folder type a Money log entry looks like, or null. Notes win over the Money log category. */
export function taxTypeOf(t: Txn): string | null {
  if (t.kind !== 'out') return null;
  for (const [re, cat] of TAX_RULES) if (re.test(t.note)) return cat;
  if (t.category === 'Health') return 'Medical';
  if (t.category === 'Education') return 'Education';
  if (t.category === 'Rent') return 'Rent';
  return null;
}

/** Money log spending in the chosen tax year that looks claimable and is not already in the folder. */
export function taxCandidates(txns: Txn[], items: Item[], year: number, startMonth: number): Item[] {
  const have = new Set(items.map((i) => i.id));
  const out: Item[] = [];
  for (const t of txns) {
    const cat = taxTypeOf(t);
    const id = `log-${t.id}`;
    if (!cat || have.has(id) || yearOf(t.date, startMonth) !== year) continue;
    out.push({ id, date: t.date, category: cat, amount: t.amount, note: t.note, receipt: false });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** Puts the total saved in goals into the net worth list as one line, replacing any earlier one. */
export function withGoalsLine(accounts: Account[], totalSaved: number): Account[] {
  const line: Account = { id: 'goals', name: 'Savings goals', kind: 'asset', balance: r2(totalSaved) };
  return accounts.some((a) => a.id === 'goals') ? accounts.map((a) => (a.id === 'goals' ? { ...a, balance: line.balance } : a)) : [...accounts, line];
}
