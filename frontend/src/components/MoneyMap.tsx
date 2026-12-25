import { useState } from 'react';
import { Callout, Card, Field } from './ui';
import { downloadFile } from '../lib/format';
import { missing, problem, toText, type MapEntry } from '../lib/moneyMap';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const uid = () => Math.random().toString(36).slice(2, 9);

/** Where things are, for family. A text page you can print or share. */
export function MoneyMap() {
  const [list, setList] = usePersisted<MapEntry[]>('family.map', []);
  const [f, setF] = useState({ what: '', where: '', who: '' });
  const [err, setErr] = useState<string | null>(null);
  const add = () => { const p = problem(f); if (p) { setErr(p); return; } setErr(null); setList([...list, { id: uid(), ...f }]); setF({ what: '', where: '', who: '' }); };
  const text = toText(list, localToday());
  return (
    <Card title="Where things are" subtitle="So family can find what matters. Write where to look, never account numbers or passwords.">
      {missing(list).length > 0 && <p className="faint">Not listed yet: {missing(list).map((s) => <button key={s} className="btn sm ghost" onClick={() => setF({ ...f, what: s })}>{s}</button>)}</p>}
      <div className="grid cols-3">
        <Field label="What is it"><input className="input" aria-label="What it is" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} /></Field>
        <Field label="Where to find it"><input className="input" aria-label="Where to find it" value={f.where} onChange={(e) => setF({ ...f, where: e.target.value })} /></Field>
        <Field label="Who knows (optional)"><input className="input" aria-label="Who knows" value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} /></Field>
      </div>
      {err && <Callout tone="warn">{err}</Callout>}
      <div className="row" style={{ gap: 8 }}>
        <button className="btn" onClick={add}>Add</button>
        <button className="btn" disabled={!list.length} onClick={() => downloadFile('where-things-are.txt', text, 'text/plain;charset=utf-8')}>Download as text</button>
      </div>
      <ul>{list.map((e) => <li key={e.id}>{e.what}: {e.where}{e.who ? ` (${e.who} knows)` : ''} <button className="btn sm ghost" aria-label={`Remove ${e.what}`} onClick={() => setList(list.filter((x) => x.id !== e.id))}>Remove</button></li>)}</ul>
    </Card>
  );
}
