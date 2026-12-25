import { CashEnvelopes } from '../components/CashEnvelopes';
import { Wand2 } from 'lucide-react';
import { useState } from 'react';
import { TEMPLATES, activeLimits, fixedFlexible, fromTemplate, history, overDrivers, savingsShare, tagBudgets, unassignedIncome, weekly, yearly } from '../lib/budgetPlus';
import { Link } from 'react-router-dom';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { budgetRows, carryOver, pace, suggestLimits, totals, type Limits } from '../lib/budgetVs';
import { fmtMoney } from '../lib/format';
import { CATEGORIES, allTags, monthSummary, type Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const COLOR = { ok: '#16a34a', near: '#d97706', over: '#dc2626', unbudgeted: '#94a3b8' } as const;
const LABEL = { ok: 'On track', near: 'Nearly used', over: 'Over', unbudgeted: 'No limit set' } as const;
const today = () => localToday();

/** Monthly limits per category against what the Money log shows was spent. */
export function BudgetVsActual() {
  const cur = useSettings().settings.currency;
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [limits, setLimits] = usePersisted<Limits>('budgetvs.limits', {});
  const [ym, setYm] = usePersisted<string>('budgetvs.month', today().slice(0, 7));
  const [paused, setPaused] = usePersisted<Record<string, string[]>>('budgetvs.paused', {});
  const [fixed, setFixed] = usePersisted<string[]>('budgetvs.fixed', ['Rent', 'Bills']);
  const [notes, setNotes] = usePersisted<Record<string, string>>('budgetvs.notes', {});
  const [tagLimits, setTagLimits] = usePersisted<Record<string, number>>('budgetvs.tagLimits', {});
  const [yearLimits, setYearLimits] = usePersisted<Record<string, number>>('budgetvs.yearLimits', {});
  const [plan, setPlan] = useState({ key: '50-30-20', income: null as number | null });
  const [openWhy, setOpenWhy] = useState<string | null>(null);
  const [newTag, setNewTag] = useState({ tag: '', limit: null as number | null });
  const [msg, setMsg] = useState<string | null>(null);
  const lastIncome = monthSummary(txns, ym).income;
  const income = plan.income ?? (lastIncome > 0 ? lastIncome : null);
  const live = activeLimits(limits, paused, ym);
  const rows = budgetRows(txns, live, ym);
  const hist = history(txns, live, ym, 6);
  const hMax = Math.max(1, ...hist.flatMap((h) => [h.limit, h.spent]));
  const ff = fixedFlexible(txns, fixed, ym);
  const wk = weekly(txns, live, today());
  const tb = tagBudgets(txns, tagLimits, ym);
  const yr = yearly(txns, yearLimits, today());
  const tagOptions = allTags(txns).map((x) => x.tag);
  const isPaused = (c: string) => (paused[c] ?? []).includes(ym);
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
      <Card title="Start from a plan" subtitle="Fills limits as shares of your monthly income. Change any of them afterwards.">
        <div className="grid cols-3">
          <NumberField label="Monthly income" value={income} min={0} onChange={(v) => setPlan({ ...plan, income: v })} />
          <Field label="Plan"><select className="input" aria-label="Plan" value={plan.key} onChange={(e) => setPlan({ ...plan, key: e.target.value })}>{Object.entries(TEMPLATES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></Field>
        </div>
        <div className="row mt" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn" disabled={!(income && income > 0)} onClick={() => { setLimits({ ...limits, ...fromTemplate(plan.key, income!) }); setMsg(`Limits filled from the ${TEMPLATES[plan.key].label} plan. About ${Math.round(savingsShare(plan.key) * 100)}% of income is left for saving.`); }}>Use this plan</button>
          {income && income > 0 && <span style={{ fontSize: 14 }}>{(() => { const u = unassignedIncome(income, limits); return u >= 0 ? `${fmtMoney(u, cur)} of income has no job yet (give it to savings or a limit).` : `Your limits are ${fmtMoney(-u, cur)} more than your income.`; })()}</span>}
        </div>
      </Card>
      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}
      <div className="mt"><Field label="Month"><input className="input" type="month" aria-label="Month" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} /></Field></div>
      <div className="grid cols-4 mt">
        <Kpi label="Total limit" value={fmtMoney(t.limit, cur)} /><Kpi label="Spent against limits" value={fmtMoney(t.spent, cur)} />
        <Kpi label="Left" value={fmtMoney(t.limit - t.spent, cur)} /><Kpi label="Categories over" value={String(t.over)} />
      </div>
      <p className="faint" style={{ fontSize: 13 }}>Fixed costs this month {fmtMoney(ff.fixed, cur)} · flexible {fmtMoney(ff.flexible, cur)}. Mark a category as fixed below.</p>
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
                {r.status === 'over' && openWhy === r.category && <p style={{ fontSize: 13, margin: '4px 0' }}>Biggest entries behind it: {overDrivers(txns, r.category, r.limit, ym).map((x) => `${x.note || x.category} ${fmtMoney(x.amount, cur)} (${x.date})`).join(', ')}</p>}
                <div role="progressbar" aria-label={`${r.category} used`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(r.pct))} style={{ background: 'rgba(148,163,184,.25)', borderRadius: 4, height: 8, marginTop: 4 }}>
                  <div style={{ width: `${Math.min(100, r.status === 'unbudgeted' ? 100 : r.pct)}%`, background: COLOR[r.status], height: 8, borderRadius: 4, opacity: r.status === 'unbudgeted' ? 0.4 : 1 }} />
                </div>
                <div className="row" style={{ gap: 10, marginTop: 4, fontSize: 12.5, flexWrap: 'wrap', alignItems: 'center' }}>
                  {r.status === 'over' && <button className="btn sm ghost" onClick={() => setOpenWhy(openWhy === r.category ? null : r.category)}>Why over?</button>}
                  <label className="row" style={{ gap: 4 }}><input type="checkbox" checked={fixed.includes(r.category)} onChange={(e) => setFixed(e.target.checked ? [...fixed, r.category] : fixed.filter((x) => x !== r.category))} /> Fixed cost</label>
                  {r.limit > 0 && <button className="btn sm ghost" aria-label={`Pause ${r.category} for this month`} onClick={() => setPaused({ ...paused, [r.category]: [...(paused[r.category] ?? []), ym] })}>Pause this month</button>}
                  <input className="input" aria-label={`Note for ${r.category} budget`} placeholder="Note" value={notes[r.category] ?? ''} onChange={(e) => setNotes({ ...notes, [r.category]: e.target.value })} style={{ maxWidth: 220, padding: '2px 6px', fontSize: 12.5 }} />
                </div>
              </li>))}
          </ul>)}
        {Object.keys(limits).some(isPaused) && <p className="faint" style={{ fontSize: 13, padding: '0 16px 12px', margin: 0 }}>Paused for {ym}: {Object.keys(limits).filter(isPaused).map((c) => <button key={c} className="btn sm ghost" onClick={() => setPaused({ ...paused, [c]: (paused[c] ?? []).filter((m) => m !== ym) })}>{c} (resume)</button>)}</p>}
      </Card>

      <div className="grid cols-2">
        <Card title="Last 6 months" subtitle="Total limit (light) and spent (dark) in budgeted categories.">
          <div role="img" aria-label="Budget history" className="row" style={{ gap: 8, alignItems: 'flex-end', height: 120 }}>
            {hist.map((h) => (
              <div key={h.ym} style={{ flex: 1, textAlign: 'center', fontSize: 11 }}>
                <div className="row" style={{ gap: 2, alignItems: 'flex-end', height: 100, justifyContent: 'center' }}>
                  <div title={`Limit ${fmtMoney(h.limit, cur)}`} style={{ width: 10, height: `${(h.limit / hMax) * 100}%`, background: '#c7d2fe' }} />
                  <div title={`Spent ${fmtMoney(h.spent, cur)}`} style={{ width: 10, height: `${(h.spent / hMax) * 100}%`, background: h.spent > h.limit && h.limit > 0 ? '#dc2626' : '#4f6bed' }} />
                </div>{h.ym.slice(5)}</div>))}
          </div>
        </Card>
        <Card title="This week" subtitle="A weekly share of each monthly limit, Monday to today." flush>
          {wk.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Set limits to see this.</p> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Category</th><th className="num">Week limit</th><th className="num">Spent</th><th className="num">Left</th></tr></thead>
              <tbody>{wk.map((w) => <tr key={w.category}><td>{w.category}</td><td className="num">{fmtMoney(w.limit, cur)}</td><td className="num">{fmtMoney(w.spent, cur)}</td><td className="num" style={{ color: w.left < 0 ? COLOR.over : undefined }}>{fmtMoney(w.left, cur)}</td></tr>)}</tbody></table></div>)}
        </Card>
        <Card title="Budgets for a #tag" subtitle="For a trip or project. Tag entries in the Money log, like “Hotel #goa”.">
          {tb.length > 0 && <ul style={{ fontSize: 14, paddingLeft: 18 }}>{tb.map((x) => <li key={x.tag}>#{x.tag}: {fmtMoney(x.spent, cur)} of {fmtMoney(x.limit, cur)} {x.left < 0 ? <Badge tone="neg">{fmtMoney(-x.left, cur)} over</Badge> : <Badge tone="pos">{fmtMoney(x.left, cur)} left</Badge>} <button className="btn sm ghost" onClick={() => { const n = { ...tagLimits }; delete n[x.tag]; setTagLimits(n); }}>Remove</button></li>)}</ul>}
          <div className="grid cols-2">
            <Field label="Tag"><input className="input" aria-label="Budget tag" list="tag-options" value={newTag.tag} onChange={(e) => setNewTag({ ...newTag, tag: e.target.value.replace(/^#/, '').toLowerCase() })} placeholder="goa" /><datalist id="tag-options">{tagOptions.map((g) => <option key={g} value={g} />)}</datalist></Field>
            <NumberField label="Tag limit" value={newTag.limit} min={0} onChange={(v) => setNewTag({ ...newTag, limit: v })} />
          </div>
          <button className="btn mt" disabled={!newTag.tag.trim() || !(newTag.limit && newTag.limit > 0)} onClick={() => { setTagLimits({ ...tagLimits, [newTag.tag.trim()]: newTag.limit! }); setNewTag({ tag: '', limit: null }); }}>Add tag budget</button>
        </Card>
        <Card title="Yearly budgets" subtitle="For costs that come once or twice a year, like insurance or school fees. Counts this calendar year.">
          <div className="grid cols-2">
            {['Health', 'Education', 'Bills', 'Other'].map((c) => <NumberField key={c} label={`${c} for the year`} value={yearLimits[c] ?? null} min={0} onChange={(v) => { const n = { ...yearLimits }; if (v && v > 0) n[c] = v; else delete n[c]; setYearLimits(n); }} />)}
          </div>
          {yr.length > 0 && <ul style={{ fontSize: 14, paddingLeft: 18 }}>{yr.map((x) => <li key={x.category}>{x.category}: {fmtMoney(x.spent, cur)} of {fmtMoney(x.limit, cur)} so far{x.spent > x.expected ? ' (ahead of an even pace)' : ''}</li>)}</ul>}
        </Card>
      </div>
      {carry > 0 && <p className="faint mt" style={{ fontSize: 12.5 }}>Last month you left about {fmtMoney(carry, cur)} of these limits unused. You could move it to a savings goal.</p>}
      <div className="mt"><CashEnvelopes ym={ym} todayISO={today()} /></div>
      <p className="faint mt" style={{ fontSize: 12.5 }}>Figures come only from entries you logged. Spending you did not record is not counted.</p>
    </div>
  );
}
