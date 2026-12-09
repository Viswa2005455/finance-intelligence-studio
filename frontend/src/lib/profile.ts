/** The one money profile every tool can read, kept in this browser. */
import { DEFAULT_PROFILE, type Decision, type MoneyProfile } from './money';
import { parseFlows, xirr } from './moreTools';
import { loadRaw, save } from './storage';
import { usePersisted } from './usePersisted';

const KEY = 'fis.profile';
export const loadProfile = (): MoneyProfile => ({ ...DEFAULT_PROFILE, ...loadRaw<Partial<MoneyProfile>>(KEY, {}) });
/** True once the user has saved their own figures (not just the example). */
export const hasOwnProfile = () => loadRaw<Partial<MoneyProfile> | null>(KEY, null) !== null;

export function useProfile(): [MoneyProfile, (p: MoneyProfile) => void] {
  const [p, setP] = usePersisted<MoneyProfile>('profile', DEFAULT_PROFILE);
  return [{ ...DEFAULT_PROFILE, ...p }, setP];
}

/** The XIRR of the flows saved in Investing Tools, as a percentage, or null when there are none. */
export function savedXirrPct(): number | null {
  const text = loadRaw<string | null>('fis.inv.xirr', null);
  if (!text) return null;
  const r = xirr(parseFlows(text).flows);
  return r === null ? null : r * 100;
}

const JKEY = 'fis.journal';
export const loadJournal = (): Decision[] => loadRaw<Decision[]>(JKEY, []);
export const saveJournal = (d: Decision[]) => save(JKEY, d);
