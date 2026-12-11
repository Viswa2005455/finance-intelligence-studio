/** Shared expenses for a trip, flat or group: who paid what, who owes whom, and the fewest payments to settle up. Works in whole cents so nothing is lost to rounding. */
/** `shares` (optional) splits by weight, e.g. { Asha: 2, Ravi: 1 }. `settle` marks a repayment from paidBy to among[0], not spending. */
export interface Expense { id: string; what: string; paidBy: string; amount: number; among: string[]; shares?: Record<string, number>; settle?: boolean }

const cents = (n: number) => Math.round(n * 100);
const toMoney = (c: number) => c / 100;

/** Splits an amount equally in cents. Any leftover cents go one each to the first people in the list, so the parts always add back to the total. */
export function splitEqually(amount: number, people: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (people.length === 0) return out;
  const total = cents(amount), base = Math.floor(total / people.length), extra = total - base * people.length;
  people.forEach((p, i) => { out[p] = toMoney(base + (i < extra ? 1 : 0)); });
  return out;
}

/** Splits by whole-number or decimal weights in cents. Leftover cents go to the largest fractional parts, ties to the earlier name, so the parts add back to the total. */
export function splitWeighted(amount: number, weights: Record<string, number>): Record<string, number> {
  const names = Object.keys(weights).filter((k) => weights[k] > 0);
  const sum = names.reduce((s, k) => s + weights[k], 0);
  const out: Record<string, number> = {};
  if (!names.length || !(sum > 0)) return out;
  const total = cents(amount);
  const raw = names.map((k, i) => ({ k, i, exact: (total * weights[k]) / sum }));
  const floors = raw.map((r) => ({ ...r, c: Math.floor(r.exact), frac: r.exact - Math.floor(r.exact) }));
  let left = total - floors.reduce((s, r) => s + r.c, 0);
  [...floors].sort((a, b) => b.frac - a.frac || a.i - b.i).forEach((r) => { if (left > 0) { r.c += 1; left -= 1; } });
  floors.forEach((r) => { out[r.k] = toMoney(r.c); });
  return out;
}

/** How one expense divides between people: by its weights if it has them, otherwise equally. */
export function splitFor(e: Expense): Record<string, number> {
  if (e.shares && Object.values(e.shares).some((w) => w > 0)) return splitWeighted(e.amount, e.shares);
  return splitEqually(e.amount, e.among);
}

/** Net position per person in cents-accurate money: positive means they are owed, negative means they owe. */
export function balances(people: string[], expenses: Expense[]): Record<string, number> {
  const net: Record<string, number> = Object.fromEntries(people.map((p) => [p, 0]));
  for (const e of expenses) {
    const parts = splitFor(e);
    if (!(e.amount > 0) || Object.keys(parts).length === 0) continue;
    net[e.paidBy] = (net[e.paidBy] ?? 0) + cents(e.amount);
    for (const [p, v] of Object.entries(parts)) net[p] = (net[p] ?? 0) - cents(v);
  }
  return Object.fromEntries(Object.entries(net).map(([p, c]) => [p, toMoney(c)]));
}

export interface Transfer { from: string; to: string; amount: number }
/** The fewest payments that clear every balance: the biggest debtor pays the biggest creditor first. */
export function settle(bal: Record<string, number>): Transfer[] {
  const debtors = Object.entries(bal).map(([p, v]) => ({ p, c: cents(v) })).filter((x) => x.c < 0).map((x) => ({ p: x.p, c: -x.c }));
  const creditors = Object.entries(bal).map(([p, v]) => ({ p, c: cents(v) })).filter((x) => x.c > 0);
  const byBig = (a: { p: string; c: number }, b: { p: string; c: number }) => b.c - a.c || a.p.localeCompare(b.p);
  debtors.sort(byBig); creditors.sort(byBig);
  const out: Transfer[] = [];
  while (debtors.length > 0 && creditors.length > 0) {
    const d = debtors[0], c = creditors[0];
    const pay = Math.min(d.c, c.c);
    out.push({ from: d.p, to: c.p, amount: toMoney(pay) });
    d.c -= pay; c.c -= pay;
    if (d.c === 0) debtors.shift();
    if (c.c === 0) creditors.shift();
    debtors.sort(byBig); creditors.sort(byBig);
  }
  return out;
}

export const totalSpent = (expenses: Expense[]) => toMoney(expenses.reduce((s, e) => s + (e.amount > 0 && !e.settle ? cents(e.amount) : 0), 0));
/** What each person spent for themselves (their own share of everything). */
export function shareOf(people: string[], expenses: Expense[]): Record<string, number> {
  const out: Record<string, number> = Object.fromEntries(people.map((p) => [p, 0]));
  for (const e of expenses) {
    if (!(e.amount > 0) || e.settle) continue;
    for (const [p, v] of Object.entries(splitFor(e))) out[p] = toMoney(cents(out[p] ?? 0) + cents(v));
  }
  return out;
}

/** Removes a person, but only if no expense mentions them. Returns the new list or null when they are still used. */
export function removePerson(people: string[], expenses: Expense[], name: string): string[] | null {
  if (expenses.some((e) => e.paidBy === name || e.among.includes(name) || (e.shares?.[name] ?? 0) > 0)) return null;
  return people.filter((p) => p !== name);
}

/** A repayment entry: `from` hands `amount` to `to`. Recording it moves both balances towards zero. */
export const settlePayment = (id: string, from: string, to: string, amount: number): Expense => ({ id, what: `${from} paid ${to}`, paidBy: from, amount: Math.round(amount * 100) / 100, among: [to], settle: true });

export interface Group { id: string; name: string; people: string[]; expenses: Expense[]; me: string }
/** Builds the group list, moving data kept by the single-group version into a first group so nothing is lost. */
export function migrateGroups(groups: Group[] | null | undefined, old: { title?: string; people?: string[]; expenses?: Expense[]; me?: string }): Group[] {
  if (groups && groups.length) return groups;
  return [{ id: 'g1', name: old.title?.trim() || 'My group', people: old.people ?? [], expenses: old.expenses ?? [], me: old.me ?? '' }];
}

export function toCsv(expenses: Expense[]): string {
  const q = (v: string | number) => { const t = String(v); return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const rows = [['what', 'paid by', 'amount', 'split between', 'type'].join(',')];
  for (const e of expenses) {
    const parts = splitFor(e);
    rows.push([e.what, e.paidBy, e.amount, Object.entries(parts).map(([p, v]) => `${p} ${v}`).join('; '), e.settle ? 'repayment' : 'expense'].map(q).join(','));
  }
  return rows.join('\r\n');
}

export function summaryText(people: string[], expenses: Expense[], fmt: (n: number) => string, title = 'Shared expenses'): string {
  const lines = [title, `Total spent: ${fmt(totalSpent(expenses))} over ${expenses.filter((e) => !e.settle).length} expense${expenses.filter((e) => !e.settle).length === 1 ? '' : 's'}`, ''];
  const t = settle(balances(people, expenses));
  if (t.length === 0) lines.push('Everyone is settled up.');
  else { lines.push('To settle up:'); for (const x of t) lines.push(`${x.from} pays ${x.to} ${fmt(x.amount)}`); }
  return lines.join('\n');
}
