/** Reading and display choices. Saved on this device and applied at once. */
import { useState } from 'react';
import { Card } from './ui';
import { DEFAULT_DISPLAY, DISPLAY_KEY, applyDisplay, clampScale, readDisplay, type Display } from '../lib/display';

export function DisplayPrefs() {
  const [d, setD] = useState<Display>(() => readDisplay(localStorage.getItem(DISPLAY_KEY)));
  const set = (patch: Partial<Display>) => { const n = { ...d, ...patch }; setD(n); localStorage.setItem(DISPLAY_KEY, JSON.stringify(n)); applyDisplay(n); };
  const box = (k: keyof Display, label: string) => <label className="row" style={{ fontSize: 13, gap: 8 }}><input type="checkbox" checked={!!d[k]} onChange={(e) => set({ [k]: e.target.checked } as Partial<Display>)} /> {label}</label>;
  return (
    <Card title="My display" subtitle="Reading help. These apply at once and stay on this device.">
      <div className="stack" style={{ gap: 6 }}>
        {box('dyslexia', 'Dyslexia-friendly font and spacing')}
        {box('bigButtons', 'Larger buttons and fields')}
        {box('sepia', 'Sepia (warm paper) colours')}
        {box('leftHanded', 'Left-handed layout (floating buttons on the left)')}
        {box('haptics', 'Small vibration when you tap a button (phones that support it)')}
        {box('simple', 'Simple mode: hide technical notes where possible')}
        <label className="row" style={{ fontSize: 13, gap: 8 }}>Text size {clampScale(d.textScale)}%
          <input type="range" min={100} max={150} step={10} aria-label="Text size slider" value={clampScale(d.textScale)} onChange={(e) => set({ textScale: +e.target.value })} />
        </label>
        <label className="row" style={{ fontSize: 13, gap: 8 }}>Line spacing
          <select className="input compact" aria-label="Line spacing" value={d.spacing} onChange={(e) => set({ spacing: e.target.value as Display['spacing'] })}><option value="normal">Normal</option><option value="wide">Wide</option><option value="wider">Wider</option></select>
        </label>
        <label className="row" style={{ fontSize: 13, gap: 8 }}>Density
          <select className="input compact" aria-label="Density" value={d.density} onChange={(e) => set({ density: e.target.value as Display['density'] })}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select>
        </label>
        <button className="btn sm" onClick={() => set({ ...DEFAULT_DISPLAY })}>Reset display choices</button>
      </div>
    </Card>
  );
}
