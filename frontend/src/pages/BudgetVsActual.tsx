import { Wand2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { budgetRows, carryOver, pace, suggestLimits, totals, type Limits } from '../lib/budgetVs';
import { fmtMoney } from '../lib/format';
import { CATEGORIES, type Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

const COLOR = { ok: '#16a34a', near: '#d97706', over: '#dc2626', unbudgeted: '#94a3b8' } as const;
const LABEL = { ok: 'On track', near: 'Nearly used', over: 'Over', unbudgeted: 'No limit set' } as const;
const today = () => new Date().toISOString().slice(0, 10);

/** Monthly limits per category against what the Money log shows was spent. */
export function BudgetVsActual() {
  const cur = useSettings().settings.currency;
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [limits, setLimits] = usePersisted<Limits>('budgetvs.limits', {});
  const [ym, setYm] = usePersisted<string>('budgetvs.month', today().slice(0, 7));
  const rows = budgetRows(txns, limits, ym);
  const t = totals(rows);
  const thisMonth = ym === today().slice(0, 7);
  const p = pace(t.limit, t.spent, today());
  const carry = carryOver(txns, limits, ym);
  const names = [...new Set([...CATEGORIES, ...Object.keys(limits)])];

  return (
    <div className="page">
      <PageHeader title="Budget vs actual" badge={<Badge tone="accent">Uses your Money log</Badge>}
        subtitle="Set a monthly limit for each category and see how much of it is used, what you can still spend each day, and where you are over." />
      {txns.length === 0 && <Callout tone="info" title="Your Money log is empty">Limits are saved, but there is nothing to compare yet. <Link to="/money-log">Add entries or import a bank file</Link>.</Callout>}
      <Card title="Limits" subtitle="Leave a category empty for no limit" actions={
        <button className="btn sm" onClick={() => { const s = suggestLimits(txns, ym); if (Object.keys(s).length) setLimits({ ...limits, ...s }); }} disabled={txns.length === 0}><Wand2 size={14} aria-hidden="true" /> Fill from my last 3 months</button>}>
        <div className="grid cols-4">
          {names.map((c) => <NumberField key={c} label={c} value={limits[c] ?? null} min={0} onChange={(v) => { const n = { ...limits }; if (v && v > 0) n[c] = v; else delete n[c]; setLimits(n); }} />)}
        </div>
      </Card>
      <div className="mt"><Field label="Month"><input className="input" type="month" aria-label="Month" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} /></Field></div>
      <div className="grid cols-4 mt">
        <Kpi label="Total limit" value={fmtMoney(t.limit, cur)} /><Kpi label="Spent against limits" value={fmtMoney(t.spent, cur)} />
        <Kpi label="Left" value={fmtMoney(t.limit - t.spent, cur)} /><Kpi label="Categories over" value={String(t.over)} />
      </div>
      {thisMonth && t.limit > 0 && (
        <div className="mt"><Callout tone={p.status === 'over' ? 'error' : p.status === 'ahead' ? 'warn' : 'success'} title={p.status === 'over' ? 'You are over your total limit' : p.status === 'ahead' ? 'Spending is ahead of an even pace' : 'You are on track'}>
          {p.status === 'over' ? `By ${fmtMoney(-p.left, cur)}.` : `You can spend about ${fmtMoney(p.perDay, cur)} a day for the remaining ${p.daysLeft} days. At the current pace the month ends near ${fmtMoney(p.projected, cur)} against ${fmtMoney(t.limit, cur)}.`}
        </Callout></div>)}
      {t.unbudgeted > 0 && <div className="mt"><Callout tone="warn" title={`${fmtMoney(t.unbudgeted, cur)} spent in categories with no limit`}>Set a limit for them above, or they will not count toward the totals.</Callout></div>}
      <Card title={`Category by category, ${ym}`} flush>
        {rows.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Set a limit or log some spending to see this.</p> : (
          <ul style={{ listStyle: 'none', padding: 16, margin: 0 }}>
            {rows.map((r) => (
              <li key={r.category} style={{ marginBottom: 14 }}>
                <div className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span><b>{r.category}</b> <span style={{ color: COLOR[r.status], fontSize: 12.5 }}>{LABEL[r.status]}</span></span>
                  <span>{fmtMoney(r.spent, cur)}{r.limit > 0 && <> of {fmtMoney(r.limit, cur)} · {r.left >= 0 ? `${fmtMoney(r.left, cur)} left` : `${fmtMoney(-r.left, cur)} over`}</>}</span>
                </div>
                <div role="progressbar" aria-label={`${r.category} used`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(r.pct))} style={{ background: 'rgba(148,163,184,.25)', borderRadius: 4, height: 8, marginTop: 4 }}>
                  <div style={{ width: `${Math.min(100, r.status === 'unbudgeted' ? 100 : r.pct)}%`, background: COLOR[r.status], height: 8, borderRadius: 4, opacity: r.status === 'unbudgeted' ? 0.4 : 1 }} />
                </div>
              </li>))}
          </ul>)}
      </Card>
      {carry > 0 && <p className="faint mt" style={{ fontSize: 12.5 }}>Last month you left about {fmtMoney(carry, cur)} of these limits unused. You could move it to a savings goal.</p>}
      <p className="faint mt" style={{ fontSize: 12.5 }}>Figures come only from entries you logged. Spending you did not record is not counted.</p>
    </div>
  );
}
