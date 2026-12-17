import { describe, expect, it } from 'vitest';
import type { Txn } from './ledger';
import { listKeys, listSnapshots, prettyBytes, restoreSnapshot, splitOld, takeSnapshot, type Store } from './storageTools';

function mem(init: Record<string, string> = {}): Store & { m: Map<string, string> } {
  const m = new Map(Object.entries(init));
  return { m, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}
describe('storage tools', () => {
  it('lists only Finlight keys, biggest first', () => {
    const s = mem({ 'fis.a': 'x', 'fis.b': 'xxxxxxxx', other: 'zzzz' });
    expect(listKeys(s).map((k) => k.key)).toEqual(['fis.b', 'fis.a']); expect(prettyBytes(500)).toBe('500 B'); expect(prettyBytes(2048)).toBe('2.0 KB'); expect(prettyBytes(3 * 1048576)).toBe('3.00 MB');
  });
  it('snapshots, keeps only the newest few, and restores with an undo snapshot', () => {
    const s = mem({ 'fis.ledger.txns': '[1]' });
    for (const d of ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']) takeSnapshot(s, 'test', d, 3);
    expect(listSnapshots(s).map((x) => x.when)).toEqual(['2026-01-04', '2026-01-03', '2026-01-02']);
    s.setItem('fis.ledger.txns', '[1,2,3]');
    expect(restoreSnapshot(s, 'fis.snapshot.2026-01-04', '2026-02-01')).toBe(1);
    expect(s.getItem('fis.ledger.txns')).toBe('[1]'); expect(listSnapshots(s)[0].label).toBe('Before restoring a snapshot');
    expect(restoreSnapshot(s, 'fis.snapshot.nope', 'x')).toBe(0);
  });
  it('snapshots do not contain earlier snapshots', () => {
    const s = mem({ 'fis.a': '1' }); takeSnapshot(s, 'one', '2026-01-01'); takeSnapshot(s, 'two', '2026-01-02');
    expect(Object.keys(JSON.parse(s.getItem('fis.snapshot.2026-01-02')!).data)).toEqual(['fis.a']);
  });
  it('splits old entries by years', () => {
    const t = (id: string, date: string): Txn => ({ id, date, kind: 'out', amount: 1, category: 'Food', note: '' });
    const r = splitOld([t('1', '2019-05-01'), t('2', '2024-05-01')], '2026-03-10', 5); expect(r.old.map((x) => x.id)).toEqual(['1']); expect(r.keep.map((x) => x.id)).toEqual(['2']);
  });
});
