import { Copy, Download, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { downloadFile, fmtMoney } from '../lib/format';
import { CATEGORIES, allTags, editTxn, filterTxns, restore, tagTotals, findRecurring, guessCategory, importCsv, mileageClaim, monthOf, monthSummary, monthlyTrend, sinkingFund, toCsv, type Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'log' | 'month' | 'recurring' | 'files' | 'plans';
const TABS: { value: Tab; label: string }[] = [
  { value: 'log', label: 'Add and list' }, { value: 'month', label: 'Month summary' }, { value: 'recurring', label: 'Repeating charges' }, { value: 'files', label: 'Import and export' }, { value: 'plans', label: 'Savings goals and mileage' },
];
const today = () => new Date().toISOString().slice(0, 10);
const newId = () => Math.random().toString(36).slice(2, 10);
const ACC = '#4f6bed', GOOD = '#16a34a', BAD = '#dc2626';

/** A personal money log kept on this device. Nothing here is sent anywhere. */
export function MoneyLog() {
  const [tab, setTab] = usePersisted<Tab>('ledger.tab', 'log');
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [ym, setYm] = usePersisted<string>('ledger.month', today().slice(0, 7));
  return (
    <div className="page">
      <PageHeader title="Money log" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Write down what comes in and goes out, see where the month went, spot charges that repeat, and bring in a bank file. Entries stay in this browser." />
      <Tabs label="Money log" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'log' && <Log txns={txns} setTxns={setTxns} ym={ym} setYm={setYm} />}
        {tab === 'month' && <Month txns={txns} ym={ym} setYm={setYm} />}
        {tab === 'recurring' && <Recurring txns={txns} />}
        {tab === 'files' && <Files txns={txns} setTxns={setTxns} />}
        {tab === 'plans' && <Plans />}
      </div>
    </div>
  );
}

function MonthPick({ ym, setYm }: { ym: string; setYm: (v: string) => void }) {
  return <Field label="Month"><input className="input" type="month" aria-label="Month" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} /></Field>;
}

function Log({ txns, setTxns, ym, setYm }: { txns: Txn[]; setTxns: (t: Txn[]) => void; ym: string; setYm: (v: string) => void }) {
  const cur = useSettings().settings.currency;
  const [d, setD] = useState({ date: today(), kind: 'out' as 'in' | 'out', amount: null as number | null, category: '', note: '' });
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [cat, setCat] = useState('');
  const [allMonths, setAllMonths] = useState(false);
  const [removed, setRemoved] = useState<Txn[]>([]);
  const [edit, setEdit] = useState<Txn | null>(null);
  const tags = allTags(txns);
  const searching = q.trim() !== '' || tag !== '' || cat !== '';
  const rows = filterTxns(allMonths ? txns : txns.filter((t) => monthOf(t.date) === ym), { q, tag, category: cat }).sort((a, b) => b.date.localeCompare(a.date));
  const shownIn = rows.filter((t) => t.kind === 'in').reduce((a, t) => a + t.amount, 0);
  const shownOut = rows.filter((t) => t.kind === 'out').reduce((a, t) => a + t.amount, 0);
  const del = (t: Txn) => { setTxns(txns.filter((x) => x.id !== t.id)); setRemoved([t]); };
  const copyEntry = (t: Txn) => setTxns([...txns, { ...t, id: newId(), date: today() }]);
  const saveEdit = () => { if (!edit) return; const n = editTxn(txns, edit.id, edit); if (n !== txns) { setTxns(n); setEdit(null); } };
  const tt = tag ? tagTotals(txns, tag) : null;
  const add = () => {
    if (!d.amount || d.amount <= 0 || !d.date) return;
    setTxns([...txns, { id: newId(), date: d.date, kind: d.kind, amount: d.amount, note: d.note.trim(), category: d.category || (d.kind === 'in' ? 'Other' : guessCategory(d.note)) }]);
    setD({ ...d, amount: null, note: '' });
  };
  return (
    <div className="stack">
      <Card title="Add an entry" subtitle="Leave the category empty and it is guessed from the note">
        <div className="grid cols-3">
          <Field label="Date"><input className="input" type="date" aria-label="Date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field>
          <Field label="Type"><select className="input" aria-label="Type" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as 'in' | 'out' })}><option value="out">Money out</option><option value="in">Money in</option></select></Field>
          <NumberField label="Amount" value={d.amount} min={0} onChange={(v) => setD({ ...d, amount: v })} />
          <Field label="Category"><select className="input" aria-label="Category" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}><option value="">Guess it</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Note"><input className="input" aria-label="Note" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
        </div>
        <button className="btn primary mt" disabled={!d.amount || d.amount <= 0} onClick={add}><Plus size={14} aria-hidden="true" /> Add entry</button>
      </Card>
      <Card title="Find entries" subtitle="Add #words to a note to tag it, like “Dinner #trip”.">
        <div className="grid cols-3">
          <Field label="Search entries"><input className="input" aria-label="Search entries" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. petrol" /></Field>
          <Field label="Tag"><select className="input" aria-label="Tag" value={tag} onChange={(e) => setTag(e.target.value)}><option value="">Any tag</option>{tags.map((g) => <option key={g.tag} value={g.tag}>#{g.tag} ({g.count})</option>)}</select></Field>
          <Field label="Category filter"><select className="input" aria-label="Category filter" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Any category</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <label className="row mt" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" checked={allMonths} onChange={(e) => setAllMonths(e.target.checked)} /> Search all months</label>
        {tt && <p style={{ margin: '8px 0 0', fontSize: 14 }}>#{tag} overall: {tt.count} entries, {fmtMoney(tt.spending, cur, 2)} out{tt.income > 0 ? `, ${fmtMoney(tt.income, cur, 2)} in` : ''}.</p>}
      </Card>
      {!allMonths && <MonthPick ym={ym} setYm={setYm} />}
      {removed.length > 0 && (
        <Callout tone="info">Entry deleted. <button className="btn sm" onClick={() => { setTxns(restore(txns, removed)); setRemoved([]); }}><Undo2 size={14} aria-hidden="true" /> Undo</button></Callout>)}
      {edit && (
        <Card title="Edit entry" actions={<button className="btn sm ghost" onClick={() => setEdit(null)}>Cancel</button>}>
          <div className="grid cols-3">
            <Field label="Edit date"><input className="input" type="date" aria-label="Edit date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></Field>
            <NumberField label="Edit amount" value={edit.amount} min={0} onChange={(v) => setEdit({ ...edit, amount: v ?? 0 })} />
            <Field label="Edit category"><select className="input" aria-label="Edit category" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Edit note"><input className="input" aria-label="Edit note" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          </div>
          <button className="btn primary mt" disabled={!(edit.amount > 0)} onClick={saveEdit}>Save changes</button>
        </Card>)}
      <Card title={searching || allMonths ? `${rows.length} matching entr${rows.length === 1 ? 'y' : 'ies'}${allMonths ? '' : ` in ${ym}`}` : `Entries in ${ym}`}
        subtitle={rows.length > 0 ? `In ${fmtMoney(shownIn, cur, 2)} · Out ${fmtMoney(shownOut, cur, 2)}` : undefined} flush>
        {rows.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>{searching ? 'Nothing matches. Try another word or tick Search all months.' : 'Nothing logged for this month yet.'}</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Note</th><th>Category</th><th className="num">Amount</th><th /></tr></thead>
            <tbody>{rows.map((t) => (
              <tr key={t.id}><td>{t.date}</td><td>{t.note || '—'}</td><td>{t.category}</td>
                <td className="num" style={{ color: t.kind === 'in' ? GOOD : undefined }}>{t.kind === 'in' ? '+' : '−'}{fmtMoney(t.amount, cur, 2)}</td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn sm ghost" aria-label={`Edit ${t.note || t.category} on ${t.date}`} onClick={() => setEdit(t)}><Pencil size={14} aria-hidden="true" /></button>
                  <button className="btn sm ghost" aria-label={`Copy ${t.note || t.category} to today`} onClick={() => copyEntry(t)}><Copy size={14} aria-hidden="true" /></button>
                  <button className="btn sm ghost" aria-label={`Delete ${t.note || t.category} on ${t.date}`} onClick={() => del(t)}><Trash2 size={14} aria-hidden="true" /></button></td></tr>))}</tbody></table></div>)}
      </Card>
    </div>
  );
}

function Month({ txns, ym, setYm }: { txns: Txn[]; ym: string; setYm: (v: string) => void }) {
  const cur = useSettings().settings.currency;
  const s = monthSummary(txns, ym);
  const trend = monthlyTrend(txns).slice(-6);
  const W = 560, H = 160, max = Math.max(1, ...trend.flatMap((m) => [m.income, m.spending])), bw = (W - 20) / Math.max(1, trend.length);
  return (
    <div className="stack">
      <MonthPick ym={ym} setYm={setYm} />
      <div className="grid cols-4"><Kpi label="Money in" value={fmtMoney(s.income, cur)} /><Kpi label="Money out" value={fmtMoney(s.spending, cur)} /><Kpi label="Left over" value={fmtMoney(s.saved, cur)} /><Kpi label="Saved from income" value={s.income > 0 ? `${s.savingsRatePct.toFixed(0)}%` : '—'} /></div>
      {s.count === 0 && <Callout tone="info" title="No entries this month">Add some on the first tab, or import a bank file.</Callout>}
      <Card title="Where the money went" flush>
        {s.categories.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>No spending recorded.</p> : (
          <ul className="summary-list" style={{ listStyle: 'none', padding: 16, margin: 0 }}>
            {s.categories.map((c) => (
              <li key={c.name} style={{ marginBottom: 10 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}><span>{c.name}</span><span>{fmtMoney(c.total, cur)} · {c.pct.toFixed(0)}%</span></div>
                <div style={{ background: 'rgba(148,163,184,.25)', borderRadius: 4, height: 8 }}><div style={{ width: `${c.pct}%`, background: ACC, height: 8, borderRadius: 4 }} /></div>
              </li>))}
          </ul>)}
      </Card>
      {trend.length > 0 && (
        <Card title="Last months, in and out">
          <svg viewBox={`0 0 ${W} ${H + 22}`} role="img" aria-label="Money in and out by month" style={{ width: '100%', maxWidth: 620 }}>
            {trend.map((m, i) => { const x = 10 + i * bw; const hi = (m.income / max) * (H - 10), ho = (m.spending / max) * (H - 10); return (
              <g key={m.ym}><rect x={x + 4} y={H - hi} width={bw / 2 - 6} height={hi} fill={GOOD} opacity=".85" /><rect x={x + bw / 2} y={H - ho} width={bw / 2 - 6} height={ho} fill={BAD} opacity=".85" /><text x={x + bw / 2} y={H + 15} fontSize="10" textAnchor="middle" fill="currentColor">{m.ym.slice(2)}</text></g>); })}
          </svg>
          <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>Green is money in, red is money out.</p>
        </Card>)}
    </div>
  );
}

function Recurring({ txns }: { txns: Txn[] }) {
  const cur = useSettings().settings.currency;
  const r = findRecurring(txns);
  return (
    <div className="stack">
      <Card title="Charges that repeat" subtitle="Same description and a similar amount in at least three different months" flush>
        {r.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>None found yet. This needs a few months of entries with descriptions.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Description</th><th className="num">Months seen</th><th className="num">Usual amount</th><th className="num">Over a year</th><th>Last</th></tr></thead>
            <tbody>{r.map((x) => <tr key={x.name}><td>{x.name}</td><td className="num">{x.months}</td><td className="num">{fmtMoney(x.typical, cur, 2)}</td><td className="num">{fmtMoney(x.yearly, cur)}</td><td>{x.last}</td></tr>)}</tbody></table></div>)}
      </Card>
      {r.length > 0 && <Callout tone="info" title={`About ${fmtMoney(r.reduce((s, x) => s + x.yearly, 0), cur)} a year`}>This is what these repeating charges add up to. Check each one is still worth it.</Callout>}
    </div>
  );
}

function Files({ txns, setTxns }: { txns: Txn[]; setTxns: (t: Txn[]) => void }) {
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 10_000_000) { setMsg({ tone: 'error', text: 'That file is too large.' }); return; }
    const r = importCsv(await f.text(), txns, newId);
    if (r.error) { setMsg({ tone: 'error', text: r.error }); return; }
    setTxns([...txns, ...r.txns]);
    setMsg({ tone: 'success', text: `Added ${r.txns.length} entries. Skipped ${r.duplicates} already here and ${r.skipped} that could not be read.` });
  };
  return (
    <div className="stack">
      <Card title="Import a bank file (CSV)" subtitle="Needs a header row with a date, and either an amount (negative for money out) or debit and credit columns. Read in this browser only.">
        <input type="file" accept=".csv,text/csv" aria-label="Bank CSV file" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
        {msg && <div className="mt"><Callout tone={msg.tone === 'success' ? 'success' : 'error'}>{msg.text}</Callout></div>}
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>Entries already in the log are skipped. Categories are guessed from the description, so check them.</p>
      </Card>
      <Card title="Export">
        <button className="btn" disabled={txns.length === 0} onClick={() => downloadFile(`money-log-${today()}.csv`, toCsv(txns))}><Download size={14} aria-hidden="true" /> Download all {txns.length} entries (CSV)</button>
      </Card>
      <Card title="Clear the log">
        <button className="btn danger" disabled={txns.length === 0} onClick={() => { if (window.confirm(`Delete all ${txns.length} entries from this device? Export first if you want a copy.`)) { setTxns([]); setMsg({ tone: 'success', text: 'Log cleared.' }); } }}><Trash2 size={14} aria-hidden="true" /> Delete all entries</button>
      </Card>
    </div>
  );
}

interface Goal { name: string; target: number; due: string; saved: number }
function Plans() {
  const cur = useSettings().settings.currency;
  const [goals, setGoals] = usePersisted<Goal[]>('ledger.goals', [{ name: 'Holiday', target: 60000, due: `${new Date().getFullYear() + 1}-03-01`, saved: 10000 }]);
  const [km, setKm] = usePersisted<number | null>('ledger.km', 250);
  const [rate, setRate] = usePersisted<number | null>('ledger.rate', 8);
  const set = (i: number, p: Partial<Goal>) => setGoals(goals.map((g, j) => (j === i ? { ...g, ...p } : g)));
  return (
    <div className="stack">
      <Card title="Savings goals" subtitle="How much to set aside each month to be ready on the date">
        <div className="table-wrap"><table className="table"><thead><tr><th>Goal</th><th className="num">Target</th><th>Needed by</th><th className="num">Already saved</th><th className="num">Set aside monthly</th><th /></tr></thead>
          <tbody>{goals.map((g, i) => {
            const r = sinkingFund(g.target, g.due, g.saved, today());
            return (
              <tr key={i}>
                <td><input className="input" aria-label={`Goal ${i + 1} name`} value={g.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
                <td><NumberField compact ariaLabel={`${g.name} target`} value={g.target} min={0} onChange={(v) => set(i, { target: v ?? 0 })} /></td>
                <td><input className="input" type="date" aria-label={`${g.name} due date`} value={g.due} onChange={(e) => set(i, { due: e.target.value })} /></td>
                <td><NumberField compact ariaLabel={`${g.name} saved`} value={g.saved} min={0} onChange={(v) => set(i, { saved: v ?? 0 })} /></td>
                <td className="num">{r.status === 'funded' ? <Badge tone="pos">Funded</Badge> : r.status === 'due' ? <Badge tone="warn">Due now: {fmtMoney(r.remaining, cur)}</Badge> : <b>{fmtMoney(r.monthly, cur)}</b>}</td>
                <td><button className="btn sm ghost" aria-label={`Remove ${g.name}`} onClick={() => setGoals(goals.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
              </tr>); })}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setGoals([...goals, { name: '', target: 0, due: today(), saved: 0 }])}><Plus size={14} aria-hidden="true" /> Add a goal</button>
      </Card>
      <Card title="Mileage claim" subtitle="Kilometres for work travel times the rate your employer or tax rules allow">
        <div className="grid cols-3"><NumberField label="Kilometres" value={km} min={0} onChange={setKm} /><NumberField label="Rate per km" value={rate} min={0} onChange={setRate} /><Kpi label="Claim" value={fmtMoney(mileageClaim(km ?? 0, rate ?? 0), cur, 2)} /></div>
      </Card>
    </div>
  );
}
