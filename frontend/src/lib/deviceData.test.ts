import { describe, expect, it } from 'vitest';
import { appKeys, buildBackup, decryptBackup, encryptBackup, parseBackup, restoreBackup, strongEnough, summarize, wipe, type Store } from './deviceData';

class Mem implements Store {
  private m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}
const seed = () => {
  const s = new Mem();
  s.setItem('fis.protect.tab', '"life"'); s.setItem('fis.protect.life', '{"a":1}'); s.setItem('fis.life.fire', '{"b":2}');
  s.setItem('fis.lastUser', '"u1"'); s.setItem('other.thing', '"x"');
  return s;
};

describe('device data', () => {
  it('only app keys are listed, never the internal user marker', () => expect(appKeys(seed())).toEqual(['fis.life.fire', 'fis.protect.life', 'fis.protect.tab']));
  it('groups by tool and sums size', () => {
    const r = summarize(seed());
    expect(r.items).toBe(3);
    expect(r.groups.find((g) => g.name === 'protect')!.items).toBe(2);
    expect(r.bytes).toBeGreaterThan(0);
  });
  it('wipe removes app keys and leaves the rest', () => {
    const s = seed();
    expect(wipe(s)).toBe(3);
    expect(s.getItem('fis.lastUser')).toBe('"u1"');
    expect(s.getItem('other.thing')).toBe('"x"');
    expect(appKeys(s)).toEqual([]);
  });
  it('backup then restore into an empty store gives the same data', () => {
    const b = buildBackup(seed(), new Date('2026-01-01T00:00:00Z'));
    expect(Object.keys(b.items)).toHaveLength(3);
    const t = new Mem();
    expect(restoreBackup(b, t, 'merge')).toEqual({ written: 3, skipped: 0 });
    expect(t.getItem('fis.life.fire')).toBe('{"b":2}');
  });
  it('restore refuses foreign keys and values that are not JSON', () => {
    const t = new Mem();
    const r = restoreBackup({ app: 'finlight', version: 1, createdAt: '', items: { 'evil.key': '1', 'fis.lastUser': '"x"', 'fis.ok': '{"a":1}', 'fis.bad': '{oops' } }, t, 'merge');
    expect(r).toEqual({ written: 1, skipped: 3 });
    expect(t.getItem('evil.key')).toBeNull();
  });
  it('replace mode clears first, merge keeps existing', () => {
    const b = { app: 'finlight' as const, version: 1 as const, createdAt: '', items: { 'fis.new': '1' } };
    const a = seed(); restoreBackup(b, a, 'merge');
    expect(a.getItem('fis.protect.tab')).toBe('"life"');
    const c = seed(); restoreBackup(b, c, 'replace');
    expect(appKeys(c)).toEqual(['fis.new']);
  });
});

describe('encryption', () => {
  it('round trip with the right passphrase', async () => {
    const b = buildBackup(seed());
    const e = await encryptBackup(b, 'correct horse');
    expect(JSON.stringify(e)).not.toContain('protect');
    expect(await decryptBackup(e, 'correct horse')).toEqual(b);
  });
  it('wrong passphrase fails with a clear message', async () => {
    const e = await encryptBackup(buildBackup(seed()), 'right-pass');
    await expect(decryptBackup(e, 'wrong-pass')).rejects.toThrow(/Wrong passphrase/);
  });
  it('two encryptions of the same data differ (fresh salt and iv)', async () => {
    const b = buildBackup(seed());
    const [x, y] = await Promise.all([encryptBackup(b, 'same-pass-1'), encryptBackup(b, 'same-pass-1')]);
    expect(x.data).not.toBe(y.data);
  });
});

describe('parsing', () => {
  it('recognises plain and encrypted files and rejects others', async () => {
    const b = buildBackup(seed());
    expect(parseBackup(JSON.stringify(b)).kind).toBe('plain');
    expect(parseBackup(JSON.stringify(await encryptBackup(b, 'passphrase1'))).kind).toBe('encrypted');
    expect(parseBackup('﻿' + JSON.stringify(b)).kind).toBe('plain');
    expect(() => parseBackup('not json')).toThrow(/not a Finlight backup/);
    expect(() => parseBackup('{"app":"other","version":1}')).toThrow(/not a Finlight backup/);
    expect(() => parseBackup('{"app":"finlight","version":1,"encrypted":true,"salt":"a","iv":"b","data":"c","iterations":1}')).toThrow(/damaged/);
  });
  it('passphrase length rule', () => { expect(strongEnough('short')).toBe(false); expect(strongEnough('long enough')).toBe(true); });
});
