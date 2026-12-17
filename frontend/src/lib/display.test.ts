import { describe, expect, it } from 'vitest';
import { DEFAULT_DISPLAY, attrsFor, readDisplay } from './display';
describe('display choices', () => {
  it('falls back to defaults on bad data', () => { expect(readDisplay(null)).toEqual(DEFAULT_DISPLAY); expect(readDisplay('{bad')).toEqual(DEFAULT_DISPLAY); expect(readDisplay('5')).toEqual(DEFAULT_DISPLAY); });
  it('keeps saved choices and fills the rest', () => { expect(readDisplay('{"dyslexia":true}')).toEqual({ ...DEFAULT_DISPLAY, dyslexia: true }); });
  it('turns choices into page attributes', () => {
    const a = attrsFor({ ...DEFAULT_DISPLAY, dyslexia: true, spacing: 'wide', sepia: true });
    expect(a['data-dyslexia']).toBe('on'); expect(a['data-spacing']).toBe('wide'); expect(a['data-sepia']).toBe('on'); expect(a['data-bigbuttons']).toBe('off');
  });
});
