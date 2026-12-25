import { describe, expect, it } from 'vitest';
import { NAV } from '../nav';
import { LANGS, resolveLang } from './i18n';
import { KEYS, translate, TRANSLATIONS } from './translations';

describe('languages', () => {
  it('every language has a translation for every key, in order, with none left blank', () => {
    for (const l of LANGS.filter((x) => x.code !== 'en')) {
      const row = TRANSLATIONS[l.code];
      expect(row, l.code).toBeDefined();
      expect(row.length, l.code).toBe(KEYS.length);
      row.forEach((s, i) => expect(s.trim().length, `${l.code}: ${KEYS[i]}`).toBeGreaterThan(0));
    }
  });
  it('covers every menu section and group', () => {
    for (const n of NAV) {
      expect(KEYS as readonly string[], n.label).toContain(n.label);
      expect(KEYS as readonly string[], n.group).toContain(n.group);
    }
  });
  it('translates, and leaves unknown text alone', () => {
    expect(translate('hi', 'Settings')).toBe('सेटिंग्स');
    expect(translate('ta', 'Home')).toBe('முகப்பு');
    expect(translate('de', 'Some new text')).toBe('Some new text');
    expect(translate('en', 'Settings')).toBe('Settings');
  });
  it('picks the phone or computer language when set to automatic', () => {
    expect(resolveLang('auto', ['ta-IN', 'en']).code).toBe('ta');
    expect(resolveLang('auto', ['sw-KE', 'fr-FR']).code).toBe('fr');
    expect(resolveLang('auto', ['sw-KE']).code).toBe('en');
    expect(resolveLang('ar').dir).toBe('rtl');
    expect(resolveLang('xx').code).toBe('en');
  });
});
