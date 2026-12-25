/** A "where things are" list for family: what exists, where to find it, who knows. Never account numbers or passwords. */
import { sensitiveNote } from './dataSafety';

export interface MapEntry { id: string; what: string; where: string; who: string }
export const STARTERS = ['Savings account', 'Fixed deposit', 'Insurance policy', 'Loan papers', 'Property papers', 'Will', 'Investment statements', 'Locker', 'Tax returns', 'Passport and ID copies'];

/** Why an entry cannot be added, or null when it can. */
export function problem(e: Pick<MapEntry, 'what' | 'where' | 'who'>): string | null {
  if (!e.what.trim()) return 'Say what it is.';
  if (!e.where.trim()) return 'Say where to find it.';
  return sensitiveNote(`${e.what} ${e.where} ${e.who}`);
}
export function toText(list: MapEntry[], dateISO: string): string {
  if (list.length === 0) return '';
  const lines = list.map((e, i) => `${i + 1}. ${e.what}\n   Where: ${e.where}${e.who.trim() ? `\n   Who knows: ${e.who.trim()}` : ''}`);
  return `Where things are (written ${dateISO})\nNo account numbers or passwords are kept here.\n\n${lines.join('\n\n')}\n`;
}
/** Starter items you have not listed yet. */
export const missing = (list: MapEntry[]) => STARTERS.filter((s) => !list.some((e) => e.what.toLowerCase().includes(s.toLowerCase().split(' ')[0])));
