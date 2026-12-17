import { describe, expect, it } from 'vitest';
import { buildBackup, type Store } from './deviceData';
import { backupDue, csvFiles, healthCheck, looksCleared, maskMoney, repair, restoreGroups, restorePreview, sensitiveNote, storageLevel, wipeGroup } from './dataSafety';

function mem(init: Record<string, string> = {}): Store {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('backup reminder and storage', () => {
  it('is due after a week', () => {
    expect(backupDue(null, '2026-03-20')).toBe(true);
    expect(backupDue('2026-03-14T10:00:00Z', '2026-03-20')).toBe(false);
    expect(backupDue('2026-03-13T10:00:00Z', '2026-03-20')).toBe(true);
  });
  it('warns as storage fills', () => {
    expect(storageLevel(1_000_000).level).toBe('ok'); expect(storageLevel(7_500_000).level).toBe('high'); expect(storageLevel(9_500_000)).toEqual({ pct: 95, level: 'full' });
  });
  it('spots cleared browser data', () => {
    expect(looksCleared(mem({ 'fis.a': '1' }), 12)).toBe(true); expect(looksCleared(mem({ 'fis.a': '1', 'fis.b': '1', 'fis.c': '1', 'fis.d': '1' }), 12)).toBe(false); expect(looksCleared(mem(), null)).toBe(false);
  });
});

describe('restore', () => {
  const backup = buildBackup(mem({ 'fis.ledger.txns': '[1]', 'fis.bills.list': '[2]', 'fis.goals.list': '[3]' }));
  it('previews what changes', () => {
    const cur = mem({ 'fis.ledger.txns': '[1]', 'fis.bills.list': '[9]', 'fis.extra.x': '1' });
    const p = restorePreview(backup, cur, 'replace');
    expect(p.counts).toEqual({ new: 1, changed: 1, same: 1 });
    expect(p.removed.map((r) => r.key)).toEqual(['fis.extra.x']);
    expect(restorePreview(backup, cur, 'merge').removed).toEqual([]);
  });
  it('restores and wipes one tool only', () => {
    const cur = mem({ 'fis.bills.list': '[9]', 'fis.goals.list': '[8]' });
    expect(restoreGroups(backup, cur, ['bills'])).toEqual({ written: 1, skipped: 0 });
    expect(cur.getItem('fis.bills.list')).toBe('[2]'); expect(cur.getItem('fis.goals.list')).toBe('[8]');
    expect(wipeGroup(cur, 'goals')).toBe(1); expect(cur.getItem('fis.goals.list')).toBeNull();
  });
});

describe('health check and repair', () => {
  it('finds and removes unusable entries', () => {
    const s = mem({ 'fis.ledger.txns': JSON.stringify([{ date: '2026-03-01', amount: 5 }, { date: 'soon', amount: 5 }, { date: '2026-03-02', amount: 'x' }]), 'fis.bills.list': 'oops' });
    const p = healthCheck(s);
    expect(p.map((x) => `${x.key}:${x.index}`)).toEqual(['fis.ledger.txns:1', 'fis.ledger.txns:2', 'fis.bills.list:null']);
    expect(repair(s, p)).toBe(2);
    expect(JSON.parse(s.getItem('fis.ledger.txns')!)).toHaveLength(1);
    expect(healthCheck(mem())).toEqual([]);
  });
});

describe('notes, exports and masking', () => {
  it('flags card numbers and passwords but not ordinary numbers', () => {
    expect(sensitiveNote('card 4111 1111 1111 1111 used')).toMatch(/card number/);
    expect(sensitiveNote('order 1234567890123 shipped')).toBeNull();
    expect(sensitiveNote('bank password: hunter22')).toMatch(/password/);
    expect(sensitiveNote('Paid ₹450 for lunch')).toBeNull();
  });
  it('writes a CSV per list', () => {
    const f = csvFiles(mem({ 'fis.ledger.txns': JSON.stringify([{ date: '2026-03-01', note: 'a "b"', amount: 5, tags: ['x'] }]), 'fis.today.hidden': '{}' }));
    expect(f).toEqual([{ name: 'ledger.txns.csv', text: '"date","note","amount"\n"2026-03-01","a ""b""","5"' }]);
  });
  it('masks amounts', () => { expect(maskMoney('₹1,200.50 left')).toBe('₹••• left'); });
});
