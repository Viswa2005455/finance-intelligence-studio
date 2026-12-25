/** Extra cards for the Today page: evening reminder, wins, a Monday digest, one helpful task, alert settings and browser notifications. */
import { ArrowDown, ArrowUp, Bell, PartyPopper } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { Goal } from '../lib/goals';
import type { Txn } from '../lib/ledger';
import { ALERT_TYPES, eveningNudge, helpfulTask, move, weeklyDigest, wins } from '../lib/todayMore';
import { usePersisted } from '../lib/usePersisted';
import { Callout, Card } from './ui';
import { localToday } from '../lib/localDate';

export interface AlertPrefs { off: string[]; order: string[] }
const toggle = (l: string[], k: string) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]);

export function TodayNudges({ txns, goals, t, fmt, alertCount, counts }: { txns: Txn[]; goals: Goal[]; t: string; fmt: (n: number) => string; alertCount: number; counts: { budgets: number; goals: number; bills: number } }) {
  const [lastBackup] = usePersisted<string | null>('backup.last', null);
  const w = wins(txns, goals, t);
  const d = weeklyDigest(txns, t);
  const evening = eveningNudge(txns, t, new Date().getHours());
  const task = helpfulTask({ txns: txns.length, budgets: counts.budgets, goals: counts.goals, bills: counts.bills, lastBackup, todayISO: t });
  return (
    <>
      {evening && <Callout tone="info" title="Log today's spending?">Nothing is in the Money log for today yet. <Link to="/money-log">Add it now</Link> while you remember.</Callout>}
      {w.length > 0 && <Callout tone="success" title="Nice going"><PartyPopper size={15} aria-hidden="true" /> {w.join(' ')}</Callout>}
      {d && (
        <Card title="Your week" subtitle="Every Monday: last week against the week before.">
          <p style={{ margin: 0, fontSize: 15 }}>You spent <strong>{fmt(d.last)}</strong> last week{d.prev ? `, ${d.last > d.prev ? 'more' : d.last < d.prev ? 'less' : 'the same as'} than the ${fmt(d.prev)} the week before` : ''}.{d.top && ` Most went on ${d.top.name} (${fmt(d.top.total)}).`}</p>
        </Card>)}
      {alertCount === 0 && <Callout tone="info" title="Nothing urgent">One helpful thing to do: <Link to={task.page}>{task.text}</Link></Callout>}
    </>
  );
}

export function AlertSettings({ prefs, setPrefs, urgent }: { prefs: AlertPrefs; setPrefs: (p: AlertPrefs) => void; urgent: number }) {
  const [notify, setNotify] = usePersisted<boolean>('today.notify', false);
  const [lastNote, setLastNote] = usePersisted<string>('today.notified', '');
  const order = [...prefs.order, ...ALERT_TYPES.map((x) => x.key).filter((k) => !prefs.order.includes(k))];
  const canNotify = typeof window !== 'undefined' && 'Notification' in window;
  const today = localToday();
  useEffect(() => {
    if (!notify || !canNotify || Notification.permission !== 'granted' || urgent === 0 || lastNote === today) return;
    try { new Notification('Finlight', { body: `${urgent} thing${urgent === 1 ? ' needs' : 's need'} your attention today.` }); setLastNote(today); } catch { /* some browsers only allow this from a service worker */ }
  }, [notify, urgent, lastNote, today, canNotify, setLastNote]);
  const turnOn = async () => { if (!canNotify) return; const p = await Notification.requestPermission(); setNotify(p === 'granted'); };
  return (
    <details className="card" style={{ padding: 16 }}>
      <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Alert settings</summary>
      <p className="faint" style={{ fontSize: 13 }}>Turn kinds of alerts on or off and choose which come first. Urgent ones always stay at the top.</p>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {order.map((k, i) => { const ty = ALERT_TYPES.find((x) => x.key === k)!; return (
          <li key={k} className="row" style={{ gap: 8, padding: '4px 0', alignItems: 'center' }}>
            <label className="row" style={{ gap: 6, flex: 1 }}><input type="checkbox" checked={!prefs.off.includes(k)} onChange={() => setPrefs({ ...prefs, off: toggle(prefs.off, k) })} /> {ty.label}</label>
            <button className="btn sm ghost" aria-label={`Move ${ty.label} up`} disabled={i === 0} onClick={() => setPrefs({ ...prefs, order: move(order, k, -1) })}><ArrowUp size={14} aria-hidden="true" /></button>
            <button className="btn sm ghost" aria-label={`Move ${ty.label} down`} disabled={i === order.length - 1} onClick={() => setPrefs({ ...prefs, order: move(order, k, 1) })}><ArrowDown size={14} aria-hidden="true" /></button>
          </li>); })}
      </ul>
      {canNotify && (
        <div className="row mt" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {notify && Notification.permission === 'granted'
            ? <><span style={{ fontSize: 14 }}><Bell size={14} aria-hidden="true" /> Browser notifications are on (once a day, while Finlight is open).</span><button className="btn sm" onClick={() => setNotify(false)}>Turn off</button></>
            : <button className="btn sm" onClick={() => void turnOn()}><Bell size={14} aria-hidden="true" /> Turn on browser notifications</button>}
        </div>)}
    </details>
  );
}
