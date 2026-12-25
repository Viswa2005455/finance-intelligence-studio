import { useState } from 'react';
import { Callout } from './ui';

/** True when this browser refuses to save, as some private windows and blocked-storage settings do. */
export function canSave(): boolean {
  try { localStorage.setItem('fis.probe', '1'); localStorage.removeItem('fis.probe'); return true; } catch { return false; }
}
export function StorageWarning() {
  const [ok] = useState(canSave);
  return ok ? null : <Callout tone="warn" title="Nothing can be saved">This browser is blocking storage, perhaps in a private window. What you type will be lost when you close the page.</Callout>;
}
