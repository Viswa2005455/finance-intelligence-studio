/** A private journal of money moods, purchases you regret and money that made you happy. Stays on this device. */
import { useState } from 'react';
import { VoiceNote } from './PhoneA11y';
import { Card } from './ui';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

type Kind = 'mood' | 'regret' | 'glad';
interface Note { id: string; date: string; kind: Kind; text: string }
const LABEL: Record<Kind, string> = { mood: 'How I feel about money', regret: 'A purchase I regret', glad: 'Money that made me happy' };

export function ReflectionLog() {
  const [notes, setNotes] = usePersisted<Note[]>('habits.reflect', []);
  const [kind, setKind] = useState<Kind>('mood');
  const [text, setText] = useState('');
  const add = () => { if (!text.trim()) return; setNotes([{ id: Math.random().toString(36).slice(2, 9), date: localToday(), kind, text: text.trim() }, ...notes]); setText(''); };
  return (
    <Card title="Private reflections" subtitle="No scores and no sharing. Writing it down helps you notice patterns.">
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <select className="input compact" aria-label="Reflection type" value={kind} onChange={(e) => setKind(e.target.value as Kind)}>{(Object.keys(LABEL) as Kind[]).map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}</select>
        <input className="input" style={{ flex: 1, minWidth: 200 }} aria-label="Reflection text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a line" onKeyDown={(e) => { if (e.key === 'Enter') add(); }} />
        <VoiceNote onText={(t) => setText((x) => (x ? `${x} ${t}` : t))} />
        <button className="btn sm" onClick={add}>Save note</button>
      </div>
      <ul style={{ paddingLeft: 18 }}>{notes.slice(0, 20).map((n) => <li key={n.id}><span className="faint">{n.date} · {LABEL[n.kind]}:</span> {n.text} <button className="btn sm ghost" aria-label={`Delete note ${n.text}`} onClick={() => setNotes(notes.filter((x) => x.id !== n.id))}>Delete</button></li>)}</ul>
    </Card>
  );
}
