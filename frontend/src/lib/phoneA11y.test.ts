import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY, attrsFor, clampScale } from './display';
import { INSTALL_STEPS, a11yReport, speechChunks } from './phoneA11y';

describe('phone and accessibility helpers', () => {
  it('keeps text size in range', () => { expect(clampScale(80)).toBe(100); expect(clampScale(200)).toBe(150); expect(clampScale(123)).toBe(120); expect(clampScale(NaN)).toBe(100); });
  it('turns haptics into an attribute', () => { expect(attrsFor({ ...DEFAULT_DISPLAY, haptics: true })['data-haptics']).toBe('on'); expect(attrsFor(DEFAULT_DISPLAY)['data-haptics']).toBe('off'); });
  it('has install steps for both phones', () => expect(INSTALL_STEPS.map((s) => s.device.split(' ')[0])).toEqual(['iPhone', 'Android']));
  it('writes a report with blanks marked', () => { const r = a11yReport({ page: '/bills', what: 'Button had no name', tool: '', device: '' }, '2026-12-15'); expect(r).toContain('Page: /bills'); expect(r).toContain('Assistive tool: (none)'); });
  it('splits speech into short chunks', () => { const t = 'One sentence here. Another sentence follows. A third one ends it.'; const c = speechChunks(t, 30); expect(c.length).toBeGreaterThan(1); expect(c.join(' ')).toBe(t); expect(speechChunks('')).toEqual([]); });
});
