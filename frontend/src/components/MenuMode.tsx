/** Pick the kind of person you are and the menu shortens to match. Undo with "Everything". */
import { Card } from './ui';
import { NAV } from '../nav';
import { MODES, hiddenFor } from '../lib/modes';
import { NEVER_HIDE } from '../lib/navMore';
import { usePersisted } from '../lib/usePersisted';

export function MenuMode({ setHidden }: { setHidden: (h: string[]) => void }) {
  const [mode, setMode] = usePersisted<string>('nav.mode', 'everyone');
  const pick = (k: string) => { setMode(k); setHidden(hiddenFor(k, NAV.map((n) => n.to)).filter((p) => !NEVER_HIDE.includes(p))); };
  return (
    <Card title="Shorten the menu for me" subtitle="Choose what describes you. Hidden pages stay in this list and in search, and you can change it any time.">
      <div role="radiogroup" aria-label="Menu mode" className="stack" style={{ gap: 6 }}>
        {MODES.map((m) => <label key={m.key} className="row" style={{ gap: 8, alignItems: 'flex-start' }}><input type="radio" name="menu-mode" checked={mode === m.key} onChange={() => pick(m.key)} /> <span><strong>{m.title}</strong> <span className="faint">{m.about}</span></span></label>)}
      </div>
    </Card>
  );
}
