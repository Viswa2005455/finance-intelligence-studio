/** See what Finlight keeps on this device, take safety snapshots before risky actions, and remove very old entries. */
import type { Txn } from './ledger';
export interface Store { length: number; key(i: number): string | null; getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
const PREFIX = 'fis.';
export const SNAP_PREFIX = 'fis.snapshot.';

export function listKeys(s: Store): { key: string; bytes: number }[] {
  const out: { key: string; bytes: number }[] = [];
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(PREFIX)) out.push({ key: k, bytes: ((s.getItem(k) ?? '').length + k.length) * 2 }); }
  return out.sort((a, b) => b.bytes - a.bytes);
}
export const prettyBytes = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

/** Keeps a copy of every tool's data under one key, at most `keep` copies (oldest removed first). Snapshots never include other snapshots. */
export function takeSnapshot(s: Store, label: string, now: string, keep = 3): string {
  const data: Record<string, string> = {};
  for (const { key } of listKeys(s)) if (!key.startsWith(SNAP_PREFIX)) data[key] = s.getItem(key) ?? '';
  const name = `${SNAP_PREFIX}${now}`;
  s.setItem(name, JSON.stringify({ label, now, data }));
  const snaps = listSnapshots(s);
  for (const old of snaps.slice(keep)) s.removeItem(old.key);
  return name;
}
export function listSnapshots(s: Store): { key: string; label: string; when: string }[] {
  const out: { key: string; label: string; when: string }[] = [];
  for (const { key } of listKeys(s)) if (key.startsWith(SNAP_PREFIX)) { try { const o = JSON.parse(s.getItem(key) ?? '{}'); out.push({ key, label: o.label ?? '', when: o.now ?? key.slice(SNAP_PREFIX.length) }); } catch { /* skip unreadable */ } }
  return out.sort((a, b) => b.when.localeCompare(a.when));
}
/** Puts a snapshot back. Returns the number of keys restored. Takes a new snapshot first so this can be undone too. */
export function restoreSnapshot(s: Store, key: string, now: string): number {
  const raw = s.getItem(key); if (!raw) return 0;
  let o: { data?: Record<string, string> }; try { o = JSON.parse(raw); } catch { return 0; }
  if (!o.data) return 0;
  takeSnapshot(s, 'Before restoring a snapshot', now);
  let n = 0; for (const [k, v] of Object.entries(o.data)) { if (k.startsWith(PREFIX) && !k.startsWith(SNAP_PREFIX)) { s.setItem(k, v); n++; } }
  return n;
}
/** Entries older than the given number of whole years, and the list without them. */
export function splitOld(txns: Txn[], today: string, years: number): { old: Txn[]; keep: Txn[] } {
  const d = new Date(`${today}T12:00:00`); d.setFullYear(d.getFullYear() - years);
  const cut = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { old: txns.filter((t) => t.date < cut), keep: txns.filter((t) => t.date >= cut) };
}
