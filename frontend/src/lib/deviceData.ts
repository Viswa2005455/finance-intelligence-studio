/** Backup, restore and wipe for the figures typed into tools, which live only in this browser. */
export type Store = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'fis.';
const SKIP = new Set(['fis.lastUser']);
export const isAppKey = (k: string) => k.startsWith(PREFIX) && !SKIP.has(k);

export function appKeys(s: Store): string[] {
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && isAppKey(k)) keys.push(k); }
  return keys.sort();
}

export interface Group { name: string; items: number; bytes: number }
/** Groups keys by the first word after `fis.`, e.g. `fis.protect.tab` belongs to `protect`. */
export function summarize(s: Store): { groups: Group[]; items: number; bytes: number } {
  const m = new Map<string, Group>();
  let bytes = 0;
  for (const k of appKeys(s)) {
    const name = k.slice(PREFIX.length).split('.')[0] || 'other';
    const b = (k.length + (s.getItem(k) ?? '').length) * 2;
    const g = m.get(name) ?? { name, items: 0, bytes: 0 };
    g.items++; g.bytes += b; bytes += b;
    m.set(name, g);
  }
  return { groups: [...m.values()].sort((a, b) => b.bytes - a.bytes), items: [...m.values()].reduce((x, g) => x + g.items, 0), bytes };
}

export interface Backup { app: 'finlight'; version: 1; createdAt: string; items: Record<string, string> }
export function buildBackup(s: Store, now = new Date()): Backup {
  const items: Record<string, string> = {};
  for (const k of appKeys(s)) { const v = s.getItem(k); if (v !== null) items[k] = v; }
  return { app: 'finlight', version: 1, createdAt: now.toISOString(), items };
}

// ---------------------------------------------------------------- passphrase encryption (AES-GCM, key from PBKDF2)
export interface Encrypted { app: 'finlight'; version: 1; encrypted: true; kdf: 'PBKDF2-SHA256'; iterations: number; salt: string; iv: string; data: string }
const ITER = 210_000;
const b64 = (u: Uint8Array) => { let s = ''; u.forEach((x) => { s += String.fromCharCode(x); }); return btoa(s); };
const unb64 = (t: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
async function keyFrom(pass: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptBackup(b: Backup, pass: string): Promise<Encrypted> {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFrom(pass, salt, ITER);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(b))));
  return { app: 'finlight', version: 1, encrypted: true, kdf: 'PBKDF2-SHA256', iterations: ITER, salt: b64(salt), iv: b64(iv), data: b64(ct) };
}
export async function decryptBackup(e: Encrypted, pass: string): Promise<Backup> {
  try {
    const key = await keyFrom(pass, unb64(e.salt), e.iterations);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(e.iv) }, key, unb64(e.data));
    return JSON.parse(new TextDecoder().decode(pt)) as Backup;
  } catch {
    throw new Error('Wrong passphrase, or the file is damaged.');
  }
}

// ---------------------------------------------------------------- reading a file the user chose
export type Parsed = { kind: 'plain'; backup: Backup } | { kind: 'encrypted'; payload: Encrypted };
export function parseBackup(text: string): Parsed {
  let o: unknown;
  try { o = JSON.parse(text.replace(/^﻿/, '')); } catch { throw new Error('This file is not a Finlight backup.'); }
  const r = o as Partial<Backup & Encrypted> | null;
  if (!r || r.app !== 'finlight' || r.version !== 1) throw new Error('This file is not a Finlight backup.');
  if (r.encrypted) {
    if (!r.salt || !r.iv || !r.data || typeof r.iterations !== 'number' || r.iterations < 1000 || r.iterations > 5_000_000) throw new Error('The encrypted backup is damaged.');
    return { kind: 'encrypted', payload: r as Encrypted };
  }
  if (!r.items || typeof r.items !== 'object') throw new Error('The backup has no data in it.');
  return { kind: 'plain', backup: r as Backup };
}

/** Writes only keys the app owns. Returns how many were written and how many were skipped. */
export function restoreBackup(b: Backup, s: Store, mode: 'merge' | 'replace'): { written: number; skipped: number } {
  if (mode === 'replace') wipe(s);
  let written = 0, skipped = 0;
  for (const [k, v] of Object.entries(b.items)) {
    if (!isAppKey(k) || typeof v !== 'string') { skipped++; continue; }
    try { JSON.parse(v); s.setItem(k, v); written++; } catch { skipped++; }
  }
  return { written, skipped };
}

export function wipe(s: Store): number {
  const keys = appKeys(s);
  keys.forEach((k) => s.removeItem(k));
  return keys.length;
}

export const strongEnough = (p: string) => p.length >= 8;
