import { describe, expect, it } from 'vitest';
import { delimiterOf, parseCsv } from './ledger';
import { sensitiveNote } from './dataSafety';

describe('bank files with other separators', () => {
  it('reads semicolon and tab files, and still reads commas', () => {
    expect(parseCsv('date;note;amount\n01/12/2026;tea, hot;20')).toEqual([['date', 'note', 'amount'], ['01/12/2026', 'tea, hot', '20']]);
    expect(parseCsv('date\tamount\n2026-12-01\t5')).toEqual([['date', 'amount'], ['2026-12-01', '5']]);
    expect(parseCsv('a,b\n"x;y",2')).toEqual([['a', 'b'], ['x;y', '2']]);
    expect(delimiterOf('"a;b;c",d')).toBe(',');
  });
});
describe('one-time codes in notes', () => {
  it('warns about an OTP but not ordinary text', () => {
    expect(sensitiveNote('OTP is 482913')).toMatch(/one-time/);
    expect(sensitiveNote('hotpot dinner 4500')).toBeNull();
  });
});
