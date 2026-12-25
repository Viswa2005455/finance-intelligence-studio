/** Money habits without pressure: a streak you can pause, a monthly review, your own rules, a 30-day wishlist, the cost of things in hours of work and yearly goals. */
import { ReflectionLog } from '../components/ReflectionLog';
import { Pause, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { fmtMoney } from '../lib/format';
import { REVIEW_QUESTIONS, WAIT_DAYS, hoursOfWork, loggingStreak, reviewDone, savedByWaiting, upsertReview, waitLeft, wishlistTotal, yearProgress, type Review, type WishItem, type YearGoal } from '../lib/habits';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();
const id = () => Math.random().toString(36).slice(2, 9);
type N = number | null;

export function Habits() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 0);
  const t = today(), ym = t.slice(0, 7), year = t.slice(0, 4);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [pauses, setPauses] = usePersisted<{ from: string; to: string }[]>('habits.pauses', []);
  const [reviews, setReviews] = usePersisted<Review[]>('habits.reviews', []);
  const [rules, setRules] = usePersisted<string[]>('habits.rules', []);
  const [wish, setWish] = usePersisted<WishItem[]>('habits.wish', []);
  const [pay, setPay] = usePersisted<{ takeHome: N; hours: N }>('habits.pay', { takeHome: null, hours: 160 });
  const [goals, setGoals] = usePersisted<YearGoal[]>('habits.goals', []);
  const [rule, setRule] = useState('');
  const [w, setW] = useState<{ name: string; price: N }>({ name: '', price: null });
  const [g, setG] = useState('');
  const [price, setPrice] = useState<N>(null);

  const paused = pauses.some((p) => t >= p.from && t <= p.to);
  const streak = loggingStreak(txns, t, pauses);
  const rev = reviews.find((r) => r.month === ym) ?? { month: ym, answers: REVIEW_QUESTIONS.map(() => ''), note: '' };
  const setRev = (r: Review) => setReviews(upsertReview(reviews, r));
  const hw = price && pay.takeHome ? hoursOfWork(price, pay.takeHome, pay.hours ?? 160) : null;
  const yp = yearProgress(goals, year);
  const live = wish.filter((x) => !x.bought && !x.dropped);

  return (
    <div className="page">
      <PageHeader title="Money habits" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Small, kind habits. Everything here is optional, and nothing nags: there is no score and no penalty for missing a day." />
      <div className="grid cols-3">
        <Kpi label="Days in a row you logged" value={String(streak)} hint={paused ? 'Paused: your streak is safe' : 'Pausing never breaks it'} />
        <Kpi label="Wishlist waiting" value={fmt(wishlistTotal(wish))} />
        <Kpi label="Saved by waiting" value={fmt(savedByWaiting(wish))} />
      </div>
      <Card title="Streak" subtitle="Holiday, illness or just a busy week: pause and come back without losing it.">
        {paused
          ? <button className="btn" onClick={() => setPauses(pauses.map((p) => (t >= p.from && t <= p.to ? { ...p, to: new Date(Date.parse(t) - 86400000).toISOString().slice(0, 10) } : p)))}><Play size={14} aria-hidden="true" /> Resume logging</button>
          : <button className="btn" onClick={() => setPauses([...pauses, { from: t, to: new Date(Date.parse(t) + 7 * 86400000).toISOString().slice(0, 10) }])}><Pause size={14} aria-hidden="true" /> Pause for a week</button>}
      </Card>

      <Card title={`Monthly review: ${ym}`} subtitle="Five short questions. Answer three or more and the month counts as reviewed." actions={reviewDone(rev) ? <Badge tone="pos">Done</Badge> : undefined}>
        {REVIEW_QUESTIONS.map((q, i) => (
          <Field key={q} label={q}><textarea className="input" rows={2} aria-label={`Review question ${i + 1}`} value={rev.answers[i] ?? ''} onChange={(e) => setRev({ ...rev, answers: REVIEW_QUESTIONS.map((_, k) => (k === i ? e.target.value : rev.answers[k] ?? '')) })} /></Field>))}
        <Field label="Anything else from this month?"><textarea className="input" rows={3} aria-label="Reflection note" value={rev.note} onChange={(e) => setRev({ ...rev, note: e.target.value })} /></Field>
        {reviews.filter((r) => r.month !== ym && (reviewDone(r) || r.note)).length > 0 && <details className="mt"><summary>Earlier months</summary>{reviews.filter((r) => r.month !== ym && (reviewDone(r) || r.note)).map((r) => <div key={r.month} style={{ margin: '8px 0', fontSize: 14 }}><strong>{r.month}</strong>{r.note && <p style={{ margin: '2px 0' }}>{r.note}</p>}</div>)}</details>}
      </Card>

      <Card title="My own rules" subtitle="For example: no shopping after 10pm, or wait a day before any big buy.">
        <div className="row" style={{ gap: 8 }}>
          <input className="input" aria-label="New money rule" placeholder="Write a rule" value={rule} onChange={(e) => setRule(e.target.value)} style={{ flex: 1 }} onKeyDown={(e) => { if (e.key === 'Enter' && rule.trim()) { setRules([...rules, rule.trim()]); setRule(''); } }} />
          <button className="btn" onClick={() => { if (rule.trim()) { setRules([...rules, rule.trim()]); setRule(''); } }}>Add rule</button>
        </div>
        <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>{rules.map((r, i) => <li key={`${r}-${i}`} className="row" style={{ gap: 8, padding: '4px 0' }}><span style={{ flex: 1 }}>{r}</span><button className="btn sm ghost" aria-label={`Remove rule: ${r}`} onClick={() => setRules(rules.filter((_, k) => k !== i))}><Trash2 size={14} aria-hidden="true" /></button></li>)}</ul>
      </Card>

      <Card title="Wishlist with a waiting time" subtitle={`Put things you want here. Wait ${WAIT_DAYS} days. Many wants fade.`}>
        <div className="grid cols-3">
          <Field label="What do you want?"><input className="input" aria-label="Wish name" value={w.name} onChange={(e) => setW({ ...w, name: e.target.value })} /></Field>
          <NumberField label="Price" value={w.price} min={0} onChange={(v) => setW({ ...w, price: v })} />
        </div>
        <button className="btn primary mt" onClick={() => { if (!w.name.trim() || !w.price) return; setWish([...wish, { id: id(), name: w.name.trim(), price: w.price, added: t }]); setW({ name: '', price: null }); }}>Add to wishlist</button>
        {live.length > 0 && <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>{live.map((x) => { const left = waitLeft(x, t); return (
          <li key={x.id} className="row" style={{ gap: 8, padding: '6px 0', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ flex: 1 }}><strong>{x.name}</strong> {fmt(x.price)} — {left > 0 ? `${left} day${left === 1 ? '' : 's'} left to wait` : 'You have waited long enough'}</span>
            <button className="btn sm" disabled={left > 0} aria-label={`I bought ${x.name}`} onClick={() => setWish(wish.map((y) => (y.id === x.id ? { ...y, bought: true } : y)))}>I bought it</button>
            <button className="btn sm" aria-label={`I no longer want ${x.name}`} onClick={() => setWish(wish.map((y) => (y.id === x.id ? { ...y, dropped: true } : y)))}>I do not want it now</button>
          </li>); })}</ul>}
      </Card>

      <Card title="What it costs in hours of work" subtitle="Type your take-home pay and hours once. Then try any price.">
        <div className="grid cols-3">
          <NumberField label="Take-home pay a month" value={pay.takeHome} min={0} onChange={(v) => setPay({ ...pay, takeHome: v })} />
          <NumberField label="Hours worked a month" value={pay.hours} min={1} onChange={(v) => setPay({ ...pay, hours: v })} />
          <NumberField label="Price to check" value={price} min={0} onChange={setPrice} />
        </div>
        {hw && <Callout tone="info">That is about <strong>{hw.hours} hours</strong> of work ({hw.days} working days), at {fmt(hw.rate)} an hour.</Callout>}
      </Card>

      <ReflectionLog />
      <Card title={`Goals for ${year}`} subtitle={yp.total ? `${yp.done} of ${yp.total} done` : 'Write a few things you want this year.'}>
        <div className="row" style={{ gap: 8 }}>
          <input className="input" aria-label="New yearly goal" value={g} onChange={(e) => setG(e.target.value)} style={{ flex: 1 }} placeholder="e.g. Build an emergency fund of 3 months" />
          <button className="btn" onClick={() => { if (g.trim()) { setGoals([...goals, { id: id(), year, text: g.trim(), done: false }]); setG(''); } }}>Add goal</button>
        </div>
        <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 0' }}>{goals.filter((x) => x.year === year).map((x) => (
          <li key={x.id} className="row" style={{ gap: 8, padding: '4px 0' }}><label className="row" style={{ gap: 6, flex: 1 }}><input type="checkbox" checked={x.done} onChange={() => setGoals(goals.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)))} /> {x.text}</label>
            <button className="btn sm ghost" aria-label={`Remove goal: ${x.text}`} onClick={() => setGoals(goals.filter((y) => y.id !== x.id))}><Trash2 size={14} aria-hidden="true" /></button></li>))}</ul>
      </Card>
    </div>
  );
}
