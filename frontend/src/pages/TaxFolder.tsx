import { Copy, Download, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { downloadFile, fmtMoney } from '../lib/format';
import {
  CATEGORIES, DEFAULT_CHECKLIST, DEFAULT_SCHEDULE, byCategory, compareYears, copyLimits, instalmentPlan, limitsFor, type Limits, countedTotal, inYear, missingReceipts, receiptCoverage, summaryText, toCsv, total, validDate, yearLabel, yearOf, yearsPresent, type Item,
} from '../lib/taxFolder';
import { taxCandidates } from '../lib/links';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { TaxExtras } from '../components/TaxInvestExtras';
import { usePersisted } from '../lib/usePersisted';
import { TaxTools } from '../components/TaxTools';
import { localToday } from '../lib/localDate';

const today = () => localToday();
const id = () => Math.random().toString(36).slice(2, 10);
const STARTS: { m: number; label: string }[] = [{ m: 4, label: 'April to March' }, { m: 1, label: 'January to December' }, { m: 7, label: 'July to June' }, { m: 10, label: 'October to September' }];

/** Tax-related spending for the year, with receipts ticked off and limits you type. Hand the list to your accountant at year end. */
export function TaxFolder() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 2);
  const [items, setItems] = usePersisted<Item[]>('taxfolder.items', []);
  const [legacyLimits] = usePersisted<Limits>('taxfolder.limits', {});
  const [limitsByYear, setLimitsByYear] = usePersisted<Record<string, Limits>>('taxfolder.limitsByYear', {});
  const [notes, setNotes] = usePersisted<Record<string, string>>('taxfolder.notes', {});
  const [checks, setChecks] = usePersisted<Record<string, string[]>>('taxfolder.checklist', {});
  const [tax, setTax] = usePersisted<{ total: number | null; paid: number | null }>('taxfolder.instalments', { total: null, paid: null });
  const [startMonth, setStartMonth] = usePersisted<number>('taxfolder.startMonth', 4);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [f, setF] = useState({ date: today(), category: CATEGORIES[0] as string, amount: null as number | null, note: '', receipt: true });
  const [pick, setPick] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const thisYear = yearOf(today(), startMonth);
  const years = [...new Set([thisYear, ...yearsPresent(items, startMonth)])].sort((a, b) => b - a);
  const year = pick !== null && years.includes(pick) ? pick : thisYear;
  const label = yearLabel(year, startMonth);
  const mine = inYear(items, year, startMonth).sort((a, b) => b.date.localeCompare(a.date));
  const limits = limitsFor(limitsByYear, year, legacyLimits);
  const setLimits = (l: Limits) => setLimitsByYear({ ...limitsByYear, [String(year)]: l });
  const rows = byCategory(mine, limits);
  const lastYear = inYear(items, year - 1, startMonth);
  const cmp = compareYears(mine, lastYear);
  const ticked = checks[String(year)] ?? [];
  const plan = (tax.total ?? 0) > 0 ? instalmentPlan(tax.total!, tax.paid ?? 0, DEFAULT_SCHEDULE, year, startMonth) : [];
  const noteKey = (c: string) => `${year}:${c}`;
  const missing = missingReceipts(mine);
  const valid = (f.amount ?? 0) > 0 && validDate(f.date);

  const add = () => {
    if (!valid) return;
    setItems([...items, { id: id(), date: f.date, category: f.category, amount: f.amount!, note: f.note.trim(), receipt: f.receipt }]);
    setF({ ...f, amount: null, note: '' });
    setMsg(null);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(summaryText(mine, label, fmt, limits)); setMsg('Copied. Paste it into an email to your accountant.'); }
    catch { setMsg('Could not copy automatically. Download the CSV instead.'); }
  };

  return (
    <div className="page">
      <PageHeader title="Tax folder" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Keep a year-end list of insurance, medical, donations and other spending you may claim. Tick off receipts and type in any limit that applies to you." />
      <Callout tone="info">This is a notebook, not tax advice. It does not know which items qualify or what the limits are. Type limits from your own tax guidance or accountant.</Callout>

      <div className="grid cols-3 mt">
        <Kpi label={`Total for ${label}`} value={fmt(total(mine))} hint={`${mine.length} entr${mine.length === 1 ? 'y' : 'ies'}`} />
        <Kpi label="Counted within your limits" value={fmt(countedTotal(rows))} hint="Capped categories count up to the limit you typed." />
        <Kpi label="Receipts kept" value={`${receiptCoverage(mine)}%`} hint={missing.length ? `${missing.length} without a receipt` : 'Nothing missing'} deltaTone={missing.length ? 'neg' : 'pos'} />
      </div>

      <Card title="Year">
        <div className="grid cols-2">
          <Field label="Tax year"><select className="input" aria-label="Tax year" value={year} onChange={(e) => setPick(+e.target.value)}>{years.map((y) => <option key={y} value={y}>{yearLabel(y, startMonth)}</option>)}</select></Field>
          <Field label="Your year runs"><select className="input" aria-label="Year runs" value={startMonth} onChange={(e) => { setStartMonth(+e.target.value); setPick(null); }}>{STARTS.map((s) => <option key={s.m} value={s.m}>{s.label}</option>)}</select></Field>
        </div>
      </Card>

      <Card title="Add an entry">
        <div className="grid cols-3">
          <Field label="Date"><input className="input" type="date" aria-label="Entry date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Type"><select className="input" aria-label="Entry type" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <NumberField label="Amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />
        </div>
        <Field label="Note (optional)"><input className="input" aria-label="Entry note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
        <label className="row mt" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" checked={f.receipt} onChange={(e) => setF({ ...f, receipt: e.target.checked })} /> I have the receipt or proof</label>
        <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> Add entry</button>
      </Card>

      {(() => {
        const found = taxCandidates(txns, items, year, startMonth);
        return found.length === 0 ? null : (
          <Card title="Found in your Money log" subtitle={`${found.length} entr${found.length === 1 ? 'y looks' : 'ies look'} like insurance, medical, education, rent or donations in ${label}. Check them before adding; receipts start as missing.`}
            actions={<button className="btn sm primary" onClick={() => { setItems([...items, ...found]); setMsg(`Added ${found.length} from Money log. Tick the receipts you have.`); }}>Add all to folder</button>}>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{found.slice(0, 8).map((x) => <li key={x.id}>{x.date} · {x.category} · {fmt(x.amount)}{x.note ? ` · ${x.note}` : ''}</li>)}</ul>
            {found.length > 8 && <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>and {found.length - 8} more</p>}
          </Card>);
      })()}
      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}

      <Card title={`By type, ${label}`} subtitle="Type a limit to see how much room is left. Leave it empty for no limit. Limits are kept for each year." flush
        actions={<button className="btn sm" onClick={() => { setLimitsByYear(copyLimits(limitsByYear, year - 1, year, legacyLimits)); setMsg(`Copied limits from ${yearLabel(year - 1, startMonth)} where this year had none.`); }}>Copy last year's limits</button>}>
        <div className="table-wrap"><table className="table"><thead><tr><th>Type</th><th className="num">Total</th><th className="num">Your limit</th><th className="num">Left / over</th><th>Note for accountant</th></tr></thead>
          <tbody>{CATEGORIES.map((c) => {
            const r = rows.find((x) => x.category === c);
            return (
              <tr key={c}>
                <td>{c}{r && r.noReceipt > 0 && <div className="faint" style={{ fontSize: 12 }}>{r.noReceipt} without receipt</div>}</td>
                <td className="num">{fmt(r?.total ?? 0)}</td>
                <td className="num"><NumberField label="" ariaLabel={`Limit for ${c}`} compact value={limits[c] ?? null} min={0} onChange={(v) => setLimits({ ...limits, [c]: v })} /></td>
                <td className="num">{r?.limit == null ? <span className="faint">No limit</span> : r.over > 0 ? <Badge tone="neg">{fmt(r.over)} over</Badge> : <Badge tone="pos">{fmt(r.room ?? 0)} left</Badge>}</td>
                <td><input className="input" aria-label={`Note for ${c}`} value={notes[noteKey(c)] ?? ''} onChange={(e) => setNotes({ ...notes, [noteKey(c)]: e.target.value })} style={{ minWidth: 140 }} /></td>
              </tr>);
          })}</tbody></table></div>
      </Card>

      <Card title="Entries" flush actions={
        <div className="row" style={{ gap: 8 }}>
          <button className="btn sm" disabled={mine.length === 0} onClick={copy}><Copy size={14} aria-hidden="true" /> Copy summary</button>
          <button className="btn sm" disabled={mine.length === 0} onClick={() => downloadFile(`finlight-tax-folder-${label}.csv`, toCsv(mine))}><Download size={14} aria-hidden="true" /> CSV</button>
        </div>}>
        {mine.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>No entries for {label} yet.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>Type</th><th>Receipt</th><th className="num">Amount</th><th /></tr></thead>
            <tbody>{mine.map((i) => (
              <tr key={i.id}>
                <td>{i.date}</td>
                <td>{i.category}{i.note && <div className="faint" style={{ fontSize: 12 }}>{i.note}</div>}</td>
                <td><label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" aria-label={`Receipt kept for ${i.category} on ${i.date}`} checked={i.receipt} onChange={(e) => setItems(items.map((x) => (x.id === i.id ? { ...x, receipt: e.target.checked } : x)))} /> {i.receipt ? 'Kept' : 'Missing'}</label></td>
                <td className="num">{fmt(i.amount)}</td>
                <td><button className="btn sm ghost" aria-label={`Delete ${i.category} entry on ${i.date}`} onClick={() => setItems(items.filter((x) => x.id !== i.id))}><Trash2 size={14} aria-hidden="true" /></button></td>
              </tr>))}</tbody></table></div>)}
      </Card>
      <div className="grid cols-2">
        <Card title="Paying tax in instalments" subtitle="Type the tax you expect for the year. Dates and shares follow a common schedule (15%, 45%, 75%, 100%); check yours with your accountant.">
          <div className="grid cols-2">
            <NumberField label="Tax expected for the year" value={tax.total} min={0} onChange={(v) => setTax({ ...tax, total: v })} />
            <NumberField label="Already paid" value={tax.paid} min={0} onChange={(v) => setTax({ ...tax, paid: v })} />
          </div>
          {plan.length > 0 && (
            <div className="table-wrap mt"><table className="table"><thead><tr><th>Pay by</th><th className="num">Total by then</th><th className="num">Pay now</th></tr></thead>
              <tbody>{plan.map((p) => <tr key={p.date}><td>{p.date}</td><td className="num">{fmt(p.dueBy)} ({p.cumPct}%)</td><td className="num">{fmt(p.pay)}</td></tr>)}</tbody></table></div>)}
        </Card>
        <Card title={`Year-end checklist, ${label}`} subtitle={`${ticked.length} of ${DEFAULT_CHECKLIST.length} collected`}>
          {DEFAULT_CHECKLIST.map((c) => (
            <label key={c} className="row" style={{ gap: 8, fontSize: 14, padding: '4px 0' }}>
              <input type="checkbox" checked={ticked.includes(c)} onChange={(e) => setChecks({ ...checks, [String(year)]: e.target.checked ? [...ticked, c] : ticked.filter((x) => x !== c) })} /> {c}
            </label>))}
        </Card>
      </div>

      {lastYear.length > 0 && (
        <Card title={`Compared with ${yearLabel(year - 1, startMonth)}`} flush>
          <div className="table-wrap"><table className="table"><thead><tr><th>Type</th><th className="num">This year</th><th className="num">Last year</th><th className="num">Change</th></tr></thead>
            <tbody>{cmp.map((r) => <tr key={r.category}><td>{r.category}</td><td className="num">{fmt(r.now)}</td><td className="num">{fmt(r.before)}</td><td className="num">{r.change > 0 ? '+' : ''}{fmt(r.change)}</td></tr>)}</tbody></table></div>
        </Card>)}

      <TaxTools today={today()} fmt={(n) => fmtMoney(n, cur, 0)} fyStart={startMonth === 4 ? year : +today().slice(0, 4) - (+today().slice(5, 7) < 4 ? 1 : 0)} folderCsv={toCsv(mine)} yearLabel={label.replace(/\W+/g, '-')} />
      <TaxExtras />
      <p className="faint" style={{ fontSize: 12.5 }}>Receipts themselves are not stored here, only whether you have kept them. Keep the paper or photos somewhere safe. Use the backup page to keep a copy of this list.</p>
    </div>
  );
}
