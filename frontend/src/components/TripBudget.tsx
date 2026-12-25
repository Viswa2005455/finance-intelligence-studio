import { useState } from 'react';
import { Callout, Card, Field, NumberField } from './ui';
import { fmtMoney } from '../lib/format';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { cleanTag, tripStatus, type Trip } from '../lib/trip';
import { usePersisted } from '../lib/usePersisted';

const uid = () => Math.random().toString(36).slice(2, 9);

/** A trip budget: tag spending #yourtag in the Money log and see what is left per day. */
export function TripBudget({ todayISO }: { todayISO: string }) {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [trips, setTrips] = usePersisted<Trip[]>('trips.list', []);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [f, setF] = useState({ name: '', tag: '', start: '', end: '', budget: null as number | null });
  const ok = f.name.trim() && cleanTag(f.tag || f.name) && f.start && f.end && f.end >= f.start && (f.budget ?? 0) > 0;
  const add = () => { if (!ok) return; setTrips([...trips, { id: uid(), name: f.name.trim(), tag: cleanTag(f.tag || f.name), start: f.start, end: f.end, budget: f.budget! }]); setF({ name: '', tag: '', start: '', end: '', budget: null }); };
  return (
    <Card title="Trip budget" subtitle="Add #tag to a Money log note, like #goa, and this trip adds it up for you.">
      {trips.map((t) => {
        const s = tripStatus(t, txns, todayISO);
        return (
          <div key={t.id} style={{ padding: '8px 0', borderTop: '1px solid var(--border, #e5e7eb)' }}>
            <strong>{t.name}</strong> <span className="faint">{t.start} to {t.end}, tag #{t.tag}</span>
            <p style={{ margin: '4px 0' }}>Spent {fmt(s.spent)} of {fmt(t.budget)}. {s.over ? `Over by ${fmt(-s.left)}.` : `${fmt(s.left)} left.`}</p>
            {s.state === 'on' && s.dailyLimit !== null && <p style={{ margin: '4px 0' }}>Day {s.dayNumber} of {s.dayCount}. Today's limit is {fmt(s.dailyLimit)}; you have spent {fmt(s.spentToday)} today.</p>}
            {s.state === 'upcoming' && s.dailyLimit !== null && <p style={{ margin: '4px 0' }}>Starts in {Math.max(0, Math.round((Date.parse(t.start) - Date.parse(todayISO)) / 86400000))} days. About {fmt(s.dailyLimit)} a day.</p>}
            {s.projected !== null && s.state === 'on' && <p className="faint" style={{ margin: '4px 0' }}>At this pace the trip costs about {fmt(s.projected)}.</p>}
            {s.over && <Callout tone="warn">This trip is over budget.</Callout>}
            <button className="btn sm ghost" aria-label={`Remove trip ${t.name}`} onClick={() => setTrips(trips.filter((x) => x.id !== t.id))}>Remove</button>
          </div>);
      })}
      <div className="grid cols-3">
        <Field label="Trip name"><input className="input" aria-label="Trip name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Tag (optional)"><input className="input" aria-label="Trip tag" placeholder="goa" value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value })} /></Field>
        <NumberField label="Trip budget" value={f.budget} min={0} onChange={(v) => setF({ ...f, budget: v })} />
        <Field label="First day"><input className="input" type="date" aria-label="Trip first day" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Field>
        <Field label="Last day"><input className="input" type="date" aria-label="Trip last day" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></Field>
      </div>
      <button className="btn" disabled={!ok} onClick={add}>Add trip</button>
    </Card>
  );
}
