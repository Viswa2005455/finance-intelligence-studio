/** Bills extras: subscriptions found in the Money log, yearly costs, price rises, clashes, payday planning and autopay. */
import { diffDays, monthlyCost, nextDue, type Bill, type Freq } from './bills';
import { findRecurring, type Txn } from './ledger';

const r2 = (n: number) => Math.round(n * 100) / 100;
const PER_YEAR: Record<Freq, number> = { monthly: 12, quarterly: 4, yearly: 1, once: 0 };
const low = (s: string) => s.trim().toLowerCase();

export const KIND_LABEL: Record<string, string> = { bill: 'Bill', subscription: 'Subscription', trial: 'Free trial ends', insurance: 'Insurance renewal', warranty: 'Warranty ends', vehicle: 'Vehicle papers', rent: 'Rent or agreement' };

/** Repeating charges in the Money log that are not yet on the bills list. */
export function suggestFromLog(txns: Txn[], bills: Bill[]) {
  const have = new Set(bills.map((b) => low(b.name)));
  return findRecurring(txns).filter((r) => !have.has(low(r.name)) && ![...have].some((h) => h.includes(low(r.name)) || low(r.name).includes(h)));
}

/** Cost per year of each repeating bill, biggest first. */
export const yearlyCosts = (bills: Bill[]) => bills.filter((b) => b.freq !== 'once').map((b) => ({ id: b.id, name: b.name, kind: b.kind ?? 'bill', yearly: r2(b.amount * PER_YEAR[b.freq]) })).sort((a, b) => b.yearly - a.yearly);
/** What cancelling everything on the cancel list would save in a year. */
export const cancelSavings = (bills: Bill[]) => r2(yearlyCosts(bills.filter((b) => b.cancel)).reduce((a, b) => a + b.yearly, 0));

/** The change between the last two amounts recorded for a bill, when it went up. */
export function priceRise(b: Bill): { from: number; to: number; pct: number } | null {
  const h = [...(b.history ?? [])].sort((x, y) => x.date.localeCompare(y.date));
  if (h.length < 2) return null;
  const from = h[h.length - 2].amount, to = h[h.length - 1].amount;
  return to > from && from > 0 ? { from, to, pct: r2(((to - from) / from) * 100) } : null;
}
/** For bills that change each time: the average of the last three amounts paid. */
export function estimate(b: Bill): number | null {
  const h = [...(b.history ?? [])].sort((x, y) => x.date.localeCompare(y.date)).slice(-3);
  return h.length ? r2(h.reduce((a, x) => a + x.amount, 0) / h.length) : null;
}
/** Records the amount actually paid and returns the bill moved to its next date (or null for a one-off). */
export function payBill(b: Bill, paidISO: string, amount = b.amount): Bill | null {
  const history = [...(b.history ?? []), { date: paidISO, amount }].slice(-12);
  const n = nextDue(b);
  if (!n) return null;
  const nb: Bill = { ...b, due: n, history, lastPaid: paidISO };
  if (b.variable) nb.amount = estimate(nb) ?? b.amount;
  else nb.amount = amount;
  return nb;
}

/** Seven-day windows from today in the next `days` that hold three or more bills. */
export function clashes(bills: Bill[], todayISO: string, days = 31) {
  const due = bills.map((b) => ({ b, d: diffDays(todayISO, b.due) })).filter((x) => x.d >= 0 && x.d <= days).sort((a, c) => a.d - c.d);
  const out: { from: string; count: number; total: number; names: string[] }[] = [];
  for (let i = 0; i < due.length; i++) {
    const win = due.filter((x) => x.d >= due[i].d && x.d < due[i].d + 7);
    if (win.length >= 3 && !out.some((o) => o.from <= due[i].b.due && win.every((w) => o.names.includes(w.b.name)))) out.push({ from: due[i].b.due, count: win.length, total: r2(win.reduce((a, x) => a + x.b.amount, 0)), names: win.map((x) => x.b.name) });
  }
  return out;
}

/** Next payday from a day of the month, and the bills due before it. */
export function beforePayday(bills: Bill[], todayISO: string, payday: number) {
  const [y, m, d] = todayISO.split('-').map(Number);
  const dim = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  let py = y, pm = m;
  if (d >= Math.min(payday, dim(y, m))) { pm++; if (pm > 12) { pm = 1; py++; } }
  const next = `${py}-${String(pm).padStart(2, '0')}-${String(Math.min(payday, dim(py, pm))).padStart(2, '0')}`;
  const list = bills.filter((b) => b.due >= todayISO && b.due < next).sort((a, b) => a.due.localeCompare(b.due));
  return { payday: next, bills: list, total: r2(list.reduce((a, b) => a + b.amount, 0)) };
}

/** Autopay bills whose date has come: logs each payment and moves the bill on, repeating if several dates passed. */
export function runAutopay(bills: Bill[], todayISO: string, id: () => string, category: (b: Bill) => string) {
  const made: Txn[] = [];
  const out: Bill[] = [];
  for (const b0 of bills) {
    let b: Bill | null = b0;
    let guard = 0;
    while (b && b.autopay && b.due <= todayISO && guard++ < 24) {
      made.push({ id: id(), date: b.due, kind: 'out', amount: b.amount, category: category(b), note: `${b.name} (autopay)`, ...(b.account ? { account: b.account } : {}) });
      const n = payBill(b, b.due);
      if (!n) { b = null; break; }
      b = n;
    }
    if (b) out.push(b);
  }
  return { bills: out, txns: made };
}

/** Bills grouped by the account they are paid from. */
export function byAccount(bills: Bill[], names: Record<string, string>) {
  const m = new Map<string, number>();
  for (const b of bills) { const k = b.account && names[b.account] ? names[b.account] : 'Not set'; m.set(k, r2((m.get(k) ?? 0) + b.amount * PER_YEAR[b.freq] / 12)); }
  return [...m.entries()].map(([account, monthly]) => ({ account, monthly })).sort((a, b) => b.monthly - a.monthly);
}
/** Average monthly bills as a share of a monthly income. */
export const shareOfIncome = (bills: Bill[], income: number) => (income > 0 ? r2((monthlyCost(bills) / income) * 100) : null);
/** Bills already paid this calendar month. */
export const paidThisMonth = (bills: Bill[], todayISO: string) => bills.filter((b) => b.lastPaid && b.lastPaid.slice(0, 7) === todayISO.slice(0, 7));
/** Your part of a bill shared between people. */
export const myShare = (b: Bill) => r2(b.amount / Math.max(1, b.people ?? 1));
