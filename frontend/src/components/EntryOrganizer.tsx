import { addToBin, type Binned } from '../lib/bin';
import { useMemo, useState } from 'react';
import { Callout, Card, Field, NumberField } from './ui';
import { fmtMoney } from '../lib/format';
import { bulkCategory, bulkDelete, bulkTag, findTxns, groupTxns, mergeCategories, needsSorting, similarCategories, type Find } from '../lib/entryTools';
import { CATEGORIES, type Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();

/** Find entries by words, amount or date; group by day or month; change many at once; merge look-alike categories. */
export function EntryOrganizer() {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [f, setF] = useState<Find>({});
  const [by, setBy] = useState<'none' | 'day' | 'month'>('none');
  const [sel, setSel] = useState<string[]>([]);
  const [cat, setCat] = useState(CATEGORIES[0]); const [tag, setTag] = useState('');
  const [bin, setBin] = usePersisted<Binned[]>('bin.txns', []);
  const [undo, setUndo] = useState<Txn[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  // Results show only once you ask for something, so this card does not repeat the whole log.
  const asked = by !== 'none' || Object.values(f).some((v) => v !== undefined && v !== '');
  const hits = useMemo(() => (asked ? findTxns(txns, f).slice(0, 200) : []), [txns, f, asked]);
  const groups = by === 'none' ? [] : groupTxns(hits, by);
  const sorting = needsSorting(txns, today());
  const similar = similarCategories([...new Set(txns.map((t) => t.category))]);
  const apply = (next: Txn[], text: string) => { setUndo(txns); setTxns(next); setSel([]); setMsg(text); };
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const row = (t: Txn) => (
    <li key={t.id}><label className="row" style={{ gap: 8 }}><input type="checkbox" aria-label={`Choose ${t.note || t.category} on ${t.date}`} checked={sel.includes(t.id)} onChange={() => toggle(t.id)} />{t.date} · {t.category} · {t.note || 'no note'} · {t.kind === 'out' ? '-' : '+'}{fmt(t.amount)}</label></li>);

  return (
    <Card title="Find and tidy entries" subtitle="Search, group, and change many entries at once. You can undo the last change.">
      <div className="grid cols-2">
        <Field label="Words in the note"><input className="input" aria-label="Find words" value={f.q ?? ''} onChange={(e) => setF({ ...f, q: e.target.value })} /></Field>
        <Field label="Category"><select className="input" aria-label="Find category" value={f.category ?? ''} onChange={(e) => setF({ ...f, category: e.target.value || undefined })}><option value="">Any</option>{[...new Set(txns.map((t) => t.category))].map((c) => <option key={c}>{c}</option>)}</select></Field>
        <NumberField label="Amount at least" value={f.min ?? null} min={0} onChange={(v) => setF({ ...f, min: v ?? undefined })} />
        <NumberField label="Amount at most" value={f.max ?? null} min={0} onChange={(v) => setF({ ...f, max: v ?? undefined })} />
        <Field label="From date"><input className="input" type="date" aria-label="Find from date" value={f.from ?? ''} onChange={(e) => setF({ ...f, from: e.target.value || undefined })} /></Field>
        <Field label="To date"><input className="input" type="date" aria-label="Find to date" value={f.to ?? ''} onChange={(e) => setF({ ...f, to: e.target.value || undefined })} /></Field>
        <Field label="Group by"><select className="input" aria-label="Group entries by" value={by} onChange={(e) => setBy(e.target.value as typeof by)}><option value="none">No grouping</option><option value="day">Day</option><option value="month">Month</option></select></Field>
      </div>
      {!asked && <p className="faint">Type a word, pick a filter or a grouping to see entries here.</p>}
      {asked && <p role="status">{hits.length} entr{hits.length === 1 ? 'y' : 'ies'} found{txns.length > hits.length ? ` of ${txns.length}` : ''}.</p>}
      {by === 'none' ? <ul style={{ listStyle: 'none', padding: 0 }}>{hits.map(row)}</ul> : groups.map((g) => <div key={g.key}><strong>{g.key}</strong> <span className="faint">in {fmt(g.income)}, out {fmt(g.spending)}</span><ul style={{ listStyle: 'none', padding: 0 }}>{g.items.map(row)}</ul></div>)}
      {hits.length > 0 && <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button className="btn sm" onClick={() => setSel(sel.length === hits.length ? [] : hits.map((t) => t.id))}>{sel.length === hits.length ? 'Select none' : 'Select all found'}</button>
        <select className="input compact" aria-label="Change category to" value={cat} onChange={(e) => setCat(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="btn sm" disabled={!sel.length} onClick={() => apply(bulkCategory(txns, sel, cat), `Changed ${sel.length} to ${cat}.`)}>Set category ({sel.length})</button>
        <input className="input compact" aria-label="Tag to add" placeholder="#tag" value={tag} onChange={(e) => setTag(e.target.value)} />
        <button className="btn sm" disabled={!sel.length || !tag.trim()} onClick={() => apply(bulkTag(txns, sel, tag), `Tagged ${sel.length} entries.`)}>Add tag</button>
        <button className="btn sm ghost" disabled={!sel.length} onClick={() => { if (window.confirm(`Delete ${sel.length} entries? You can undo right after.`)) setBin(addToBin(bin, txns.filter((t) => sel.includes(t.id)), today())), apply(bulkDelete(txns, sel), `Deleted ${sel.length} entries.`); }}>Delete ({sel.length})</button>
      </div>}
      {undo && <button className="btn sm" onClick={() => { setTxns(undo); setUndo(null); setMsg('Undone.'); }}>Undo last change</button>}
      {msg && <p role="status">{msg}</p>}
      {sorting.length > 0 && <Callout tone="info">{sorting.length} entr{sorting.length === 1 ? 'y needs' : 'ies need'} a second look (for example no category or a very old date). Search "other" to find some.</Callout>}
      {similar.length > 0 && <div><strong>Categories that look alike</strong><ul>{similar.map(([a, b]) => <li key={`${a}|${b}`}>{a} and {b} <button className="btn sm" aria-label={`Merge ${a} into ${b}`} onClick={() => apply(mergeCategories(txns, a, b), `Merged ${a} into ${b}.`)}>Merge into {b}</button></li>)}</ul></div>}
    </Card>
  );
}
