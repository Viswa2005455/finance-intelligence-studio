import { monthOf, monthSummary, type Txn } from './ledger';
import { monthsBetween, percent, remaining, saved, type Goal } from './goals';

export interface Gift { id: string; who: string; budget: number; date: string; put: number }

/** Monthly amount needed for a gift by its date, from what has been put aside. */
export function giftPerMonth(g: Gift, todayISO: string): number | null {
  const m = monthsBetween(todayISO, g.date);
  if (m <= 0) return g.put >= g.budget ? 0 : null;
  return Math.max(0, Math.ceil((g.budget - g.put) / m));
}

/** Simple retirement corpus: yearly cost today, grown by inflation to retirement, times years of cover, ignoring returns after. All assumptions are returned so they can be shown. */
export function retirement(i: { age: number; retireAge: number; monthlyCost: number; inflationPct: number; yearsAfter: number; returnPct: number }) {
  const years = Math.max(0, i.retireAge - i.age);
  const costThen = i.monthlyCost * 12 * (1 + i.inflationPct / 100) ** years;
  const corpus = costThen * i.yearsAfter;
  const n = years * 12; const r = i.returnPct / 1200;
  const monthly = n <= 0 ? corpus : r === 0 ? corpus / n : (corpus * r) / ((1 + r) ** n - 1);
  return { years, yearlyCostThen: Math.round(costThen), corpus: Math.round(corpus), monthlyNeeded: Math.round(monthly) };
}

/** Average monthly saving over the last `n` months before the given month. */
export function recentSavings(txns: Txn[], ym: string, n = 3): number | null {
  const months = [...new Set(txns.map((t) => monthOf(t.date)))].filter((m) => m < ym).sort().slice(-n);
  if (!months.length) return null;
  return Math.round(months.reduce((s, m) => s + monthSummary(txns, m).saved, 0) / months.length);
}

/** Compare a goal's monthly plan with what you actually saved lately. */
export function paceNote(planned: number, actual: number | null): string {
  if (actual === null) return 'Add a few months of entries to compare.';
  if (planned <= 0) return 'Set a monthly amount on the goal to compare.';
  if (actual >= planned) return `Your recent savings (${actual}) cover the plan (${planned}) each month.`;
  if (actual <= 0) return `Recent months left nothing over, so the plan of ${planned} a month needs a change in spending or a longer date.`;
  return `Recent savings are ${actual} a month against a plan of ${planned}. At that pace the goal takes ${Math.ceil(planned / actual * 100) / 100} times as long.`;
}

/** A plain text card for sharing or printing. */
export function goalCard(g: Goal, fmt: (v: number) => string): string {
  return [`Goal: ${g.name}`, `Target: ${fmt(g.target)}`, `Saved: ${fmt(saved(g))} (${percent(g)}%)`, `Still to go: ${fmt(remaining(g))}`, g.deadline ? `By: ${g.deadline}` : '', g.monthly ? `Monthly plan: ${fmt(g.monthly)}` : ''].filter(Boolean).join('\n');
}

/** Gentle goal line for the Today page. */
export function goalsLine(goals: Goal[]): string {
  const open = goals.filter((g) => g.target > 0 && remaining(g) > 0);
  if (!open.length) return 'No open goals.';
  const best = [...open].sort((a, b) => percent(b) - percent(a))[0];
  return `${open.length} open goal${open.length === 1 ? '' : 's'}. Closest: ${best.name} at ${percent(best)}%.`;
}
