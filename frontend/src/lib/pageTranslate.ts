/** Translates all the detailed English text on a page into the chosen language, on this device, with the browser's
 * built-in translator (Chrome on computers today). The browser downloads its own language model the first time; no
 * text is sent to Finlight or anyone else. Where the browser has no built-in translator, people use the browser's
 * own "Translate page" instead, which the app makes possible by marking untranslated text as English. */

interface TranslatorLike { translate(text: string): Promise<string>; destroy?: () => void }
interface TranslatorStatic {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>;
  create(o: { sourceLanguage: string; targetLanguage: string; monitor?: (m: EventTarget) => void }): Promise<TranslatorLike>;
}
const api = (): TranslatorStatic | undefined => (typeof self !== 'undefined' ? (self as unknown as { Translator?: TranslatorStatic }).Translator : undefined);

export const canTranslateOnDevice = () => api() !== undefined;

export async function onDeviceStatus(code: string): Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'> {
  const T = api();
  if (!T || code === 'en') return 'unavailable';
  try { return await T.availability({ sourceLanguage: 'en', targetLanguage: code }); } catch { return 'unavailable'; }
}

/** Creates the translator; call from a click the first time, because a model download needs a user action. */
export async function prepareTranslator(code: string, onProgress?: (share: number) => void): Promise<TranslatorLike | null> {
  const T = api();
  if (!T) return null;
  try {
    return await T.create({
      sourceLanguage: 'en', targetLanguage: code,
      monitor: (m) => m.addEventListener('downloadprogress', (e) => onProgress?.((e as unknown as { loaded: number }).loaded)),
    });
  } catch { return null; }
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'PRE', 'KBD', 'SVG', 'NOSCRIPT']);
const WORDS = /[A-Za-z]{2,}/;

function skipped(node: Node): boolean {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (SKIP.has(el.tagName.toUpperCase())) return true;
    if (el.getAttribute('translate') === 'no' || el.isContentEditable) return true;
  }
  return false;
}

/** Keeps every English text node under `root` translated, including text that appears later. Returns a stop function
 * that puts the English back. */
export function translatePage(root: HTMLElement, translator: TranslatorLike): () => void {
  const cache = new Map<string, Promise<string>>();
  const original = new WeakMap<Text, string>();
  const ours = new WeakMap<Text, string>();
  const touched = new Set<Text>();
  let stopped = false;

  const handle = (t: Text) => {
    const v = t.nodeValue ?? '';
    if (stopped || ours.get(t) === v || !WORDS.test(v) || skipped(t)) return;
    original.set(t, v);
    const key = v.trim();
    let p = cache.get(key);
    if (!p) { p = translator.translate(key).catch(() => key); cache.set(key, p); }
    void p.then((out) => {
      if (stopped || t.nodeValue !== v) return;
      const lead = v.match(/^\s*/)?.[0] ?? '';
      const tail = v.match(/\s*$/)?.[0] ?? '';
      const next = lead + out + tail;
      ours.set(t, next);
      touched.add(t);
      t.nodeValue = next;
    });
  };
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) { handle(n as Text); return; }
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT);
    for (let t = w.nextNode(); t; t = w.nextNode()) handle(t as Text);
  };
  walk(root);
  const mo = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') handle(m.target as Text);
      else m.addedNodes.forEach(walk);
    }
  });
  mo.observe(root, { subtree: true, childList: true, characterData: true });
  return () => {
    stopped = true;
    mo.disconnect();
    for (const t of touched) { const o = original.get(t); if (o !== undefined && t.nodeValue === ours.get(t)) t.nodeValue = o; }
    translator.destroy?.();
  };
}
