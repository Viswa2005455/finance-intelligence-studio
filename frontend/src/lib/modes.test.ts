import { describe, expect, it } from 'vitest';
import { NAV } from '../nav';
import { CORE, MODES, hiddenFor } from './modes';
const paths = NAV.map((n) => n.to);
describe('menu modes', () => {
  it('only mention real pages', () => { for (const m of MODES) for (const p of m.show) expect(paths, `${m.key}: ${p}`).toContain(p); for (const p of CORE) expect(paths, p).toContain(p); });
  it('everything hides nothing; others always keep the core pages', () => {
    expect(hiddenFor('everyone', paths)).toEqual([]); expect(hiddenFor('unknown', paths)).toEqual([]);
    for (const m of MODES.filter((x) => x.key !== 'everyone')) { const h = hiddenFor(m.key, paths); expect(h.length).toBeGreaterThan(10); CORE.forEach((c) => expect(h).not.toContain(c)); m.show.forEach((c) => expect(h).not.toContain(c)); }
  });
});
