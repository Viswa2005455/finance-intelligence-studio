/** Safer backups: weekly reminder, restore preview, restore one tool only, storage warning, health check, card-number warning, per-tool wipe. */
import { csvCell } from './format';
import { appKeys, isAppKey, type Backup, type Store } from './deviceData';

const PREFIX = 'fis.';
const MS = 86400000;
export const groupOf = (k: string) => k.slice(PREFIX.length).split('.')[0] || 'other';

/** True when the last backup is older than `days` (or there never was one). */
export function backupDue(last: string | null, todayISO: string, days = 7): boolean {
  if (!last) return true;
  const a = Date.parse(last.slice(0, 10)), b = Date.parse(todayISO);
  return Number.isNaN(a) || (b - a) / MS >= days;
}

export interface PreviewRow { key: string; group: string; status: 'new' | 'changed' | 'same'; }
/** What a restore would do, key by key. `replace` also lists keys that would be removed. */
export function restorePreview(b: Backup, s: Store, mode: 'merge' | 'replace') {
  const rows: PreviewRow[] = [];
  for (const [k, v] of Object.entries(b.items)) {
    if (!isAppKey(k)) continue;
    const cur = s.getItem(k);
    rows.push({ key: k, group: groupOf(k), status: cur === null ? 'new' : cur === v ? 'same' : 'changed' });
  }
  const removed = mode === 'replace' ? appKeys(s).filter((k) => !(k in b.items)).map((k) => ({ key: k, group: groupOf(k) })) : [];
  const groups = [...new Set(rows.map((r) => r.group))].sort();
  return { rows, removed, groups, counts: { new: rows.filter((r) => r.status === 'new').length, changed: rows.filter((r) => r.status === 'changed').length, same: rows.filter((r) => r.status === 'same').length } };
}

/** Restores only the chosen tools' keys. Everything else on the device stays as it is. */
export function restoreGroups(b: Backup, s: Store, groups: string[]): { written: number; skipped: number } {
  let written = 0, skipped = 0;
  for (const [k, v] of Object.entries(b.items)) {
    if (!isAppKey(k) || !groups.includes(groupOf(k))) continue;
    if (typeof v !== 'string') { skipped++; continue; }
    try { JSON.parse(v); s.setItem(k, v); written++; } catch { skipped++; }
  }
  return { written, skipped };
}

/** Removes one tool's data. Returns how many keys went. */
export function wipeGroup(s: Store, group: string): number {
  const keys = appKeys(s).filter((k) => groupOf(k) === group);
  keys.forEach((k) => s.removeItem(k));
  return keys.length;
}

/** Browsers allow about 5 million characters of storage per site. Warns from 70% used. */
export const QUOTA_BYTES = 10_000_000; // 5M characters at 2 bytes each
export function storageLevel(bytes: number, quota = QUOTA_BYTES) {
  const pct = Math.round((bytes / quota) * 100);
  return { pct, level: pct >= 90 ? 'full' as const : pct >= 70 ? 'high' as const : 'ok' as const };
}

/** The Money log had entries and now has none while other tools still do: the browser's data was probably cleared. */
export function looksCleared(s: Store, lastKnownCount: number | null): boolean {
  if (lastKnownCount === null || lastKnownCount < 3) return false;
  const now = appKeys(s).length;
  return now < Math.ceil(lastKnownCount / 3);
}

// ---------------------------------------------------------------- health check
export interface Problem { key: string; index: number | null; what: string }
const isDate = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
/** Looks through lists kept by the main tools for entries that cannot be used: no valid date, no amount, not a list at all. */
export function healthCheck(s: Store): Problem[] {
  const out: Problem[] = [];
  const lists: { key: string; date?: string; amount?: string }[] = [
    { key: 'fis.ledger.txns', date: 'date', amount: 'amount' },
    { key: 'fis.bills.list', date: 'due', amount: 'amount' },
    { key: 'fis.invoices.list', date: 'due', amount: 'amount' },
    { key: 'fis.goals.list', amount: 'target' },
  ];
  for (const l of lists) {
    const raw = s.getItem(l.key);
    if (raw === null) continue;
    let v: unknown;
    try { v = JSON.parse(raw); } catch { out.push({ key: l.key, index: null, what: 'cannot be read' }); continue; }
    if (!Array.isArray(v)) { out.push({ key: l.key, index: null, what: 'is not a list' }); continue; }
    v.forEach((e: Record<string, unknown>, i) => {
      if (!e || typeof e !== 'object') { out.push({ key: l.key, index: i, what: 'entry is empty' }); return; }
      if (l.date && !isDate(e[l.date])) out.push({ key: l.key, index: i, what: 'has no valid date' });
      if (l.amount && !(typeof e[l.amount] === 'number' && Number.isFinite(e[l.amount] as number))) out.push({ key: l.key, index: i, what: 'has no valid amount' });
    });
  }
  return out;
}
/** Drops the entries healthCheck flagged. Returns how many were removed. */
export function repair(s: Store, problems: Problem[]): number {
  let n = 0;
  const byKey = new Map<string, number[]>();
  for (const p of problems) if (p.index !== null) byKey.set(p.key, [...(byKey.get(p.key) ?? []), p.index]);
  for (const [k, idx] of byKey) {
    const arr = JSON.parse(s.getItem(k) ?? '[]') as unknown[];
    const keep = arr.filter((_, i) => !idx.includes(i));
    n += arr.length - keep.length;
    s.setItem(k, JSON.stringify(keep));
  }
  return n;
}

// ---------------------------------------------------------------- never keep card numbers or passwords
const luhn = (d: string) => { let s = 0, alt = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; } return s % 10 === 0; };
/** True when a note holds something that looks like a card number or says it has a password/PIN/CVV. */
export function sensitiveNote(text: string): string | null {
  for (const m of text.matchAll(/\b(?:\d[ -]?){13,19}\b/g)) { const d = m[0].replace(/\D/g, ''); if (d.length >= 13 && d.length <= 19 && luhn(d)) return 'This looks like a card number. Finlight should not hold it: please remove it.'; }
  if (/\b(password|passcode|cvv|cvc|pin)\b\s*[:=is-]*\s*\S{3,}/i.test(text)) return 'This looks like a password, PIN or card code. Please remove it.';
  if (/\b(otp|one[- ]time (code|password))\b\D{0,12}\d{4,8}\b/i.test(text)) return 'This looks like a one-time code. Never save or share these: please remove it.';
  return null;
}

// ---------------------------------------------------------------- readable exports
const q = csvCell;
/** One CSV per list that holds objects, named after its key. */
export function csvFiles(s: Store): { name: string; text: string }[] {
  const files: { name: string; text: string }[] = [];
  for (const k of appKeys(s)) {
    let v: unknown; try { v = JSON.parse(s.getItem(k) ?? 'null'); } catch { continue; }
    if (!Array.isArray(v) || !v.length || !v.every((e) => e && typeof e === 'object' && !Array.isArray(e))) continue;
    const cols = [...new Set(v.flatMap((e) => Object.keys(e as object)))].filter((c) => (v as Record<string, unknown>[]).every((e) => typeof e[c] !== 'object' || e[c] === null));
    if (!cols.length) continue;
    files.push({ name: `${k.slice(PREFIX.length)}.csv`, text: [cols.map(q).join(','), ...(v as Record<string, unknown>[]).map((e) => cols.map((c) => q(e[c])).join(','))].join('\n') });
  }
  return files;
}

/** Hides digits in a money text: "₹1,200.50" becomes "₹•••". Used by hide-amounts mode. */
export const maskMoney = (t: string) => t.replace(/(\d[\d,]*(?:\.\d+)?)/g, '•••');
