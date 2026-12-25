import { describe, expect, it } from 'vitest';
import { addToBin, restorable } from './bin';
import type { Txn } from './ledger';

const t = (id: string) => ({ id, date: '2026-12-01', kind: 'out', amount: 1, category: 'Food', note: id }) as Txn;

describe('recently deleted', () => {
  it('keeps the newest first and drops things older than 30 days', () => {
    const old = [{ txn: t('old'), on: '2026-10-01' }, { txn: t('ok'), on: '2026-12-01' }];
    expect(addToBin(old, [t('new')], '2026-12-17').map((b) => b.txn.id)).toEqual(['new', 'ok']);
  });
  it('does not offer an entry that is already back', () => {
    const bin = addToBin([], [t('a'), t('b')], '2026-12-17');
    expect(restorable(bin, [t('a')], '2026-12-17').map((b) => b.txn.id)).toEqual(['b']);
  });
  it('respects the cap', () => {
    expect(addToBin([], [t('a'), t('b'), t('c')], '2026-12-17', 2)).toHaveLength(2);
  });
});
