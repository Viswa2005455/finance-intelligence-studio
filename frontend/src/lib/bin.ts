/** Recently deleted Money log entries, kept for 30 days so a slip can be taken back. */
import type { Txn } from './ledger';

export interface Binned { txn: Txn; on: string }
const MS = 86400000;
export const KEEP_DAYS = 30;
const fresh = (b: Binned, todayISO: string) => (Date.parse(todayISO) - Date.parse(b.on)) / MS <= KEEP_DAYS;

export function addToBin(bin: Binned[], txns: Txn[], todayISO: string, cap = 200): Binned[] {
  const ids = new Set(txns.map((t) => t.id));
  return [...txns.map((txn) => ({ txn, on: todayISO })), ...bin.filter((b) => !ids.has(b.txn.id) && fresh(b, todayISO))].slice(0, cap);
}
/** What can still be put back: recent, and not already back in the log. */
export function restorable(bin: Binned[], live: Txn[], todayISO: string): Binned[] {
  const ids = new Set(live.map((t) => t.id));
  return bin.filter((b) => !ids.has(b.txn.id) && fresh(b, todayISO));
}
