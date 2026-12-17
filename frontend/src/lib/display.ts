/** Extra reading and display choices kept on this device: dyslexia-friendly font, spacing, large buttons, density, sepia, left-handed. */
export interface Display { dyslexia: boolean; spacing: 'normal' | 'wide' | 'wider'; bigButtons: boolean; density: 'comfortable' | 'compact'; sepia: boolean; leftHanded: boolean; simple: boolean; textScale: number; haptics: boolean }
export const DEFAULT_DISPLAY: Display = { dyslexia: false, spacing: 'normal', bigButtons: false, density: 'comfortable', sepia: false, leftHanded: false, simple: false, textScale: 100, haptics: false };
export const DISPLAY_KEY = 'fis.display';

export function readDisplay(raw: string | null): Display {
  try { const o = raw ? JSON.parse(raw) : {}; return { ...DEFAULT_DISPLAY, ...(o && typeof o === 'object' ? o : {}) }; } catch { return { ...DEFAULT_DISPLAY }; }
}
/** The data attributes to set on the page root for these choices. Pure, so it can be tested. */
export function attrsFor(d: Display): Record<string, string> {
  return { 'data-dyslexia': d.dyslexia ? 'on' : 'off', 'data-spacing': d.spacing, 'data-bigbuttons': d.bigButtons ? 'on' : 'off', 'data-density': d.density, 'data-sepia': d.sepia ? 'on' : 'off', 'data-lefthand': d.leftHanded ? 'on' : 'off', 'data-simple': d.simple ? 'on' : 'off', 'data-haptics': d.haptics ? 'on' : 'off' };
}
export const clampScale = (n: number) => Math.min(150, Math.max(100, Math.round((Number.isFinite(n) ? n : 100) / 10) * 10));
export function applyDisplay(d: Display, root: HTMLElement = document.documentElement) { const z = clampScale(d.textScale); root.style.setProperty('zoom', z === 100 ? '' : `${z}%`); for (const [k, v] of Object.entries(attrsFor(d))) root.setAttribute(k, v); }
export function loadAndApply() { try { applyDisplay(readDisplay(localStorage.getItem(DISPLAY_KEY))); } catch { /* storage blocked: defaults stay */ } }
