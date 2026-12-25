import { Camera, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { fmtMoney } from '../lib/format';
import { monthsSinceLast, project, saveSnapshot, totals, trend, type Account, type Snapshot } from '../lib/netWorth';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { totalSaved, type Goal } from '../lib/goals';
import { withGoalsLine } from '../lib/links';
import { localMonth } from '../lib/localDate';

const GOOD = '#16a34a', BAD = '#dc2626', ACC = '#4f6bed';
const thisMonth = () => localMonth();
const id = () => Math.random().toString(36).slice(2, 10);
const START: Account[] = [{ id: 'a1', name: 'Bank accounts', kind: 'asset', balance: 0 }, { id: 'a2', name: 'Investments', kind: 'asset', balance: 0 }, { id: 'd1', name: 'Loans and cards', kind: 'debt', balance: 0 }];

/** What you own minus what you owe, saved month by month so you can see the direction. Stays on this device. */
export function NetWorthHistory() {
  const cur = useSettings().settings.currency;
  const [accounts, setAccounts] = usePersisted<Account[]>('networth.accounts', START);
  const [history, setHistory] = usePersisted<Snapshot[]>('networth.history', []);
  const [goals] = usePersisted<Goal[]>('goals.list', []);
  const [ym, setYm] = useState(thisMonth());
  const t = totals(accounts), tr = trend(history), ahead = project(history, 12), since = monthsSinceLast(history, thisMonth());
  const set = (i: string, p: Partial<Account>) => setAccounts(accounts.map((a) => (a.id === i ? { ...a, ...p } : a)));
  const fmt = (v: number) => fmtMoney(v, cur, 0);

  const W = 560, H = 170, pts = tr.points;
  const vals = pts.map((p) => p.net), lo = Math.min(0, ...vals), hi = Math.max(0, ...vals, 1), span = hi - lo || 1;
  const x = (i: number) => 20 + (pts.length === 1 ? (W - 40) / 2 : (i * (W - 40)) / (pts.length - 1));
  const y = (v: number) => 10 + (1 - (v - lo) / span) * (H - 20);

  return (
    <div className="page">
      <PageHeader title="Net worth history" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="List what you own and what you owe, then save a snapshot each month. The trend shows whether you are moving the right way." />
      <div className="grid cols-4">
        <Kpi label="Own" value={fmt(t.assets)} /><Kpi label="Owe" value={fmt(t.debts)} /><Kpi label="Net worth now" value={fmt(t.net)} />
        <Kpi label="Debt as share of assets" value={t.assets > 0 || t.debts > 0 ? `${t.debtRatioPct.toFixed(0)}%` : '—'} />
      </div>
      {since !== null && since >= 1 && <div className="mt"><Callout tone="info" title={`Last snapshot was ${since} month${since === 1 ? '' : 's'} ago`}>Update the balances below and save a new snapshot.</Callout></div>}
      <Card title="Accounts and debts" subtitle="Enter current balances. Debts are amounts you owe, entered as positive numbers.">
        <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th>Type</th><th className="num">Balance</th><th /></tr></thead>
          <tbody>{accounts.map((a) => (
            <tr key={a.id}>
              <td><input className="input" aria-label={`Account name ${a.name}`} value={a.name} onChange={(e) => set(a.id, { name: e.target.value })} /></td>
              <td><select className="input" aria-label={`${a.name} type`} value={a.kind} onChange={(e) => set(a.id, { kind: e.target.value as Account['kind'] })}><option value="asset">I own</option><option value="debt">I owe</option></select></td>
              <td><NumberField compact ariaLabel={`${a.name} balance`} value={a.balance} min={0} onChange={(v) => set(a.id, { balance: v ?? 0 })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${a.name}`} onClick={() => setAccounts(accounts.filter((x) => x.id !== a.id))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setAccounts([...accounts, { id: id(), name: '', kind: 'asset', balance: 0 }])}><Plus size={14} aria-hidden="true" /> Add a line</button>
        {goals.length > 0 && <button className="btn sm mt" style={{ marginLeft: 8 }} onClick={() => setAccounts(withGoalsLine(accounts, totalSaved(goals)))}>Use savings goals total ({fmtMoney(totalSaved(goals), cur, 0)})</button>}
        <div className="row mt" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <Field label="Snapshot month"><input className="input" type="month" aria-label="Snapshot month" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} /></Field>
          <button className="btn primary" onClick={() => setHistory(saveSnapshot(history, ym, accounts))}><Camera size={14} aria-hidden="true" /> Save snapshot</button>
        </div>
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>Saving again for the same month replaces that month’s snapshot.</p>
      </Card>
      <Card title="Over time" subtitle={history.length === 0 ? 'Save your first snapshot to start the history' : undefined}>
        {history.length === 0 ? <p className="faint" style={{ margin: 0 }}>Nothing saved yet.</p> : (
          <>
            <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label="Net worth by month" style={{ width: '100%', maxWidth: 620 }}>
              <line x1="20" x2={W - 20} y1={y(0)} y2={y(0)} stroke="#94a3b8" strokeDasharray="4 3" />
              {pts.length > 1 && <polyline fill="none" stroke={ACC} strokeWidth="2.5" points={pts.map((p, i) => `${x(i)},${y(p.net)}`).join(' ')} />}
              {pts.map((p, i) => <g key={p.ym}><circle cx={x(i)} cy={y(p.net)} r="4" fill={p.net >= 0 ? GOOD : BAD} /><text x={x(i)} y={H + 16} fontSize="10" textAnchor="middle" fill="currentColor">{p.ym.slice(2)}</text></g>)}
            </svg>
            {tr.change !== null ? (
              <div className="grid cols-3 mt">
                <Kpi label={`Change over ${tr.months} month${tr.months === 1 ? '' : 's'}`} value={`${tr.change >= 0 ? '+' : '−'}${fmt(Math.abs(tr.change))}`} hint={tr.changePct === null ? undefined : `${tr.changePct.toFixed(0)}%`} />
                <Kpi label="Average a month" value={tr.perMonth === null ? '—' : fmt(tr.perMonth)} />
                <Kpi label="In 12 months at this pace" value={ahead === null ? '—' : fmt(ahead)} hint="An illustration, not a forecast" />
              </div>) : <p className="faint mt" style={{ marginBottom: 0 }}>Save a second snapshot, in a different month, to see the trend.</p>}
            <div className="table-wrap mt"><table className="table"><thead><tr><th>Month</th><th className="num">Own</th><th className="num">Owe</th><th className="num">Net worth</th><th /></tr></thead>
              <tbody>{[...history].reverse().map((h) => (
                <tr key={h.ym}><td>{h.ym}</td><td className="num">{fmt(h.assets)}</td><td className="num">{fmt(h.debts)}</td><td className="num"><b>{fmt(h.net)}</b></td>
                  <td><button className="btn sm ghost" aria-label={`Delete snapshot ${h.ym}`} onClick={() => setHistory(history.filter((x) => x.ym !== h.ym))}><Trash2 size={14} aria-hidden="true" /></button></td></tr>))}</tbody></table></div>
          </>)}
      </Card>
      <p className="faint mt" style={{ fontSize: 12.5 }}>Balances are whatever you type. Property and other assets are only as accurate as your own estimate. The 12-month figure simply continues the average change so far.</p>
    </div>
  );
}
