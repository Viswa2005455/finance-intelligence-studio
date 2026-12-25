import { Archive, Download, Image as ImageIcon, Pause, Pencil, Play, Plus, ShieldCheck, Trash2, Trophy } from 'lucide-react';
import { GOAL_TEMPLATES, contributions, cutIdeas, goalCsv, inflated, missedThisMonth, priorityHint, retarget, roundUps, timeline, withdraw, withdrawn } from '../lib/goalsMore';
import { downloadFile } from '../lib/format';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { fmtMoney } from '../lib/format';
import {
  addDeposit, allocate, crossed, emergencyTarget, finishDate, milestones, monthsToFinish, monthsWithGrowth, neededPerMonth, percent, plannedPerMonth, remaining, saved, statusOf, totalSaved, totalTarget, validDate, type FullGoal, type Status,
} from '../lib/goals';
import { goalTxn } from '../lib/links';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { GoalsMore } from '../components/GoalsMore';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();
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
  const [f, setF] = useState({ name: '', target: null as number | null, monthly: null as number | null, deadline: '', inflation: null as number | null, photo: '' });
  const [by, setBy] = useState('');
  const [out, setOut] = useState<{ id: string; amount: number | null; reason: string } | null>(null);
  const [ed, setEd] = useState<{ id: string; name: string; target: number | null } | null>(null);
  const finalTarget = f.target && f.deadline && validDate(f.deadline) && (f.inflation ?? 0) > 0 ? inflated(f.target, f.inflation!, t, f.deadline) : f.target;
  const active = goals.filter((g) => !g.archived);
  const shelf = goals.filter((g) => g.archived);
  const hint = priorityHint(active);
  const missed = missedThisMonth(active, t);
  const spare = roundUps(txns, t.slice(0, 7));
  const cuts = cutIdeas(txns, t.slice(0, 7));
  const pickPhoto = (file: File | undefined, set: (d: string) => void) => {
    if (!file) return;
    if (file.size > 400_000) { setMsg('That picture is too big. Pick one under 400 KB so it fits on this device.'); return; }
    const r = new FileReader(); r.onload = () => set(String(r.result)); r.readAsDataURL(file);
  };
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
    setGoals([...goals, { id: id(), name: f.name.trim(), target: finalTarget!, monthly: f.monthly && f.monthly > 0 ? f.monthly : null, deadline: f.deadline || null, deposits: [], start: t, ...(f.photo ? { photo: f.photo } : {}) }]);
    setF({ name: '', target: null, monthly: null, deadline: '', inflation: null, photo: '' });
    setMsg(null);
  };
  const deposit = (g: FullGoal, amount: number) => {
    const n0 = addDeposit(g, t, amount);
    if (n0 === g) return;
    const n = by.trim() ? { ...n0, deposits: n0.deposits.map((d, i) => (i === n0.deposits.length - 1 ? { ...d, by: by.trim() } : d)) } : n0;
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

      {hint && <Callout tone="info">{hint}</Callout>}
      {missed.length > 0 && <Callout tone="warn">Nothing put aside yet this month for {missed.map((g) => g.name).join(', ')}.</Callout>}
      <Card title="Add a goal">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }} aria-label="Goal ideas">
          {GOAL_TEMPLATES.map((x) => <button key={x.name} className="btn sm" onClick={() => { const dl = new Date(); dl.setFullYear(dl.getFullYear() + x.years); setF({ ...f, name: x.name, target: x.target || (efund ?? null), deadline: localToday(dl) }); if (x.note) setMsg(x.note); }}>{x.name}</button>)}
        </div>
        <div className="grid cols-2">
          <Field label="What for"><input className="input" aria-label="Goal name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <NumberField label="Target amount" value={f.target} min={0} onChange={(v) => setF({ ...f, target: v })} />
          <NumberField label="You plan to save each month (optional)" value={f.monthly} min={0} onChange={(v) => setF({ ...f, monthly: v })} />
          <Field label="Deadline (optional)"><input className="input" type="date" aria-label="Goal deadline" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} /></Field>
          <NumberField label="Prices rise each year, % (optional)" value={f.inflation} min={0} onChange={(v) => setF({ ...f, inflation: v })} />
          <Field label="Picture (optional)"><input className="input" type="file" accept="image/*" aria-label="Goal picture" onChange={(e) => pickPhoto(e.target.files?.[0], (d) => setF({ ...f, photo: d }))} /></Field>
        </div>
        {finalTarget && f.target && finalTarget !== f.target && <p style={{ fontSize: 14 }}>With prices rising {f.inflation}% a year, aim for <strong>{fmt(finalTarget)}</strong> by {f.deadline} instead of {fmt(f.target)}.</p>}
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

      {(spare > 0 || cuts.length > 0) && active.some((x) => remaining(x) > 0) && (
        <Card title="Ways to find more">
          {spare > 0 && <p style={{ fontSize: 14, margin: '0 0 6px' }}>If this month's spending were rounded up to the next 10, the spare change would be {fmt(spare)}. <button className="btn sm" onClick={() => { const g0 = [...active].filter((x) => remaining(x) > 0 && !x.paused).sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99))[0]; if (g0) deposit(g0, Math.min(spare, remaining(g0))); }}>Put it in my top goal</button></p>}
          {cuts.length > 0 && <p style={{ fontSize: 14, margin: 0 }}>Trimming 10% from last month's biggest flexible spending would free about {fmt(cuts.reduce((a, c) => a + c.tenPct, 0))} a month: {cuts.map((c) => `${c.category} ${fmt(c.tenPct)}`).join(', ')}.</p>}
        </Card>)}
      <label className="row mt" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" checked={alsoLog} onChange={(e) => setAlsoLog(e.target.checked)} /> Also add money put aside to Money log (as Savings)</label>
      <Field label="Who is adding money (optional, for family goals)"><input className="input" aria-label="Who is adding money" value={by} onChange={(e) => setBy(e.target.value)} placeholder="Me" style={{ maxWidth: 240 }} /></Field>
      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}

      {active.length === 0 ? <Card title="Your goals"><p className="faint" style={{ margin: 0 }}>No goals yet. Try an emergency fund, a phone, a trip or a deposit for a home.</p></Card> : active.map((g) => {
        const tl = timeline(g, t), tlMax = Math.max(1, g.target, ...tl.map((x) => x.saved)), who = contributions(g);
        const s = statusOf(g, t), need = neededPerMonth(g, t), fin = finishDate(g, t), months = monthsToFinish(g), pct = percent(g);
        const more = extra[g.id] ?? 0, base = g.monthly ?? 0;
        const whatIf = base + more > 0 ? monthsWithGrowth(saved(g), g.target, base + more, g.ratePct ?? 0) : null;
        return (
          <Card key={g.id} title={g.name} subtitle={`${fmt(saved(g))} of ${fmt(g.target)}${milestones(g).length ? ` · ${milestones(g).map((m) => `${m}%`).join(' ✓ ')} ✓` : ''}`} actions={g.paused ? <Badge tone="warn">Paused</Badge> : <Badge tone={TONE[s]}>{LABEL[s]}</Badge>}>
            {g.photo && <img src={g.photo} alt={`Picture for ${g.name}`} style={{ maxHeight: 120, borderRadius: 8, marginBottom: 8, objectFit: 'cover' }} />}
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
            <details style={{ margin: '0 0 10px', fontSize: 14 }}>
              <summary style={{ cursor: 'pointer' }}>History and who added</summary>
              <div role="img" aria-label={`${g.name} saved over time`} className="row mt" style={{ gap: 3, alignItems: 'flex-end', height: 70 }}>
                {tl.slice(-24).map((x) => <div key={x.ym} title={`${x.ym}: ${fmt(x.saved)}`} style={{ flex: 1, height: `${Math.max(2, (x.saved / tlMax) * 100)}%`, background: '#4f6bed', borderRadius: 2 }} />)}
              </div>
              {who.length > 0 && <p style={{ margin: '6px 0' }}>Added by: {who.map((w) => `${w.by} ${fmt(w.amount)}`).join(', ')}{withdrawn(g) > 0 ? `. Taken out: ${fmt(withdrawn(g))}` : ''}.</p>}
              {(g.changes ?? []).length > 0 && <ul style={{ margin: '4px 0', paddingLeft: 18 }}>{g.changes!.map((c, i) => <li key={i}>{c.date}: {c.text}</li>)}</ul>}
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <button className="btn sm" onClick={() => downloadFile(`goal-${g.name.replace(/\W+/g, '-').toLowerCase()}.csv`, goalCsv(g), 'text/csv')}><Download size={14} aria-hidden="true" /> CSV</button>
                <button className="btn sm" aria-label={`Edit goal ${g.name}`} onClick={() => setEd({ id: g.id, name: g.name, target: g.target })}><Pencil size={14} aria-hidden="true" /> Rename or change target</button>
                {saved(g) > 0 && <button className="btn sm" aria-label={`Take money out of ${g.name}`} onClick={() => setOut({ id: g.id, amount: null, reason: '' })}>Take money out</button>}
                <label className="btn sm" style={{ cursor: 'pointer' }}><ImageIcon size={14} aria-hidden="true" /> Picture<input type="file" accept="image/*" hidden aria-label={`Picture for ${g.name} goal`} onChange={(e) => pickPhoto(e.target.files?.[0], (d) => patch(g.id, { photo: d }))} /></label>
              </div>
              {ed?.id === g.id && (
                <div className="row mt" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <input className="input" aria-label="New goal name" value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} style={{ maxWidth: 200 }} />
                  <NumberField label="" compact ariaLabel="New target" value={ed.target} min={0} onChange={(v) => setEd({ ...ed, target: v })} />
                  <button className="btn sm primary" onClick={() => { setGoals(goals.map((x) => (x.id === g.id ? retarget(x, t, ed.name, ed.target ?? 0) as FullGoal : x))); setEd(null); }}>Save</button>
                </div>)}
              {out?.id === g.id && (
                <div className="row mt" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <NumberField label="" compact ariaLabel={`Amount to take out of ${g.name}`} value={out.amount} min={0} onChange={(v) => setOut({ ...out, amount: v })} />
                  <input className="input" aria-label="Reason" placeholder="Reason" value={out.reason} onChange={(e) => setOut({ ...out, reason: e.target.value })} style={{ maxWidth: 200 }} />
                  <button className="btn sm primary" disabled={!((out.amount ?? 0) > 0 && (out.amount ?? 0) <= saved(g))} onClick={() => { setGoals(goals.map((x) => (x.id === g.id ? withdraw(x, t, out.amount!, out.reason) as FullGoal : x))); setMsg(`Took ${fmt(out.amount!)} out of ${g.name}.`); setOut(null); }}>Take out</button>
                </div>)}
            </details>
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
                {remaining(g) === 0 && <button className="btn sm" aria-label={`Move ${g.name} to the trophy shelf`} onClick={() => patch(g.id, { archived: true })}><Archive size={14} aria-hidden="true" /> To trophy shelf</button>}
                <button className="btn sm ghost" aria-label={`Delete goal ${g.name}`} onClick={() => setGoals(goals.filter((x) => x.id !== g.id))}><Trash2 size={14} aria-hidden="true" /></button>
              </div>)}
          </Card>);
      })}
      {shelf.length > 0 && (
        <Card title="Trophy shelf" subtitle="Goals you reached.">
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{shelf.map((g) => <li key={g.id} className="row" style={{ gap: 8, padding: '4px 0' }}><Trophy size={16} color="#d97706" aria-hidden="true" /> {g.name}: {fmt(saved(g))} <button className="btn sm ghost" onClick={() => patch(g.id, { archived: false })}>Bring back</button></li>)}</ul>
        </Card>)}
      <GoalsMore />
      <p className="faint" style={{ fontSize: 12.5 }}>This only keeps count of money you tell it about. It does not move money. Interest is only an estimate from the rate you type; real returns vary. Use the backup page to keep a copy.</p>
    </div>
  );
}
