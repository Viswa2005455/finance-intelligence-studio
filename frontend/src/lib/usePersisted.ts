import { useEffect, useState } from 'react';
import { loadRaw, save } from './storage';

/** State remembered in this browser under `fis.<key>`, so a tool comes back as you left it. */
export function usePersisted<T>(key: string, initial: T): [T, (v: T) => void] {
  const k = `fis.${key}`;
  const [v, setV] = useState<T>(() => loadRaw<T>(k, initial));
  useEffect(() => { save(k, v); }, [k, v]);
  return [v, setV];
}
