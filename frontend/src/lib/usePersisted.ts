import { useCallback, useEffect, useState } from 'react';
import { loadRaw, save } from './storage';

/** Every screen using the same key, so a change on one shows on the others straight away. */
const peers = new Map<string, Set<(v: unknown) => void>>();

/** State remembered in this browser under `fis.<key>`, so a tool comes back as you left it. Stays in step across cards and tabs. */
export function usePersisted<T>(key: string, initial: T): [T, (v: T) => void] {
  const k = `fis.${key}`;
  const [v, setV] = useState<T>(() => loadRaw<T>(k, initial));
  useEffect(() => { save(k, v); }, [k, v]);
  useEffect(() => {
    const set = peers.get(k) ?? new Set();
    peers.set(k, set);
    const me = setV as (x: unknown) => void;
    set.add(me);
    const fromOtherTab = (e: StorageEvent) => { if (e.key === k && e.newValue !== null) { try { setV(JSON.parse(e.newValue) as T); } catch { /* leave as it is */ } } };
    window.addEventListener('storage', fromOtherTab);
    return () => { set.delete(me); window.removeEventListener('storage', fromOtherTab); };
  }, [k]);
  const update = useCallback((next: T) => {
    save(k, next);
    setV(next);
    peers.get(k)?.forEach((fn) => fn !== (setV as unknown) && fn(next));
  }, [k]);
  return [v, update];
}
