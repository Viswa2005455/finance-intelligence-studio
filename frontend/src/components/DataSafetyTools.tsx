/** Extra safety tools for the My data page: weekly backup reminder, storage meter, health check, one-tool wipe and restore, readable exports. */
import { Download, HeartPulse, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { zip } from '../lib/taxMore';
import { backupDue, csvFiles, groupOf, healthCheck, repair, restoreGroups, restorePreview, storageLevel, wipeGroup, type Problem } from '../lib/dataSafety';
import { Link } from 'react-router-dom';
import { dataScan, type Note } from '../lib/dataScan';
import { appKeys, buildBackup, parseBackup, summarize, type Backup } from '../lib/deviceData';
import { downloadFile } from '../lib/format';
import { Callout, Card, Field } from './ui';
import { localToday } from '../lib/localDate';

const today = () => localToday();

export function DataSafetyTools({ onChange }: { onChange: () => void }) {
  const sum = summarize(localStorage);
  const lvl = storageLevel(sum.bytes);
  const [last, setLast] = useState<string | null>(() => { try { return JSON.parse(localStorage.getItem('fis.backup.last') ?? 'null'); } catch { return null; } });
  const [problems, setProblems] = useState<Problem[] | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [tool, setTool] = useState('');
  const [typed, setTyped] = useState('');
  const [bk, setBk] = useState<Backup | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const groups = [...new Set(appKeys(localStorage).map(groupOf))].sort();

  const markBackup = () => { const d = today(); localStorage.setItem('fis.backup.last', JSON.stringify(d)); setLast(d); };
  const quickBackup = () => { downloadFile(`finlight-backup-${today()}.json`, JSON.stringify(buildBackup(localStorage)), 'application/json'); markBackup(); setMsg('Backup saved to your Downloads folder.'); };
  const exportAll = () => {
    const files = [{ name: 'everything.json', text: JSON.stringify(Object.fromEntries(appKeys(localStorage).map((k) => { try { return [k.slice(4), JSON.parse(localStorage.getItem(k) ?? 'null')]; } catch { return [k.slice(4), null]; } })), null, 2) }, ...csvFiles(localStorage)];
    const bytes = zip(files);
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `finlight-readable-${today()}.zip` });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg(`Saved a zip with one JSON file and ${files.length - 1} spreadsheets (CSV).`);
  };
  const pick = async (f: File | undefined) => {
    setBk(null); setPicked([]); if (!f) return;
    try { const p = parseBackup(await f.text()); if (p.kind === 'plain') setBk(p.backup); else setMsg('Encrypted backups: restore them in full above first.'); } catch { setMsg('That is not a Finlight backup.'); }
  };
  const prev = bk ? restorePreview(bk, localStorage, 'merge') : null;

  return (
    <>
      {backupDue(last, today()) && sum.items > 0 && <Callout tone="warn" title="Time for a backup">{last ? `Your last backup was on ${last}.` : 'You have not made a backup yet.'} Your figures live only in this browser. <button className="btn sm primary" onClick={quickBackup}><Download size={14} aria-hidden="true" /> Back up now</button></Callout>}
      {msg && <Callout tone="success">{msg}</Callout>}
      <Card title="Safety checks" subtitle="Storage, health and exports for the figures kept on this device" actions={<HeartPulse size={17} className="faint" aria-hidden="true" />}>
        <p style={{ margin: '0 0 6px' }}>Storage used: <strong>{Math.round(sum.bytes / 1024)} KB</strong> of about 9,700 KB ({lvl.pct}%).</p>
        <div role="progressbar" aria-label="Storage used" aria-valuenow={lvl.pct} aria-valuemin={0} aria-valuemax={100} style={{ height: 8, borderRadius: 4, background: 'var(--border, #e5e7eb)', overflow: 'hidden', maxWidth: 360 }}><div style={{ width: `${Math.min(100, lvl.pct)}%`, height: '100%', background: lvl.level === 'ok' ? '#16a34a' : lvl.level === 'high' ? '#d97706' : '#dc2626' }} /></div>
        {lvl.level !== 'ok' && <Callout tone="warn">The browser is getting full. Download a backup, then remove pictures or old data you no longer need.</Callout>}
        <div className="row mt" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => { setProblems(healthCheck(localStorage)); setNotes(dataScan(localStorage, today())); }}>Run a health check</button>
          <button className="btn" onClick={exportAll} disabled={sum.items === 0}><Download size={14} aria-hidden="true" /> Export everything readable (zip)</button>
          <button className="btn" onClick={quickBackup} disabled={sum.items === 0}>Quick backup</button>
        </div>
        {problems && (problems.length === 0 ? <p className="mt" style={{ marginBottom: 0 }}>Health check passed. Every entry has a valid date and amount.</p> : (
          <div className="mt"><Callout tone="warn">{problems.length} entr{problems.length === 1 ? 'y' : 'ies'} cannot be used.</Callout>
            <ul style={{ fontSize: 13 }}>{problems.slice(0, 12).map((p, i) => <li key={i}>{p.key.slice(4)}{p.index !== null ? ` #${p.index + 1}` : ''}: {p.what}</li>)}</ul>
            <button className="btn" onClick={() => { const n = repair(localStorage, problems); setProblems(null); setMsg(`Removed ${n} unusable entries. Reload to see the change.`); onChange(); }}>Remove the unusable entries</button></div>))}
        {problems && notes.length > 0 && <div className="mt"><strong>Worth a look</strong><ul style={{ fontSize: 13 }}>{notes.map((n) => <li key={n.what}>{n.what}. <Link to={n.page}>Open</Link></li>)}</ul><p className="faint" style={{ margin: 0 }}>Nothing here is changed for you.</p></div>}
      </Card>
      <Card title="One tool at a time" subtitle="Restore or clear a single tool without touching the rest">
        <input ref={file} type="file" accept="application/json,.json" aria-label="Single tool restore file" onChange={(e) => void pick(e.target.files?.[0])} />
        {bk && prev && <div className="mt">
          <p style={{ margin: '0 0 6px', fontSize: 14 }}>Backup of {bk.createdAt.slice(0, 10)}: {prev.counts.new} new, {prev.counts.changed} would change, {prev.counts.same} the same. Choose what to restore:</p>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>{prev.groups.map((g) => <label key={g} className="row" style={{ gap: 4 }}><input type="checkbox" checked={picked.includes(g)} onChange={() => setPicked(picked.includes(g) ? picked.filter((x) => x !== g) : [...picked, g])} /> {g}</label>)}</div>
          <button className="btn primary mt" disabled={!picked.length} onClick={() => { const r = restoreGroups(bk, localStorage, picked); setMsg(`Restored ${r.written} entries for ${picked.join(', ')}. Reload to see them.`); setBk(null); onChange(); }}>Restore only the chosen tools</button>
        </div>}
        <div className="grid cols-2 mt">
          <Field label="Clear one tool's data"><select className="input" aria-label="Tool to clear" value={tool} onChange={(e) => { setTool(e.target.value); setTyped(''); }}><option value="">Choose a tool</option>{groups.map((g) => <option key={g}>{g}</option>)}</select></Field>
          {tool && <Field label={`Type ${tool} to confirm`}><input className="input" aria-label="Type the tool name to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>}
        </div>
        {tool && <button className="btn danger mt" disabled={typed !== tool} onClick={() => { const n = wipeGroup(localStorage, tool); setMsg(`Cleared ${n} entries of ${tool}.`); setTool(''); setTyped(''); onChange(); }}><Trash2 size={14} aria-hidden="true" /> Clear {tool}</button>}
      </Card>
    </>
  );
}
