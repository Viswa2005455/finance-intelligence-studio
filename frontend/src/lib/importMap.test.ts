import { describe, expect, it } from 'vitest';
import { SAMPLE_CSV, guessMapping, headersOf, importMapped, parseDateLoose, parseSigned, undoImport } from './importMap';

describe('dates and signed amounts', () => {
  it('reads many date styles', () => {
    expect(parseDateLoose('5 Mar 2026')).toBe('2026-03-05'); expect(parseDateLoose('05-Mar-26')).toBe('2026-03-05'); expect(parseDateLoose('Mar 5, 2026')).toBe('2026-03-05');
    expect(parseDateLoose('05/03/26')).toBe('2026-03-05'); expect(parseDateLoose('31 Feb 2026')).toBeNull(); expect(parseDateLoose('hello')).toBeNull();
  });
  it('reads brackets, Dr and Cr and Indian commas', () => {
    expect(parseSigned('(500)')).toBe(-500); expect(parseSigned('1,23,456.50 Dr')).toBe(-123456.5); expect(parseSigned('500 Cr')).toBe(500); expect(parseSigned('-5')).toBe(-5); expect(parseSigned('abc')).toBeNull(); expect(parseSigned('')).toBeNull();
  });
});
describe('mapped import', () => {
  it('guesses the columns of an unusual bank file and imports them', () => {
    const { head, rows } = headersOf(SAMPLE_CSV); const m = guessMapping(head);
    expect(m).toMatchObject({ date: 0, note: 1, debit: 2, credit: 3, amount: -1 });
    let n = 0; const r = importMapped(rows, m, [], () => 'id' + n++);
    expect(r.txns.map((t) => [t.kind, t.amount, t.category])).toEqual([['out', 450, 'Food'], ['in', 50000, 'Other']]);
  });
  it('reports skipped rows with the reason, finds duplicates, flips sign, and undoes', () => {
    const rows = [['bad', '5'], ['01/03/2026', ''], ['01/03/2026', '-100'], ['01/03/2026', '-100']];
    let n = 0; const r = importMapped(rows, { date: 0, amount: 1, debit: -1, credit: -1, note: -1, skipTop: 0, flip: false }, [], () => 'x' + n++);
    expect(r.skipped).toEqual([{ row: 2, why: 'date not understood' }, { row: 3, why: 'no amount' }]); expect(r.duplicates).toBe(1); expect(r.txns).toHaveLength(1);
    const f = importMapped([['01/03/2026', '-100']], { date: 0, amount: 1, debit: -1, credit: -1, note: -1, skipTop: 0, flip: true }, [], () => 'y');
    expect(f.txns[0].kind).toBe('in'); expect(undoImport(r.txns, ['x0'])).toHaveLength(0);
  });
});
