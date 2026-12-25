/** What is stored on this device, safety snapshots, and clearing very old entries. */
import { localStamp } from '../lib/localDate';
import { useState } from 'react';
import { Callout, Card } from './ui';
import { listKeys, listSnapshots, prettyBytes, restoreSnapshot, splitOld, takeSnapshot } from '../lib/storageTools';
import type { Txn } from '../lib/ledger';

export function StorageTools() {
  const [tick, setTick] = useState(0);
  const [msg, setMsg] = useState('');
  const [years, setYears] = useState(7);
  void tick;
  const now = localStamp();
  const keys = listKeys(localStorage), snaps = listSnapshots(localStorage);
  const total = keys.reduce((s, k) => s + k.bytes, 0);
  const txns: Txn[] = (() => { try { return JSON.parse(localStorage.getItem('fis.ledger.txns') ?? '[]'); } catch { return []; } })();
  const { old } = splitOld(txns, now.slice(0, 10), years);
  const refresh = () => setTick((t) => t + 1);
  return (
    <Card title="What is stored here" subtitle="Everything below lives only in this browser on this device.">
      <p style={{ marginTop: 0 }}>{keys.length} items, about <strong>{prettyBytes(total)}</strong>.</p>
      <details><summary>Show every item and its size</summary>
        <table className="table mt" aria-label="Stored items"><thead><tr><th>Item</th><th>Size</th></tr></thead><tbody>{keys.map((k) => <tr key={k.key}><td>{k.key.replace(/^fis\./, '')}</td><td className="num">{prettyBytes(k.bytes)}</td></tr>)}</tbody></table>
      </details>
      <h3 style={{ fontSize: 16 }}>Safety snapshots</h3>
      <p className="faint" style={{ marginTop: 0 }}>A snapshot is a copy kept on this device. It does not replace a backup file, because clearing the browser removes both. The newest 3 are kept.</p>
      <button className="btn sm" onClick={() => { takeSnapshot(localStorage, 'Manual snapshot', now); setMsg('Snapshot saved.'); refresh(); }}>Take a snapshot now</button>
      {snaps.length > 0 && <ul style={{ paddingLeft: 18 }}>{snaps.map((s) => <li key={s.key}>{s.when.replace('T', ' ')} — {s.label} <button className="btn sm ghost" aria-label={`Restore snapshot ${s.when}`} onClick={() => { if (window.confirm('Put every tool back to this snapshot? A new snapshot of the current data is taken first.')) { const n = restoreSnapshot(localStorage, s.key, now); setMsg(`Restored ${n} items. Reload the page to see them.`); refresh(); } }}>Restore</button></li>)}</ul>}
      <h3 style={{ fontSize: 16 }}>Remove very old entries</h3>
      <label className="row" style={{ gap: 8, fontSize: 13 }}>Older than <input className="input compact" style={{ width: 70 }} type="number" min={1} max={50} aria-label="Years" value={years} onChange={(e) => setYears(Math.max(1, +e.target.value || 1))} /> years: <strong>{old.length}</strong> entries</label>
      <button className="btn sm danger" disabled={old.length === 0} onClick={() => { if (window.confirm(`Remove ${old.length} entries older than ${years} years? A snapshot is taken first.`)) { takeSnapshot(localStorage, 'Before removing old entries', now); const keep = splitOld(txns, now.slice(0, 10), years).keep; localStorage.setItem('fis.ledger.txns', JSON.stringify(keep)); setMsg(`Removed ${old.length} entries. Reload the page to see the change.`); refresh(); } }}>Remove them</button>
      {msg && <div className="mt"><Callout tone="info">{msg}</Callout></div>}
    </Card>
  );
}
