import { describe, expect, it } from 'vitest';
import { say, status, statuses, totalCash, type EnvEntry, type Envelope } from './envelopes';

const env: Envelope = { id: 'e', name: 'Groceries', monthly: 5000 };
const en = (o: Partial<EnvEntry>) => ({ id: Math.random().toString(), envId: 'e', date: '2026-12-03', amount: 100, kind: 'spend', note: '', ...o }) as EnvEntry;
const fmt = (n: number) => `₹${n}`;

describe('cash envelopes', () => {
  it('subtracts spends and adds top-ups, for the chosen month only', () => {
    const s = status(env, [en({ amount: 1000 }), en({ kind: 'topup', amount: 500 }), en({ date: '2026-11-30', amount: 4000 }), en({ envId: 'other', amount: 9999 })], '2026-12');
    expect(s).toMatchObject({ allotted: 5500, spent: 1000, left: 4500, level: 'ok' });
  });
  it('warns when low, empty or over', () => {
    expect(status(env, [en({ amount: 4100 })], '2026-12').level).toBe('low');
    expect(status(env, [en({ amount: 5000 })], '2026-12').level).toBe('empty');
    const over = status(env, [en({ amount: 5200 })], '2026-12');
    expect(over.level).toBe('over'); expect(say(over, fmt)).toBe('Spent ₹200 more than this envelope held.');
  });
  it('adds up cash left across envelopes and copes with a zero envelope', () => {
    const list = statuses([env, { id: 'z', name: 'Spare', monthly: 0 }], [en({ amount: 1000 })], '2026-12');
    expect(totalCash(list)).toBe(4000);
    expect(list[1].level).toBe('empty');
  });
});
