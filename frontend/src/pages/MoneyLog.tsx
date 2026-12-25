import { RecentlyDeleted } from '../components/RecentlyDeleted';
import { addToBin, type Binned } from '../lib/bin';
import { Copy, Download, Pencil, Plus, Repeat as RepeatIcon, Trash2, Undo2, Zap } from 'lucide-react';
import { applyRules, balances, bulkSet, dueMonths, duplicates, lastAmountFor, noSpend, owedBack, quickAdds, repeatTxn, ruleFor, running, sortTxns, splitEntry, unassigned, validTransfer, type Account, type Repeat, type Rule, type SortBy, type Transfer } from '../lib/ledgerPlus';
import { useState } from 'react';
import { sensitiveNote } from '../lib/dataSafety';
import { QuickSentence } from '../components/QuickSentence';
import { ImportMapper } from '../components/ImportMapper';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { downloadFile, fmtMoney } from '../lib/format';
import { CATEGORIES, allTags, editTxn, filterTxns, restore, tagTotals, findRecurring, guessCategory, importCsv, mileageClaim, monthOf, monthSummary, monthlyTrend, sinkingFund, toCsv, type Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { EntryOrganizer } from '../components/EntryOrganizer';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';
import { bringIntoView } from '../lib/bringIntoView';

type Tab = 'log' | 'month' | 'recurring' | 'accounts' | 'files' | 'plans';
const TABS: { value: Tab; label: string }[] = [
  { value: 'log', label: 'Add and list' }, { value: 'month', label: 'Month summary' }, { value: 'recurring', label: 'Repeating charges' }, { value: 'accounts', label: 'Accounts, rules, repeats' }, { value: 'files', label: 'Import and export' }, { value: 'plans', label: 'Savings goals and mileage' },
];
const today = () => localToday();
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
        {tab === 'log' && <><Log txns={txns} setTxns={setTxns} ym={ym} setYm={setYm} /><EntryOrganizer /><RecentlyDeleted /></>}
        {tab === 'month' && <Month txns={txns} ym={ym} setYm={setYm} />}
        {tab === 'recurring' && <Recurring txns={txns} />}
        {tab === 'accounts' && <Accounts txns={txns} setTxns={setTxns} />}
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
  const [d, setD] = useState({ date: today(), kind: 'out' as 'in' | 'out', amount: null as number | null, category: '', note: '', account: '', reimb: false });
  const [accounts] = usePersisted<Account[]>('ledger.accounts', []);
  const [rules] = usePersisted<Rule[]>('ledger.rules', []);
  const [sortBy, setSortBy] = usePersisted<SortBy>('ledger.sort', 'date');
  const [picked, setPicked] = useState<string[]>([]);
  const [split, setSplit] = useState<{ category: string; amount: number | null }[] | null>(null);
  const quick = quickAdds(txns);
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const [cat, setCat] = useState('');
  const [allMonths, setAllMonths] = useState(false);
  const [removed, setRemoved] = useState<Txn[]>([]);
  const [edit, setEdit] = useState<Txn | null>(null);
  const tags = allTags(txns);
  const searching = q.trim() !== '' || tag !== '' || cat !== '';
  const rows = filterTxns(allMonths ? txns : txns.filter((t) => monthOf(t.date) === ym), { q, tag, category: cat });
  const sorted = sortTxns(rows, sortBy);
  const runBal = running(txns, ym);
  const ns = noSpend(txns, ym, today());
  const owed = owedBack(txns);
  const shownIn = rows.filter((t) => t.kind === 'in').reduce((a, t) => a + t.amount, 0);
  const shownOut = rows.filter((t) => t.kind === 'out').reduce((a, t) => a + t.amount, 0);
  const [bin, setBin] = usePersisted<Binned[]>('bin.txns', []);
  const del = (t: Txn) => { setTxns(txns.filter((x) => x.id !== t.id)); setRemoved([t]); setBin(addToBin(bin, [t], today())); };
  const copyEntry = (t: Txn) => setTxns([...txns, { ...t, id: newId(), date: today() }]);
  const saveEdit = () => { if (!edit) return; const n = editTxn(txns, edit.id, edit); if (n !== txns) { setTxns(n); setEdit(null); } };
  const tt = tag ? tagTotals(txns, tag) : null;
  const add = () => {
    if (!d.amount || d.amount <= 0 || !d.date || sensitiveNote(d.note)) return;
    const extra = { ...(d.account ? { account: d.account } : {}), ...(d.reimb && d.kind === 'out' ? { reimb: 'owed' as const } : {}) };
    if (split) {
      const parts = splitEntry({ date: d.date, kind: d.kind, amount: d.amount, note: d.note, ...extra }, split.map((x) => ({ category: x.category, amount: x.amount ?? 0 })), newId);
      if (!parts) return;
      setTxns([...txns, ...parts]); setSplit(null); setD({ ...d, amount: null, note: '' }); return;
    }
    setTxns([...txns, { id: newId(), date: d.date, kind: d.kind, amount: d.amount, note: d.note.trim(), category: d.category || (d.kind === 'in' ? 'Other' : ruleFor(d.note, rules) ?? guessCategory(d.note)), ...extra }]);
    setD({ ...d, amount: null, note: '' });
  };
  return (
    <div className="stack">
      <QuickSentence txns={txns} setTxns={setTxns} rules={rules} today={today()} currency={cur} newId={newId} />
      <Card title="Add an entry" subtitle="Leave the category empty and it is guessed from the note">
        <div className="grid cols-3">
          <Field label="Date"><input className="input" type="date" aria-label="Date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field>
          <Field label="Type"><select className="input" aria-label="Type" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as 'in' | 'out' })}><option value="out">Money out</option><option value="in">Money in</option></select></Field>
          <NumberField label="Amount" value={d.amount} min={0} onChange={(v) => setD({ ...d, amount: v })} />
          <Field label="Category"><select className="input" aria-label="Category" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value })}><option value="">Guess it</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Note"><input className="input" aria-label="Note" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} onBlur={() => { if (!d.amount) { const a = lastAmountFor(txns, d.note); if (a) setD({ ...d, amount: a }); } }} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          {sensitiveNote(d.note) && <div style={{ gridColumn: '1 / -1' }}><Callout tone="warn">{sensitiveNote(d.note)}</Callout></div>}
          {accounts.length > 0 && <Field label="Account"><select className="input" aria-label="Account" value={d.account} onChange={(e) => setD({ ...d, account: e.target.value })}><option value="">Not set</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
        </div>
        <div className="row mt" style={{ gap: 16, flexWrap: 'wrap', fontSize: 14 }}>
          {d.kind === 'out' && <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={d.reimb} onChange={(e) => setD({ ...d, reimb: e.target.checked })} /> Someone will pay me back</label>}
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={split !== null} onChange={(e) => setSplit(e.target.checked ? [{ category: 'Food', amount: null }, { category: 'Shopping', amount: null }] : null)} /> Split across categories</label>
        </div>
        {split && (
          <div className="mt">
            {split.map((x, i) => (
              <div key={i} className="row" style={{ gap: 8, marginBottom: 6 }}>
                <select className="input" aria-label={`Split part ${i + 1} category`} value={x.category} onChange={(e) => setSplit(split.map((y, j) => (j === i ? { ...y, category: e.target.value } : y)))}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
                <NumberField label="" compact ariaLabel={`Split part ${i + 1} amount`} value={x.amount} min={0} onChange={(v) => setSplit(split.map((y, j) => (j === i ? { ...y, amount: v } : y)))} />
              </div>))}
            <button className="btn sm" onClick={() => setSplit([...split, { category: 'Other', amount: null }])}>Add a part</button>
            <span className="faint" style={{ fontSize: 13, marginLeft: 8 }}>Parts add up to {fmtMoney(split.reduce((a, x) => a + (x.amount ?? 0), 0), cur, 2)} of {fmtMoney(d.amount ?? 0, cur, 2)}</span>
          </div>)}
        {quick.length > 0 && (
          <div className="row mt" style={{ gap: 6, flexWrap: 'wrap' }} aria-label="Quick add">
            <span className="faint" style={{ fontSize: 13 }}><Zap size={13} aria-hidden="true" /> Quick add:</span>
            {quick.map((x) => <button key={x.note + x.category} className="btn sm" aria-label={`Quick add ${x.note} ${x.amount}`} onClick={() => setTxns([...txns, { id: newId(), date: today(), kind: x.kind, amount: x.amount, category: x.category, note: x.note }])}>{x.note} · {fmtMoney(x.amount, cur, 0)}</button>)}
          </div>)}
        <button className="btn primary mt" disabled={!d.amount || d.amount <= 0 || (split !== null && Math.abs(split.reduce((a, x) => a + (x.amount ?? 0), 0) - d.amount) > 0.004)} onClick={add}><Plus size={14} aria-hidden="true" /> Add entry</button>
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
        <div ref={bringIntoView}><Card title="Edit entry" actions={<button className="btn sm ghost" onClick={() => setEdit(null)}>Cancel</button>}>
          <div className="grid cols-3">
            <Field label="Edit date"><input className="input" type="date" aria-label="Edit date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></Field>
            <NumberField label="Edit amount" value={edit.amount} min={0} onChange={(v) => setEdit({ ...edit, amount: v ?? 0 })} />
            <Field label="Edit category"><select className="input" aria-label="Edit category" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Edit note"><input className="input" aria-label="Edit note" value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
          </div>
          <button className="btn primary mt" disabled={!(edit.amount > 0)} onClick={saveEdit}>Save changes</button>
        </Card></div>)}
      <Card title={searching || allMonths ? `${rows.length} matching entr${rows.length === 1 ? 'y' : 'ies'}${allMonths ? '' : ` in ${ym}`}` : `Entries in ${ym}`}
        subtitle={rows.length > 0 ? `In ${fmtMoney(shownIn, cur, 2)} · Out ${fmtMoney(shownOut, cur, 2)}` : undefined} flush
        actions={<select className="input" aria-label="Sort by" value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)} style={{ width: 'auto' }}><option value="date">Newest first</option><option value="amount">Biggest first</option><option value="category">By category</option></select>}>
        {!allMonths && ns.of > 0 && <p className="faint" style={{ fontSize: 13, margin: '8px 16px' }}>No-spend days this month: {ns.days} of {ns.of}{ns.streak > 1 ? ` · current run ${ns.streak} days` : ''}{owed > 0 ? ` · waiting to be paid back ${fmtMoney(owed, cur, 2)}` : ''}</p>}
        {picked.length > 0 && (
          <div className="row" style={{ gap: 8, margin: '8px 16px', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 14 }}>{picked.length} selected:</span>
            <select className="input" aria-label="Set category for selected" defaultValue="" onChange={(e) => { if (e.target.value) { setTxns(bulkSet(txns, picked, { category: e.target.value })); setPicked([]); } }} style={{ width: 'auto' }}><option value="">Set category…</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            <button className="btn sm danger" onClick={() => { setRemoved(txns.filter((t) => picked.includes(t.id))); setBin(addToBin(bin, txns.filter((t) => picked.includes(t.id)), today())); setTxns(txns.filter((t) => !picked.includes(t.id))); setPicked([]); }}>Delete selected</button>
            <button className="btn sm ghost" onClick={() => setPicked([])}>Clear</button>
          </div>)}
        {rows.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>{searching ? 'Nothing matches. Try another word or tick Search all months.' : 'Nothing logged for this month yet.'}</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th><span className="sr-only">Select</span></th><th>Date</th><th>Note</th><th>Category</th><th className="num">Amount</th>{!allMonths && <th className="num">Balance</th>}<th /></tr></thead>
            <tbody>{sorted.map((t) => (
              <tr key={t.id}><td><input type="checkbox" aria-label={`Select ${t.note || t.category} on ${t.date}`} checked={picked.includes(t.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, t.id] : picked.filter((x) => x !== t.id))} /></td>
                <td>{t.date}</td><td>{t.note || '—'}{t.reimb && <> <button className="btn sm ghost" style={{ padding: '0 4px' }} onClick={() => setTxns(txns.map((x) => (x.id === t.id ? { ...x, reimb: x.reimb === 'owed' ? 'paid' : 'owed' } : x)))}><Badge tone={t.reimb === 'owed' ? 'warn' : 'pos'}>{t.reimb === 'owed' ? 'To be paid back' : 'Paid back'}</Badge></button></>}</td><td>{t.category}</td>
                <td className="num" style={{ color: t.kind === 'in' ? GOOD : undefined }}>{t.kind === 'in' ? '+' : '−'}{fmtMoney(t.amount, cur, 2)}</td>
                {!allMonths && <td className="num faint">{runBal.has(t.id) ? fmtMoney(runBal.get(t.id)!, cur, 0) : ''}</td>}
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
      <ImportMapper txns={txns} setTxns={setTxns} newId={newId} />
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

function Accounts({ txns, setTxns }: { txns: Txn[]; setTxns: (t: Txn[]) => void }) {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 2);
  const [accounts, setAccounts] = usePersisted<Account[]>('ledger.accounts', []);
  const [transfers, setTransfers] = usePersisted<Transfer[]>('ledger.transfers', []);
  const [rules, setRules] = usePersisted<Rule[]>('ledger.rules', []);
  const [repeats, setRepeats] = usePersisted<Repeat[]>('ledger.repeats', []);
  const [a, setA] = useState({ name: '', opening: null as number | null });
  const [tr, setTr] = useState({ date: today(), from: '', to: '', amount: null as number | null, note: '' });
  const [rl, setRl] = useState({ match: '', category: 'Food' });
  const [rp, setRp] = useState({ note: '', amount: null as number | null, kind: 'out' as 'in' | 'out', category: 'Rent', day: 1 as number | null });
  const [msg, setMsg] = useState<string | null>(null);
  const bal = balances(accounts, txns, transfers);
  const ym = today().slice(0, 7);
  const due = repeats.flatMap((r) => dueMonths(r, today(), r.done.length ? r.done[0] : ym).map((m) => ({ r, m })));
  const dups = duplicates(txns);
  const addDue = () => {
    const made = due.map(({ r, m }) => repeatTxn(r, m, newId()));
    setTxns([...txns, ...made]);
    setRepeats(repeats.map((r) => ({ ...r, done: [...r.done, ...due.filter((x) => x.r.id === r.id).map((x) => x.m)] })));
    setMsg(`Added ${made.length} repeating entr${made.length === 1 ? 'y' : 'ies'} to the log.`);
  };
  const tOk = validTransfer({ ...tr, amount: tr.amount ?? 0 });
  return (
    <div className="stack">
      {msg && <Callout tone="success">{msg}</Callout>}
      <Card title="Accounts" subtitle="Cash, bank, card or wallet. Pick one when adding an entry to see each balance.">
        {bal.length > 0 && <div className="table-wrap"><table className="table"><thead><tr><th>Account</th><th className="num">Balance now</th><th /></tr></thead>
          <tbody>{bal.map((b) => <tr key={b.id}><td>{b.name}</td><td className="num">{fmt(b.balance)}</td><td><button className="btn sm ghost" aria-label={`Remove account ${b.name}`} onClick={() => setAccounts(accounts.filter((x) => x.id !== b.id))}><Trash2 size={14} aria-hidden="true" /></button></td></tr>)}</tbody></table></div>}
        {accounts.length > 0 && unassigned(txns, accounts) > 0 && <p className="faint" style={{ fontSize: 13 }}>{unassigned(txns, accounts)} entries have no account and are not in these balances.</p>}
        <div className="grid cols-3 mt">
          <Field label="Account name"><input className="input" aria-label="Account name" value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} placeholder="e.g. Cash" /></Field>
          <NumberField label="Starting balance" value={a.opening} onChange={(v) => setA({ ...a, opening: v })} />
        </div>
        <button className="btn mt" disabled={!a.name.trim()} onClick={() => { setAccounts([...accounts, { id: newId(), name: a.name.trim(), opening: a.opening ?? 0 }]); setA({ name: '', opening: null }); }}><Plus size={14} aria-hidden="true" /> Add account</button>
      </Card>
      {accounts.length >= 2 && (
        <Card title="Move money between accounts" subtitle="A transfer is not spending or income, so it does not change your month summary.">
          <div className="grid cols-3">
            <Field label="From"><select className="input" aria-label="Transfer from" value={tr.from} onChange={(e) => setTr({ ...tr, from: e.target.value })}><option value="">Pick</option>{accounts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            <Field label="To"><select className="input" aria-label="Transfer to" value={tr.to} onChange={(e) => setTr({ ...tr, to: e.target.value })}><option value="">Pick</option>{accounts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
            <NumberField label="Transfer amount" value={tr.amount} min={0} onChange={(v) => setTr({ ...tr, amount: v })} />
            <Field label="Transfer date"><input className="input" type="date" aria-label="Transfer date" value={tr.date} onChange={(e) => setTr({ ...tr, date: e.target.value })} /></Field>
          </div>
          <button className="btn mt" disabled={!tOk} onClick={() => { setTransfers([...transfers, { id: newId(), ...tr, amount: tr.amount! }]); setTr({ ...tr, amount: null }); setMsg('Transfer saved.'); }}>Save transfer</button>
          {transfers.length > 0 && <ul style={{ fontSize: 13, marginBottom: 0 }}>{[...transfers].reverse().slice(0, 5).map((x) => <li key={x.id}>{x.date}: {fmt(x.amount)} from {accounts.find((y) => y.id === x.from)?.name ?? '?'} to {accounts.find((y) => y.id === x.to)?.name ?? '?'} <button className="btn sm ghost" aria-label="Remove transfer" onClick={() => setTransfers(transfers.filter((y) => y.id !== x.id))}><Trash2 size={12} aria-hidden="true" /></button></li>)}</ul>}
        </Card>)}
      <Card title="Category rules" subtitle="When a note contains these words, use this category. Rules are checked before the automatic guess.">
        {rules.length > 0 && <ul style={{ fontSize: 14 }}>{rules.map((r, i) => <li key={i}>“{r.match}” → {r.category} <button className="btn sm ghost" aria-label={`Remove rule ${r.match}`} onClick={() => setRules(rules.filter((_, j) => j !== i))}><Trash2 size={12} aria-hidden="true" /></button></li>)}</ul>}
        <div className="grid cols-3">
          <Field label="Note contains"><input className="input" aria-label="Note contains" value={rl.match} onChange={(e) => setRl({ ...rl, match: e.target.value })} placeholder="e.g. swiggy" /></Field>
          <Field label="Use category"><select className="input" aria-label="Use category" value={rl.category} onChange={(e) => setRl({ ...rl, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <div className="row mt" style={{ gap: 8 }}>
          <button className="btn" disabled={!rl.match.trim()} onClick={() => { setRules([...rules, { match: rl.match.trim(), category: rl.category }]); setRl({ ...rl, match: '' }); }}>Add rule</button>
          <button className="btn" disabled={rules.length === 0} onClick={() => { const r = applyRules(txns, rules); setTxns(r.txns); setMsg(`Rules changed the category of ${r.changed} entr${r.changed === 1 ? 'y' : 'ies'}.`); }}>Apply rules to past entries</button>
        </div>
      </Card>
      <Card title="Repeating entries" subtitle="Salary, rent or fees that happen every month. Add the ones that are due with one tap.">
        {repeats.length > 0 && <ul style={{ fontSize: 14 }}>{repeats.map((r) => <li key={r.id}><RepeatIcon size={12} aria-hidden="true" /> {r.note}: {r.kind === 'in' ? '+' : '−'}{fmt(r.amount)} on day {r.day} <button className="btn sm ghost" aria-label={`Remove repeating ${r.note}`} onClick={() => setRepeats(repeats.filter((x) => x.id !== r.id))}><Trash2 size={12} aria-hidden="true" /></button></li>)}</ul>}
        {due.length > 0 && <Callout tone="info">{due.length} due: {due.map((x) => `${x.r.note} (${x.m})`).join(', ')}. <button className="btn sm primary" onClick={addDue}>Add them now</button> <button className="btn sm ghost" onClick={() => setRepeats(repeats.map((r) => ({ ...r, done: [...r.done, ...due.filter((x) => x.r.id === r.id).map((x) => x.m)] })))}>Skip</button></Callout>}
        <div className="grid cols-3 mt">
          <Field label="Repeating note"><input className="input" aria-label="Repeating note" value={rp.note} onChange={(e) => setRp({ ...rp, note: e.target.value })} placeholder="e.g. Rent" /></Field>
          <NumberField label="Repeating amount" value={rp.amount} min={0} onChange={(v) => setRp({ ...rp, amount: v })} />
          <Field label="Repeating type"><select className="input" aria-label="Repeating type" value={rp.kind} onChange={(e) => setRp({ ...rp, kind: e.target.value as 'in' | 'out' })}><option value="out">Money out</option><option value="in">Money in</option></select></Field>
          <Field label="Repeating category"><select className="input" aria-label="Repeating category" value={rp.category} onChange={(e) => setRp({ ...rp, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <NumberField label="Day of the month" value={rp.day} min={1} onChange={(v) => setRp({ ...rp, day: v })} />
        </div>
        <button className="btn mt" disabled={!rp.note.trim() || !(rp.amount && rp.amount > 0) || !(rp.day && rp.day >= 1 && rp.day <= 31)} onClick={() => {
          setRepeats([...repeats, { id: newId(), note: rp.note.trim(), amount: rp.amount!, kind: rp.kind, category: rp.category, day: Math.round(rp.day!), done: [prevMonth(ym)] }]);
          setRp({ ...rp, note: '', amount: null });
        }}><Plus size={14} aria-hidden="true" /> Add repeating entry</button>
      </Card>
      <Card title="Possible duplicates" subtitle="Same amount and note within two days. Delete the extra one if it was typed twice." flush>
        {dups.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>None found.</p> : (
          <ul style={{ margin: 0, padding: '8px 16px', listStyle: 'none' }}>{dups.map(([x, y]) => (
            <li key={x.id + y.id} style={{ padding: '6px 0', fontSize: 14 }}>{x.note || x.category} · {fmt(x.amount)} on {x.date} and {y.date} <button className="btn sm" aria-label={`Delete duplicate ${y.note || y.category} on ${y.date}`} onClick={() => setTxns(txns.filter((t) => t.id !== y.id))}>Delete the second</button></li>))}</ul>)}
      </Card>
    </div>
  );
}
const prevMonth = (ym: string) => { const [y, m] = ym.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
