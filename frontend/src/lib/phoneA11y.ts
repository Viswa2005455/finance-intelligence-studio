/** Steps to put the app on a phone's home screen. Plain words, no jargon. */
export const INSTALL_STEPS: { device: string; steps: string[] }[] = [
  { device: 'iPhone or iPad (Safari)', steps: ['Open this page in Safari, not inside another app.', 'Tap the Share button (a square with an arrow).', 'Scroll and tap "Add to Home Screen".', 'Tap Add. It opens like an app from now on.'] },
  { device: 'Android (Chrome)', steps: ['Open this page in Chrome.', 'Tap the three dots at the top right.', 'Tap "Install app" or "Add to Home screen".', 'Confirm. Find it with your other apps.'] },
];
export const INSTALL_NOTE = 'Your entries are saved in this browser on this phone. Installing does not copy them anywhere. Make a backup file now and then.';

/** A short text a person can send or keep when they hit an accessibility problem. */
export function a11yReport(i: { page: string; what: string; tool: string; device: string }, whenISO: string): string {
  return ['Accessibility problem', `Date: ${whenISO}`, `Page: ${i.page || '(not stated)'}`, `What happened: ${i.what || '(not stated)'}`, `Assistive tool: ${i.tool || '(none)'}`, `Device and browser: ${i.device || '(not stated)'}`].join('\n');
}

/** Split text into chunks short enough for speech to read without stalling. */
export function speechChunks(text: string, max = 180): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/).filter(Boolean);
  const out: string[] = []; let cur = '';
  for (const s of sentences) { if ((cur + ' ' + s).trim().length > max && cur) { out.push(cur); cur = s; } else cur = (cur + ' ' + s).trim(); }
  if (cur) out.push(cur);
  return out;
}
