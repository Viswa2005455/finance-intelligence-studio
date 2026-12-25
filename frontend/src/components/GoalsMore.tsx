import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Card, Field, Kpi, NumberField } from './ui';
import { fmtMoney } from '../lib/format';
import type { Goal } from '../lib/goals';
import type { Txn } from '../lib/ledger';
import { giftPerMonth, goalCard, paceNote, recentSavings, retirement, type Gift } from '../lib/goalsPlus';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();

/** Gift goals, a retirement estimate with its assumptions, pace against recent savings, and a printable goal card. */
export function GoalsMore() {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [goals] = usePersisted<Goal[]>('goals.list', []);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [gifts, setGifts] = usePersisted<Gift[]>('goals.gifts', []);
  const [who, setWho] = useState(''); const [budget, setBudget] = useState<number | null>(null); const [date, setDate] = useState('');
  const [ret, setRet] = usePersisted('goals.retire', { age: 30, retireAge: 60, monthlyCost: 40000, inflationPct: 6, yearsAfter: 25, returnPct: 10 });
  const [pick, setPick] = useState('');
  const r = retirement(ret);
  const num = (k: keyof typeof ret) => (v: number | null) => setRet({ ...ret, [k]: v ?? 0 });
  const g = goals.find((x) => x.id === pick) ?? goals[0];
  const actual = recentSavings(txns, today().slice(0, 7), 3);
  const add = () => { if (!who.trim() || !budget || !date) return; setGifts([...gifts, { id: Math.random().toString(36).slice(2, 9), who: who.trim(), budget, date, put: 0 }]); setWho(''); setBudget(null); setDate(''); };

  return (
    <div className="grid" style={{ gap: 16 }}>
      <Card title="Gift goals" subtitle="Birthdays, weddings, festivals. Set a budget and a date.">
        <div className="grid cols-2">
          <Field label="For whom"><input className="input" aria-label="Gift for" value={who} onChange={(e) => setWho(e.target.value)} /></Field>
          <NumberField label="Gift budget" value={budget} min={0} onChange={setBudget} />
          <Field label="Date"><input className="input" type="date" aria-label="Gift date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
        <button className="btn" onClick={add}><Plus size={14} /> Add gift</button>
        <ul>{gifts.map((x) => { const m = giftPerMonth(x, today()); return (
          <li key={x.id}>{x.who}, {x.date}: {fmt(x.put)} of {fmt(x.budget)}{m === null ? ' (date passed)' : m > 0 ? `, put aside ${fmt(m)} a month` : ' (ready)'}
            {' '}<button className="btn sm" aria-label={`Put 500 aside for ${x.who}`} onClick={() => setGifts(gifts.map((y) => (y.id === x.id ? { ...y, put: y.put + 500 } : y)))}>+500</button></li>); })}</ul>
      </Card>
      <Card title="Pace against recent savings" subtitle="Your goal's monthly plan next to what you actually kept in the last 3 months.">
        {goals.length === 0 ? <p className="faint">Add a goal first.</p> : (
          <>
            <select className="input" aria-label="Goal to compare" value={g?.id} onChange={(e) => setPick(e.target.value)}>{goals.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
            <p>{paceNote(g?.monthly ?? 0, actual)}</p>
            <textarea className="input" readOnly rows={6} aria-label="Goal card text" value={g ? goalCard(g, fmt) : ''} style={{ width: '100%' }} />
            <button className="btn" onClick={() => window.print()}>Print this page</button>
          </>)}
      </Card>
      <Card title="Retirement estimate" subtitle="Rough only. These are the assumptions, change any of them.">
        <div className="grid cols-2">
          <NumberField label="Your age" value={ret.age} min={0} onChange={num('age')} /><NumberField label="Retire at" value={ret.retireAge} min={0} onChange={num('retireAge')} />
          <NumberField label="Monthly cost today" value={ret.monthlyCost} min={0} onChange={num('monthlyCost')} /><NumberField label="Prices rise a year (%)" value={ret.inflationPct} min={0} onChange={num('inflationPct')} />
          <NumberField label="Years to cover after retiring" value={ret.yearsAfter} min={0} onChange={num('yearsAfter')} /><NumberField label="Savings grow a year (%)" value={ret.returnPct} min={0} onChange={num('returnPct')} />
        </div>
        <div className="grid cols-2 mt"><Kpi label="Yearly cost at retirement" value={fmt(r.yearlyCostThen)} /><Kpi label="Money needed" value={fmt(r.corpus)} /><Kpi label="Save each month" value={fmt(r.monthlyNeeded)} hint={`for ${r.years} years`} /></div>
        <p className="faint">It ignores returns after retirement and tax. Real returns vary. Not advice.</p>
      </Card>
    </div>
  );
}
