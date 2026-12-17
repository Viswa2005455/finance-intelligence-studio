/** Choose the columns of any bank file, preview it, import it and undo it. Everything happens on this device. */
import { useState } from 'react';
import { Callout, Card } from './ui';
import type { Txn } from '../lib/ledger';
import { NO_COL, SAMPLE_CSV, guessMapping, headersOf, importMapped, undoImport, type Mapping } from '../lib/importMap';
import { downloadFile } from '../lib/format';
import { usePersisted } from '../lib/usePersisted';

export function ImportMapper({ txns, setTxns, newId }: { txns: Txn[]; setTxns: (t: Txn[]) => void; newId: () => string }) {
  const [text, setText] = useState('');
  const [skipTop, setSkipTop] = useState(0);
  const [m, setM] = useState<Mapping | null>(null);
  const [last, setLast] = usePersisted<string[]>('ledger.lastImport', []);
  const [msg, setMsg] = useState('');
  const { head, rows } = text ? headersOf(text, skipTop) : { head: [] as string[], rows: [] as string[][] };
  const map = m ?? (head.length ? guessMapping(head) : null);
  const preview = map ? importMapped(rows.slice(0, 200), map, txns, () => 'preview') : null;
  const load = async (f: File | undefined) => { if (!f) return; if (f.size > 10_000_000) { setMsg('That file is too large.'); return; } setText(await f.text()); setM(null); setSkipTop(0); setMsg(''); };
  const col = (label: string, key: 'date' | 'amount' | 'debit' | 'credit' | 'note') => (
    <label className="field"><span className="label">{label}</span>
      <select className="input" aria-label={`Column for ${label}`} value={map ? map[key] : NO_COL} onChange={(e) => map && setM({ ...map, [key]: +e.target.value })}>
        <option value={NO_COL}>(none)</option>{head.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
      </select></label>);
  const doImport = () => { if (!map) return; const r = importMapped(rows, map, txns, newId); setTxns([...txns, ...r.txns]); setLast(r.txns.map((t) => t.id)); setMsg(`Added ${r.txns.length} entries. ${r.duplicates} were already here. ${r.skipped.length} rows could not be read${r.skipped.length ? ` (first: row ${r.skipped[0].row}, ${r.skipped[0].why})` : ''}.`); setText(''); setM(null); };
  return (
    <Card title="Import with column mapping" subtitle="For bank files the simple import cannot read. Pick which column is which, check the preview, then import.">
      <input type="file" accept=".csv,text/csv" aria-label="Bank file to map" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ''; }} />
      <button className="btn sm ghost" onClick={() => downloadFile('sample-bank-file.csv', SAMPLE_CSV)}>Download a sample file</button>
      {map && <>
        <div className="grid cols-3 mt">{col('date', 'date')}{col('amount (one column, negative is money out)', 'amount')}{col('debit (money out)', 'debit')}{col('credit (money in)', 'credit')}{col('description', 'note')}
          <label className="field"><span className="label">Rows to skip at the top</span><input className="input" type="number" min={0} max={30} aria-label="Rows to skip" value={skipTop} onChange={(e) => { setSkipTop(Math.max(0, +e.target.value || 0)); setM(null); }} /></label></div>
        <label className="row mt" style={{ gap: 8, fontSize: 13 }}><input type="checkbox" checked={map.flip} onChange={(e) => setM({ ...map, flip: e.target.checked })} /> Reverse money in and out (some cards list spending as positive)</label>
        {preview && <p className="mt">Preview of the first 200 rows: <strong>{preview.txns.length}</strong> would be added, {preview.duplicates} already here, {preview.skipped.length} cannot be read.</p>}
        {preview && preview.txns.length > 0 && <table className="table mt" aria-label="Import preview"><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Note</th></tr></thead><tbody>{preview.txns.slice(0, 5).map((t, i) => <tr key={i}><td>{t.date}</td><td>{t.kind === 'in' ? 'In' : 'Out'}</td><td className="num">{t.amount.toFixed(2)}</td><td>{t.note}</td></tr>)}</tbody></table>}
        <button className="btn primary mt" disabled={!preview || rows.length === 0} onClick={doImport}>Import this file</button>
      </>}
      {msg && <div className="mt"><Callout tone="info">{msg}</Callout></div>}
      {last.length > 0 && <div className="mt"><button className="btn sm" onClick={() => { setTxns(undoImport(txns, last)); setMsg(`Took back ${last.length} entries.`); setLast([]); }}>Undo the last import ({last.length} entries)</button></div>}
    </Card>
  );
}
