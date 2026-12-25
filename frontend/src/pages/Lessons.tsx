/** Money lessons: lessons from your own figures, a 30-day challenge, myths and facts, scam tips, basics guides and a search that works offline. */
import { Link } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useState } from 'react';
import { ReadAloud } from '../components/PhoneA11y';
import { Badge, Callout, Card, PageHeader, Tabs } from '../components/ui';
import { CHALLENGE, CHECKED, GUIDES, MYTHS, NOT_ADVICE, SCAMS, personalLessons, searchHelp } from '../lib/lessons';
import type { Txn } from '../lib/ledger';
import { usePersisted } from '../lib/usePersisted';
import { localMonth } from '../lib/localDate';

type Tab = 'you' | 'challenge' | 'myths' | 'scams' | 'guides';
const TABS: { value: Tab; label: string }[] = [{ value: 'you', label: 'From your figures' }, { value: 'challenge', label: '30-day challenge' }, { value: 'myths', label: 'Myths and facts' }, { value: 'scams', label: 'Scam tips' }, { value: 'guides', label: 'Basics guides' }];

export function Lessons() {
  const [tab, setTab] = usePersisted<Tab>('lessons.tab', 'you');
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [done, setDone] = usePersisted<number[]>('lessons.challenge', []);
  const [read, setRead] = usePersisted<string[]>('lessons.read', []);
  const [q, setQ] = useState('');
  const ym = localMonth();
  const hits = searchHelp(q);
  const toggleDay = (i: number) => setDone(done.includes(i) ? done.filter((x) => x !== i) : [...done, i]);
  const mark = (k: string) => setRead(read.includes(k) ? read.filter((x) => x !== k) : [...read, k]);
  return (
    <div className="page">
      <PageHeader title="Money lessons" badge={<Badge tone="accent">{read.length} of {GUIDES.length} guides read</Badge>}
        subtitle="Short, plain lessons. Some use your own figures. Everything here is kept on this device, so it works without internet." />
      <Callout tone="info">{NOT_ADVICE} Last checked {CHECKED.replace('-', '/')}.</Callout>
      <Card title="Ask a question" subtitle="Searches the lessons on this page, with nothing sent anywhere.">
        <input className="input" type="search" aria-label="Search lessons" placeholder="Try: UPI PIN, emergency fund, credit card" value={q} onChange={(e) => setQ(e.target.value)} />
        {q.trim().length >= 3 && (hits.length === 0 ? <p className="faint mt" style={{ marginBottom: 0 }}>No lesson matches “{q.trim()}”.</p> : <ul className="mt" style={{ margin: '12px 0 0', paddingLeft: 18 }}>{hits.map((h, i) => <li key={i}><Badge tone="accent">{h.kind}</Badge> <strong>{h.title}</strong>: {h.text}</li>)}</ul>)}
      </Card>
      <Tabs label="Lessons" value={tab} onChange={setTab} options={TABS} />
      {tab === 'you' && (() => { const l = personalLessons(txns, ym); return (
        <Card title={`Your ${ym}`}>{l.length === 0 ? <p className="faint" style={{ margin: 0 }}>Log some entries in the <Link to="/money-log">Money log</Link> and lessons about your own spending appear here.</p> : l.map((x) => (
          <div key={x.title} style={{ marginBottom: 12 }}><h3 style={{ margin: '0 0 2px', fontSize: 16 }}>{x.title}</h3><p style={{ margin: 0 }}>{x.text}{x.guide && <> <button className="btn sm ghost" onClick={() => setTab('guides')}>Read the guide</button></>}</p></div>))}</Card>); })()}
      {tab === 'challenge' && (
        <Card title="30 days, one small task a day" subtitle={`${done.length} of 30 done. Skip days freely: there is no streak to break.`} actions={<button className="btn sm" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print worksheet</button>}>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>{CHALLENGE.map((t, i) => (
            <li key={t} style={{ padding: '4px 0' }}><label className="row" style={{ gap: 8 }}><input type="checkbox" checked={done.includes(i)} onChange={() => toggleDay(i)} aria-label={`Day ${i + 1}: ${t}`} /> <span><strong>Day {i + 1}.</strong> {t}</span></label></li>))}</ol>
        </Card>)}
      {tab === 'myths' && <Card title="Myths and facts">{MYTHS.map((m) => <div key={m.myth} style={{ marginBottom: 12 }}><p style={{ margin: 0 }}><strong>Myth:</strong> {m.myth}</p><p style={{ margin: 0 }}><strong>Fact:</strong> {m.fact}</p></div>)}</Card>}
      {tab === 'scams' && <Card title="Scam awareness"><Callout tone="warn">If someone is rushing you, stop. Real banks and offices let you hang up and call back.</Callout>{SCAMS.map((s) => <div key={s.title} style={{ marginTop: 12 }}><h3 style={{ margin: '0 0 2px', fontSize: 16 }}>{s.title}</h3><p style={{ margin: 0 }}>{s.tip}</p></div>)}</Card>}
      {tab === 'guides' && GUIDES.map((g) => (
        <Card key={g.key} title={g.title} actions={<><ReadAloud text={`${g.title}. ${g.points.join(' ')}`} label={`Read ${g.title} aloud`} /> <button className="btn sm" aria-pressed={read.includes(g.key)} onClick={() => mark(g.key)}>{read.includes(g.key) ? 'Read ✓' : 'Mark as read'}</button></>}>
          <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{g.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </Card>))}
    </div>
  );
}
