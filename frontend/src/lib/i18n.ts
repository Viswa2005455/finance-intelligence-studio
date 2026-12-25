/** Interface languages. The menu, section names, page titles, the bottom bar and other navigation text are translated;
 * detailed text inside each tool is still English. Translations should be reviewed by native speakers before public use.
 * Each language lists its translations in the same order as KEYS; a test checks every list is complete. */

export interface Lang { code: string; name: string; english: string; dir: 'ltr' | 'rtl' }

export const LANGS: Lang[] = [
  { code: 'en', name: 'English', english: 'English', dir: 'ltr' },
  { code: 'hi', name: 'हिन्दी', english: 'Hindi', dir: 'ltr' },
  { code: 'ta', name: 'தமிழ்', english: 'Tamil', dir: 'ltr' },
  { code: 'te', name: 'తెలుగు', english: 'Telugu', dir: 'ltr' },
  { code: 'bn', name: 'বাংলা', english: 'Bengali', dir: 'ltr' },
  { code: 'es', name: 'Español', english: 'Spanish', dir: 'ltr' },
  { code: 'fr', name: 'Français', english: 'French', dir: 'ltr' },
  { code: 'de', name: 'Deutsch', english: 'German', dir: 'ltr' },
  { code: 'pt', name: 'Português', english: 'Portuguese', dir: 'ltr' },
  { code: 'ar', name: 'العربية', english: 'Arabic', dir: 'rtl' },
  { code: 'zh', name: '简体中文', english: 'Chinese (Simplified)', dir: 'ltr' },
  { code: 'ja', name: '日本語', english: 'Japanese', dir: 'ltr' },
];

/** The language actually used: the chosen one, or for "auto" the first browser language we support, else English. */
export function resolveLang(choice: string, browser: readonly string[] = typeof navigator !== 'undefined' ? navigator.languages ?? [navigator.language] : []): Lang {
  const pick = (code: string) => LANGS.find((l) => l.code === code.toLowerCase().split('-')[0]);
  if (choice && choice !== 'auto') return pick(choice) ?? LANGS[0];
  for (const b of browser) { const l = b && pick(b); if (l) return l; }
  return LANGS[0];
}

type Table = typeof import('./translations');
let table: Table | null = null;
let asked = false;
const waiting = new Set<() => void>();

/** Lets a component redraw once the wording has arrived. */
export function onWording(redraw: () => void): () => void { waiting.add(redraw); return () => { waiting.delete(redraw); }; }
export const wordingReady = () => table !== null;

/** Translate an interface string. English needs no download; for other languages the text shows in English until the wording arrives. */
export function translate(code: string, text: string): string {
  if (code === 'en') return text;
  if (table) return table.translate(code, text);
  if (!asked) {
    asked = true;
    import('./translations').then((m) => { table = m; waiting.forEach((f) => f()); }).catch(() => { asked = false; }); // offline: try again next time
  }
  return text;
}
