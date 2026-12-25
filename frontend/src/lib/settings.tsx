import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { setNumberLanguage, setNumberStyle, type Currency, type NumberStyle, type UnitScale } from './format';
import { load, save } from './storage';
import { onWording, resolveLang, translate, wordingReady } from './i18n';

export type ThemePref = 'system' | 'dark' | 'light' | 'time';
/** Dark from 7 pm to 7 am, light otherwise. */
export const darkByClock = (d: Date) => d.getHours() >= 19 || d.getHours() < 7;
export interface Settings {
  theme: ThemePref;
  currency: Currency;
  units: UnitScale;
  reduceMotion: boolean;
  /** The 3D background: moving, a still picture, or a plain canvas. */
  backdrop: 'scene' | 'off';
  /** Settings layout version: lets a new default background reach people who never chose one. */
  bgv: number;
  learningMode: boolean;
  periodFrom: string;
  periodTo: string;
  numberStyle: NumberStyle;
  /** Page text size: the whole interface is scaled. */
  textSize: 'normal' | 'large' | 'larger';
  /** Your firm or business name, printed at the top of every page you print and on shared insight cards. */
  firmName: string;
  /** Interface language: a code such as 'hi', or 'auto' to follow the phone or computer. */
  language: string;
  /** Stronger text and borders, and no moving background. */
  contrast: 'normal' | 'high';
  /** How much explanation to show: simple hides formulas and lessons, expert opens every "how is this worked out". */
  depth: 'simple' | 'normal' | 'expert';
  /** Lite mode: plain background and no animation, for older phones and slow or metered data. Auto turns it on by itself. */
  lite: 'auto' | 'on' | 'off';
  /** With a language other than English: also translate all the detailed text, on this device where the browser can. */
  translateAll: boolean;
}

/** True on a phone or computer that asks to save data, or has little memory or few processor cores. */
export function weakDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const n = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return Boolean(n.connection?.saveData) || (n.deviceMemory !== undefined && n.deviceMemory <= 2) || (n.hardwareConcurrency !== undefined && n.hardwareConcurrency > 0 && n.hardwareConcurrency <= 2);
}

const DEFAULTS: Settings = {
  theme: 'system', currency: 'INR', units: 'lakhs', reduceMotion: false, backdrop: 'scene', bgv: 4, learningMode: true,
  periodFrom: '2025-11', periodTo: '2026-10', numberStyle: 'auto', textSize: 'normal', contrast: 'normal', firmName: '', language: 'auto',
  depth: 'normal', lite: 'auto', translateAll: true,
};

interface Ctx { settings: Settings; update: (p: Partial<Settings>) => void; resolvedTheme: 'dark' | 'light'; liteActive: boolean }
const SettingsContext = createContext<Ctx | null>(null);

function systemDark() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => {
    const stored = load<Settings>('fis.settings', DEFAULTS);
    // Version 4 brings the 3D scene back, with the navy dark theme as the starting look. Everyone moves to it once; after that their choices are kept.
    const s: Settings = { ...DEFAULTS, ...stored, ...((stored.bgv ?? 1) < 4 ? { backdrop: 'scene' as const, theme: 'dark' as const, bgv: 4 } : {}) };
    setNumberStyle(s.numberStyle);
    setNumberLanguage(resolveLang(s.language).code);
    return s;
  });
  const [sysDark, setSysDark] = useState(systemDark);
  const [nightNow, setNightNow] = useState(() => darkByClock(new Date()));
  useEffect(() => { const t = setInterval(() => setNightNow(darkByClock(new Date())), 60_000); return () => clearInterval(t); }, []);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const on = () => setSysDark(mq.matches);
    mq?.addEventListener('change', on);
    return () => mq?.removeEventListener('change', on);
  }, []);

  const [weak] = useState(weakDevice);
  const liteActive = settings.lite === 'on' || (settings.lite === 'auto' && weak);
  const resolvedTheme = settings.theme === 'system' ? (sysDark ? 'dark' : 'light') : settings.theme === 'time' ? (nightNow ? 'dark' : 'light') : settings.theme;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.dataset.motion = settings.reduceMotion || liteActive ? 'reduce' : 'auto';
    document.documentElement.dataset.backdrop = liteActive ? 'off' : settings.backdrop;
    document.documentElement.dataset.lite = liteActive ? 'on' : 'off';
    document.documentElement.dataset.textsize = settings.textSize;
    document.documentElement.dataset.contrast = settings.contrast;
    const lang = resolveLang(settings.language);
    // Text not yet translated is English, so the page says so; that lets the browser's own "Translate page" offer
    // itself. Once the on-device translator has translated the page, it sets the chosen language instead.
    document.documentElement.lang = lang.code === 'en' || document.documentElement.dataset.translated === lang.code ? lang.code : 'en';
    document.documentElement.dir = lang.dir;
  }, [resolvedTheme, settings.reduceMotion, settings.backdrop, settings.textSize, settings.contrast, settings.language, liteActive]);

  const update = useCallback((p: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...p };
      setNumberStyle(next.numberStyle);
      setNumberLanguage(resolveLang(next.language).code);
      save('fis.settings', next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({ settings, update, resolvedTheme, liteActive }), [settings, update, resolvedTheme, liteActive]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** Settings when inside the provider, or null on the few public pages without it. */
export function useMaybeSettings(): Settings | null {
  return useContext(SettingsContext)?.settings ?? null;
}

export function useSettings() {
  const c = useContext(SettingsContext);
  if (!c) throw new Error('useSettings outside provider');
  return c;
}

/** Translate interface text into the chosen language (text without a translation stays as written). */
export function useT() {
  // Works outside the settings provider too (some public pages), falling back to the phone or computer language.
  const c = useContext(SettingsContext);
  const code = resolveLang(c?.settings.language ?? 'auto').code;
  useSyncExternalStore(onWording, wordingReady, wordingReady); // redraw when the chosen language has been downloaded
  return (text: string) => translate(code, text);
}
