/** Shared costs: who owes whom, with the fewest payments. Also a small list of where important papers are kept. */
const r2 = (n: number) => Math.round(n * 100) / 100;
export interface Share { id: string; what: string; paidBy: string; amount: number; among: string[] }
/** Net balance per person: positive means they are owed money, negative means they owe. Shares are equal; the odd paisa goes to the payer. */
export function balances(shares: Share[]): Record<string, number> {
  const b: Record<string, number> = {};
  for (const s of shares) {
    if (!s.among.length || s.amount <= 0) continue;
    const cents = Math.round(s.amount * 100), each = Math.floor(cents / s.among.length);
    b[s.paidBy] = (b[s.paidBy] ?? 0) + cents;
    s.among.forEach((p) => { b[p] = (b[p] ?? 0) - each; });
    const rem = cents - each * s.among.length; b[s.paidBy] -= rem;
  }
  return Object.fromEntries(Object.entries(b).map(([k, v]) => [k, r2(v / 100)]));
}
export interface Payment { from: string; to: string; amount: number }
/** Greedy settle-up: the biggest debtor pays the biggest creditor. Never more payments than people minus one. */
export function settle(bal: Record<string, number>): Payment[] {
  const owe = Object.entries(bal).filter(([, v]) => v < -0.004).map(([k, v]) => [k, Math.round(-v * 100)] as [string, number]).sort((a, b) => b[1] - a[1]);
  const get = Object.entries(bal).filter(([, v]) => v > 0.004).map(([k, v]) => [k, Math.round(v * 100)] as [string, number]).sort((a, b) => b[1] - a[1]);
  const out: Payment[] = []; let i = 0, j = 0;
  while (i < owe.length && j < get.length) {
    const x = Math.min(owe[i][1], get[j][1]);
    out.push({ from: owe[i][0], to: get[j][0], amount: x / 100 });
    owe[i][1] -= x; get[j][1] -= x;
    if (owe[i][1] === 0) i++; if (get[j][1] === 0) j++;
  }
  return out;
}
export interface Paper { id: string; name: string; where: string; nominee: string; expires: string }
export const PAPER_IDEAS = ['Will', 'Property papers', 'Insurance policies', 'Bank account list', 'Fixed deposit receipts', 'Provident fund details', 'Vehicle papers', 'Passport and ID', 'Loan papers', 'Tax returns'];
/** Papers whose expiry date is within the next N days (or already past), soonest first. */
export function expiring(papers: Paper[], today: string, days = 60): Paper[] {
  const d = new Date(`${today}T12:00:00`); d.setDate(d.getDate() + days); const lim = d.toISOString().slice(0, 10);
  return papers.filter((p) => p.expires && p.expires <= lim).sort((a, b) => a.expires.localeCompare(b.expires));
}
export const missingNominee = (papers: Paper[]) => papers.filter((p) => !p.nominee.trim());
