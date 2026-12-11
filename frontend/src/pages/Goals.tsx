import { Pause, Play, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { fmtMoney } from '../lib/format';
import {
  addDeposit, allocate, crossed, emergencyTarget, finishDate, milestones, monthsToFinish, monthsWithGrowth, neededPerMonth, percent, plannedPerMonth, remaining, saved, statusOf, totalSaved, totalTarget, validDate, type FullGoal, type Status,
} from '../lib/goals';
import { goalTxn } from '../lib/links';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

const today = () => new Date().toISOString().slice(0, 10);
const id = () => Math.random().toString(36).slice(2, 10);
const TONE: Record<Status, 'pos' | 'accent' | 'neg' | 'warn'> = { done: 'pos', 'on-track': 'pos', behind: 'neg', 'no-plan': 'warn', 'no-deadline': 'accent' };
const LABEL: Record<Status, string> = { done: 'Reached', 'on-track': 'On track', behind: 'Behind plan', 'no-plan': 'No monthly plan', 'no-deadline': 'No deadline' };

/** Savings goals with a progress bar, a monthly plan and an estimated finish date. */
export function Goals() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 0);
  const [goals, setGoals] = usePersisted<FullGoal[]>('goals.list', []);
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [alsoLog, setAlsoLog] = usePersisted<boolean>('goals.alsolog', false);
  const t = today();
  const [f, setF] = useState({ name: '', target: null as number | null, monthly: null as number | null, deadline: '' });
  const [put, setPut] = useState<{ id: string; amount: number | null } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [lump, setLump] = useState<number | null>(null);
  const patch = (gid: string, p: Partial<FullGoal>) => setGoals(goals.map((x) => (x.id === gid ? { ...x, ...p } : x)));
  const efund = emergencyTarget(txns, t);
  const plan = lump && lump > 0 ? allocate(goals, lump) : [];
  const applyLump = () => {
    const by = new Map(plan.map((p) => [p.id, p.amount]));
    setGoals(goals.map((x) => (by.has(x.id) ? addDeposit(x, t, by.get(x.id)!) : x)));
    if (alsoLog) setTxns([...txns, ...goals.filter((x) => by.has(x.id)).map((x) => goalTxn(x, by.get(x.id)!, t, id()))]);
    setMsg(`Shared ${fmt(plan.reduce((a, p) => a + p.amount, 0))} across ${plan.length} goal${plan.length === 1 ? '' : 's'}.`); setLump(null);
  };
  const valid = f.name.trim() !== '' && (f.target ?? 0) > 0 && (f.deadline === '' || validDate(f.deadline));
  const add = () => {
    if (!valid) return;
    setGoals([...goals, { id: id(), name: f.name.trim(), target: f.target!, monthly: f.monthly && f.monthly > 0 ? f.monthly : null, deadline: f.deadline || null, deposits: [], start: t }]);
    setF({ name: '', target: null, monthly: null, deadline: '' });
    setMsg(null);
  };
  const deposit = (g: FullGoal, amount: number) => {
    const n = addDeposit(g, t, amount);
    if (n === g) return;
    setGoals(goals.map((x) => (x.id === g.id ? n : x)));
    if (alsoLog) setTxns([...txns, goalTxn(g, amount, t, id())]);
    const hit = crossed(g, n);
    setMsg(remaining(n) === 0 ? `🎉 ${g.name}: goal reached!` : `${hit ? `🎉 ${hit}% of ${g.name} saved! ` : ''}Added ${fmt(amount)} to ${g.name}. ${fmt(remaining(n))} to go.`);
    setPut(null);
  };

  return (
    <div className="page">
      <PageHeader title="Savings goals" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Name what you are saving for, put money aside as you go, and see how long it will take at your current pace." />
      <div className="grid cols-3">
        <Kpi label="Saved across all goals" value={fmt(totalSaved(goals))} hint={`of ${fmt(totalTarget(goals))}`} />
        <Kpi label="Planned each month" value={fmt(plannedPerMonth(goals))} hint="Goals not yet reached" />
        <Kpi label="Goals reached" value={`${goals.filter((g) => statusOf(g, t) === 'done').length} of ${goals.length}`} />
      </div>

      <Card title="Add a goal">
        <div className="grid cols-2">
          <Field label="What for"><input className="input" aria-label="Goal name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <NumberField label="Target amount" value={f.target} min={0} onChange={(v) => setF({ ...f, target: v })} />
          <NumberField label="You plan to save each month (optional)" value={f.monthly} min={0} onChange={(v) => setF({ ...f, monthly: v })} />
          <Field label="Deadline (optional)"><input className="input" type="date" aria-label="Goal deadline" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></Field>
        </div>
        <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> Add goal</button>
        {efund !== null && !goals.some((x) => x.name === 'Emergency fund') && (
          <button className="btn mt" style={{ marginLeft: 8 }} onClick={() => setGoals([...goals, { id: id(), name: 'Emergency fund', target: efund, monthly: null, deadline: null, deposits: [], start: t, priority: 1 }])}>
            <ShieldCheck size={14} aria-hidden="true" /> Add an emergency fund of {fmt(efund)} (6 months of your Money log spending)
          </button>)}
      </Card>

      {goals.some((x) => remaining(x) > 0 && !x.paused) && (
        <Card title="Share out a lump sum" subtitle="A bonus or gift? It fills goals in priority order (1 first), skipping paused ones.">
          <NumberField label="Amount to share out" value={lump} min={0} onChange={setLump} />
          {plan.length > 0 && <ul style={{ margin: '8px 0', paddingLeft: 18, fontSize: 14 }}>{plan.map((p) => <li key={p.id}>{p.name}: {fmt(p.amount)}</li>)}</ul>}
          {plan.length > 0 && lump! > plan.reduce((a, p) => a + p.amount, 0) + 0.001 && <p className="faint" style={{ fontSize: 13 }}>{fmt(lump! - plan.reduce((a, p) => a + p.amount, 0))} is left over after every goal is full.</p>}
          <button className="btn primary" disabled={plan.length === 0} onClick={applyLump}>Put it in these goals</button>
        </Card>)}

      <label className="row mt" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" checked={alsoLog} onChange={(e) => setAlsoLog(e.target.checked)} /> Also add money put aside to Money log (as Savings)</label>
      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}

      {goals.length === 0 ? <Card title="Your goals"><p className="faint" style={{ margin: 0 }}>No goals yet. Try an emergency fund, a phone, a trip or a deposit for a home.</p></Card> : goals.map((g) => {
        const s = statusOf(g, t), need = neededPerMonth(g, t), fin = finishDate(g, t), months = monthsToFinish(g), pct = percent(g);
        const more = extra[g.id] ?? 0, base = g.monthly ?? 0;
        const whatIf = base + more > 0 ? monthsWithGrowth(saved(g), g.target, base + more, g.ratePct ?? 0) : null;
        return (
          <Card key={g.id} title={g.name} subtitle={`${fmt(saved(g))} of ${fmt(g.target)}${milestones(g).length ? ` · ${milestones(g).map((m) => `${m}%`).join(' ✓ ')} ✓` : ''}`} actions={g.paused ? <Badge tone="warn">Paused</Badge> : <Badge tone={TONE[s]}>{LABEL[s]}</Badge>}>
            <div role="progressbar" aria-label={`${g.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} style={{ height: 10, background: 'var(--border, #e5e7eb)', borderRadius: 5, overflow: 'hidden' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: s === 'done' ? '#16a34a' : s === 'behind' ? '#dc2626' : '#4f6bed' }} />
            </div>
            <p style={{ margin: '8px 0', fontSize: 14 }}>
              <strong>{pct}%</strong> saved. {remaining(g) > 0 ? `${fmt(remaining(g))} to go.` : 'Goal reached.'}
              {g.monthly && months !== null && remaining(g) > 0 ? ` At ${fmt(g.monthly)} a month you would finish in about ${months} month${months === 1 ? '' : 's'}${fin ? `, around ${fin}` : ''}.` : ''}
              {need !== null && need > 0 && g.deadline ? ` To finish by ${g.deadline} you need ${fmt(need)} a month.` : ''}
            </p>
            {remaining(g) > 0 && (
              <details style={{ margin: '4px 0 10px', fontSize: 14 }}>
                <summary style={{ cursor: 'pointer' }}>What if, priority and interest</summary>
                <label className="row mt" style={{ gap: 8, alignItems: 'center' }}>
                  <span>Add {fmt(more)} a month</span>
                  <input type="range" aria-label={`Extra a month for ${g.name}`} min={0} max={Math.max(1000, Math.round(g.target / 12))} step={Math.max(1, Math.round(g.target / 1200))} value={more} onChange={(e) => setExtra({ ...extra, [g.id]: +e.target.value })} style={{ flex: 1 }} />
                </label>
                <p style={{ margin: '4px 0' }}>{whatIf === null ? 'Set a monthly amount or move the slider to see a finish time.' : `At ${fmt(base + more)} a month${g.ratePct ? ` with ${g.ratePct}% a year interest` : ''}: about ${whatIf} month${whatIf === 1 ? '' : 's'}.`}</p>
                <div className="grid cols-2">
                  <NumberField label="Priority (1 first)" ariaLabel={`Priority for ${g.name}`} value={g.priority ?? null} min={1} onChange={(v) => patch(g.id, { priority: v ?? undefined })} />
                  <NumberField label="Interest a year, % (optional)" ariaLabel={`Interest for ${g.name}`} value={g.ratePct ?? null} min={0} onChange={(v) => patch(g.id, { ratePct: v })} />
                </div>
              </details>)}
            {put?.id === g.id ? (
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <NumberField label="" ariaLabel={`Amount to add to ${g.name}`} compact value={put.amount} min={0} onChange={(v) => setPut({ id: g.id, amount: v })} />
                <button className="btn sm primary" aria-label={`Save deposit to ${g.name}`} disabled={!((put.amount ?? 0) > 0)} onClick={() => deposit(g, put.amount ?? 0)}>Save</button>
                <button className="btn sm ghost" onClick={() => setPut(null)}>Cancel</button>
              </div>
            ) : (
              <div className="row" style={{ gap: 6 }}>
                {remaining(g) > 0 && <button className="btn sm" aria-label={`Put money towards ${g.name}`} onClick={() => setPut({ id: g.id, amount: g.monthly })}>Put money aside</button>}
                {remaining(g) > 0 && <button className="btn sm ghost" aria-label={`${g.paused ? 'Resume' : 'Pause'} goal ${g.name}`} onClick={() => patch(g.id, { paused: !g.paused })}>{g.paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}</button>}
                <button className="btn sm ghost" aria-label={`Delete goal ${g.name}`} onClick={() => setGoals(goals.filter((x) => x.id !== g.id))}><Trash2 size={14} aria-hidden="true" /></button>
              </div>)}
          </Card>);
      })}
      <p className="faint" style={{ fontSize: 12.5 }}>This only keeps count of money you tell it about. It does not move money. Interest is only an estimate from the rate you type; real returns vary. Use the backup page to keep a copy.</p>
    </div>
  );
}
