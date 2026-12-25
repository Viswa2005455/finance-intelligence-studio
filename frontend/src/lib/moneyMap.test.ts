import { describe, expect, it } from 'vitest';
import { missing, problem, toText, type MapEntry } from './moneyMap';

const e = (what: string, where = 'Blue file, top shelf', who = ''): MapEntry => ({ id: what, what, where, who });
describe('money map', () => {
  it('needs what and where, and refuses secrets', () => {
    expect(problem({ what: '', where: 'x', who: '' })).toMatch(/what/);
    expect(problem({ what: 'FD', where: '', who: '' })).toMatch(/where/);
    expect(problem({ what: 'Bank', where: 'password: hunter22', who: '' })).toMatch(/password/);
    expect(problem({ what: 'Will', where: 'Locker 4', who: 'Asha' })).toBeNull();
  });
  it('writes a plain text page', () => {
    const t = toText([e('Will', 'Locker', 'Asha')], '2026-12-19');
    expect(t).toContain('1. Will\n   Where: Locker\n   Who knows: Asha');
    expect(toText([], '2026-12-19')).toBe('');
  });
  it('lists starters not yet covered', () => {
    expect(missing([e('Insurance policy: health')])).not.toContain('Insurance policy');
    expect(missing([])).toHaveLength(10);
  });
});
