// ---------------------------------------------------------------- splitting a bill
export interface Person { name: string; paid: number; weight: number }
export function splitBill(people: Person[]) {
  const total = people.reduce((s, p) => s + Math.max(0, p.paid), 0);
  const weights = people.reduce((s, p) => s + Math.max(0, p.weight), 0) || 1;
  const rows = people.map((p) => { const share = total * Math.max(0, p.weight) / weights; return { name: p.name, paid: p.paid, share, balance: p.paid - share }; });
  const give = rows.filter((r) => r.balance < -0.005).map((r) => ({ name: r.name, left: -r.balance })).sort((a, b) => b.left - a.left);
  const get = rows.filter((r) => r.balance > 0.005).map((r) => ({ name: r.name, left: r.balance })).sort((a, b) => b.left - a.left);
  const transfers: { from: string; to: string; amount: number }[] = [];
  let i = 0, j = 0;
  while (i < give.length && j < get.length) {
    const a = Math.min(give[i].left, get[j].left);
    transfers.push({ from: give[i].name, to: get[j].name, amount: a });
    give[i].left -= a; get[j].left -= a;
    if (give[i].left < 0.005) i++;
    if (get[j].left < 0.005) j++;
  }
  return { total, rows, transfers };
}

// ---------------------------------------------------------------- which pack is cheaper
export interface Pack { name: string; price: number; amount: number }
export function unitPrices(packs: Pack[]) {
  const rows = packs.filter((p) => p.amount > 0 && p.price >= 0).map((p) => ({ ...p, perUnit: p.price / p.amount }));
  const best = rows.length ? Math.min(...rows.map((r) => r.perUnit)) : 0;
  return rows.map((r) => ({ ...r, moreThanBestPct: best > 0 ? (r.perUnit / best - 1) * 100 : 0, best: r.perUnit === best })).sort((a, b) => a.perUnit - b.perUnit);
}

// ---------------------------------------------------------------- shared rent by room size
export interface Room { name: string; size: number; extra: number }
/** Each room pays in proportion to its size, plus a weight for extras such as its own bathroom (a % on top of its size). */
export function rentByRoom(totalRent: number, rooms: Room[]) {
  const w = rooms.map((r) => Math.max(0, r.size) * (1 + Math.max(0, r.extra) / 100));
  const sum = w.reduce((s, x) => s + x, 0) || 1;
  return rooms.map((r, i) => ({ name: r.name, share: totalRent * w[i] / sum, pct: w[i] / sum * 100 }));
}

// ---------------------------------------------------------------- tip and service charge
export function tipSplit(bill: number, tipPct: number, serviceChargePct: number, people: number) {
  const service = bill * serviceChargePct / 100;
  const tip = bill * tipPct / 100;
  const total = bill + service + tip;
  return { service, tip, total, each: people > 0 ? total / people : total };
}

// ---------------------------------------------------------------- a written repayment plan for a loan to a friend
export function friendLoanPlan(amount: number, yearlyRatePct: number, months: number) {
  const r = yearlyRatePct / 1200;
  const pay = r === 0 ? amount / months : amount * r / (1 - Math.pow(1 + r, -months));
  const rows: { month: number; payment: number; interest: number; principal: number; balance: number }[] = [];
  let bal = amount;
  for (let m = 1; m <= months; m++) {
    const interest = bal * r;
    const principal = Math.min(bal, pay - interest);
    bal -= principal;
    rows.push({ month: m, payment: pay, interest, principal, balance: Math.max(0, bal) });
  }
  return { payment: pay, rows, totalInterest: pay * months - amount };
}

// ---------------------------------------------------------------- converting with a rate you typed
export const convert = (amount: number, rate: number) => amount * rate;
