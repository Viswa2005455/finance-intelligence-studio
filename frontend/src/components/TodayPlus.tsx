import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Callout, Card, Field, NumberField } from './ui';
import { fmtMoney } from '../lib/format';
import type { Bill } from '../lib/bills';
import { GUIDES } from '../lib/lessons';
import { useSettings } from '../lib/settings';
import { calendarPrompts, dailyTip, festivalHeadsUp, next7Days, type Festival } from '../lib/todayPlus';
import { usePersisted } from '../lib/usePersisted';

const uid = () => Math.random().toString(36).slice(2, 9);
const TIPS = GUIDES.flatMap((g) => g.points);

/** Gentle prompts for today, bills in the next 7 days, a daily tip, and festivals you add yourself. */
export function TodayPlus({ t }: { t: string }) {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [bills] = usePersisted<Bill[]>('bills.list', []);
  const [salaryDay, setSalaryDay] = usePersisted<number | null>('today.salaryDay', null);
  const [fest, setFest] = usePersisted<Festival[]>('today.festivals', []);
  const [off, setOff] = usePersisted<string[]>('today.promptsOff', []);
  const [f, setF] = useState({ name: '', date: '', budget: null as number | null });
  const prompts = calendarPrompts(t, salaryDay).filter((p) => !off.includes(`${p.key}:${t}`));
  const week = next7Days(bills, t);
  const heads = festivalHeadsUp(fest, t);
  const tip = dailyTip(TIPS, t);
  return (
    <>
      {prompts.map((p) => (
        <Callout key={p.key} tone="info">
          <Link to={p.to}>{p.text}</Link>{' '}
          <button className="btn sm ghost" aria-label={`Hide this reminder for today: ${p.text}`} onClick={() => setOff([...off.filter((x) => x.endsWith(`:${t}`)), `${p.key}:${t}`])}>Not today</button>
        </Callout>))}
      {heads.map((h) => <Callout key={h.id} tone="info">{h.name} is in {h.days} day{h.days === 1 ? '' : 's'}{h.budget ? `. You set aside ${fmt(h.budget)} for it` : ''}. Plan costs early.</Callout>)}
      <Card title="Next 7 days" subtitle="Bills falling due this week.">
        {week.list.length === 0 ? <p className="faint" style={{ margin: 0 }}>Nothing due in the next 7 days.</p> : <><ul>{week.list.map((b) => <li key={b.id}>{b.due}: {b.name} ({fmt(b.amount)})</li>)}</ul><p>Total {fmt(week.total)}</p></>}
      </Card>
      {tip && <Card title="Tip for today"><p style={{ margin: 0 }}>{tip}</p><p className="faint" style={{ margin: '6px 0 0' }}>From the Money lessons. No ads, news or weather, ever.</p></Card>}
      <Card title="My dates" subtitle="Salary day and festivals you plan for. Add your own dates, they change every year.">
        <NumberField label="Salary day of the month (1 to 31)" value={salaryDay} min={1} max={31} onChange={setSalaryDay} />
        <div className="grid cols-2">
          <Field label="Festival or event"><input className="input" aria-label="Festival name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Date"><input className="input" type="date" aria-label="Festival date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <NumberField label="Money set aside (optional)" value={f.budget} min={0} onChange={(v) => setF({ ...f, budget: v })} />
        </div>
        <button className="btn" onClick={() => { if (f.name.trim() && f.date) { setFest([...fest, { id: uid(), name: f.name.trim(), date: f.date, budget: f.budget }]); setF({ name: '', date: '', budget: null }); } }}>Add date</button>
        <ul>{fest.map((x) => <li key={x.id}>{x.date}: {x.name} <button className="btn sm ghost" aria-label={`Remove ${x.name}`} onClick={() => setFest(fest.filter((y) => y.id !== x.id))}>Remove</button></li>)}</ul>
      </Card>
    </>
  );
}
