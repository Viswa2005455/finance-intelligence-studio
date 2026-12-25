import { Download, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, PageHeader } from '../components/ui';
import { buildBackup, decryptBackup, encryptBackup, parseBackup, restoreBackup, strongEnough, summarize, wipe, type Backup, type Encrypted } from '../lib/deviceData';
import { downloadFile } from '../lib/format';
import { StorageTools } from '../components/StorageTools';
import { DataSafetyTools } from '../components/DataSafetyTools';
import { localToday } from '../lib/localDate';

const kb = (b: number) => (b < 1024 ? `${b} B` : `${(b / 1024).toFixed(1)} KB`);
const today = () => localToday();

/** Everything you type into the tools is kept only in this browser. This page backs it up, restores it and wipes it. */
export function DeviceData() {
  const [version, setVersion] = useState(0);
  const sum = summarize(localStorage);
  return (
    <div className="page" data-refresh={version}>
      <PageHeader title="My data on this device" badge={<Badge tone="accent">Private</Badge>}
        subtitle="Figures you type into the tools (budgets, plans, checklists, settings) stay in this browser and are never sent anywhere. Back them up, move them to another device, or wipe them here." />
      <div className="grid cols-3">
        <Kpi label="Saved entries" value={String(sum.items)} /><Kpi label="Tools with data" value={String(sum.groups.length)} /><Kpi label="Space used" value={kb(sum.bytes)} />
      </div>
      <div className="stack mt">
        <Backup onDone={() => setVersion((v) => v + 1)} count={sum.items} />
        <Restore onDone={() => setVersion((v) => v + 1)} />
        <StorageTools />
      <DataSafetyTools onChange={() => setVersion((v) => v + 1)} />
        <Wipe count={sum.items} onDone={() => setVersion((v) => v + 1)} />
        <Card title="What is kept, by tool" flush>
          {sum.groups.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Nothing is saved on this device yet.</p> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Tool</th><th className="num">Entries</th><th className="num">Size</th></tr></thead>
              <tbody>{sum.groups.map((g) => <tr key={g.name}><td>{g.name}</td><td className="num">{g.items}</td><td className="num">{kb(g.bytes)}</td></tr>)}</tbody></table></div>)}
        </Card>
        <Callout tone="info" title="Where each kind of data lives">
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li>Figures typed into the planning, borrowing, life, bookkeeping, analysis and growth tools: this browser only.</li>
            <li>Uploaded company files and saved models: your account on the server, deleted after the retention period in Settings. Export or delete those from Settings.</li>
            <li>Clearing your browser’s site data, or using a private window, removes the device data above. Make a backup first.</li>
          </ul>
        </Callout>
      </div>
    </div>
  );
}

function Backup({ onDone, count }: { onDone: () => void; count: number }) {
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const encrypt = pass.length > 0;
  const ok = !encrypt || (strongEnough(pass) && pass === again);
  const run = async () => {
    try {
      const b = buildBackup(localStorage);
      const out: Backup | Encrypted = encrypt ? await encryptBackup(b, pass) : b;
      downloadFile(`finlight-backup-${today()}${encrypt ? '-encrypted' : ''}.json`, JSON.stringify(out), 'application/json');
      setMsg({ tone: 'success', text: `Saved ${count} entries${encrypt ? ', encrypted with your passphrase' : ' without a passphrase'}.` });
      setPass(''); setAgain(''); onDone();
    } catch { setMsg({ tone: 'error', text: 'Could not make the backup.' }); }
  };
  return (
    <Card title="Back up" subtitle="Download one file with everything on this device" actions={<ShieldCheck size={17} className="faint" aria-hidden="true" />}>
      <div className="grid cols-2">
        <Field label="Passphrase (optional)" hint="At least 8 characters. Leave empty for an unencrypted file."><input className="input" type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} /></Field>
        <Field label="Repeat the passphrase"><input className="input" type="password" autoComplete="new-password" value={again} disabled={!encrypt} onChange={(e) => setAgain(e.target.value)} /></Field>
      </div>
      {encrypt && !strongEnough(pass) && <p className="faint" style={{ fontSize: 12.5 }}>Use at least 8 characters.</p>}
      {encrypt && strongEnough(pass) && pass !== again && <p className="faint" style={{ fontSize: 12.5 }}>The two passphrases do not match.</p>}
      {encrypt && <Callout tone="warn">If you forget this passphrase the backup cannot be opened. Nobody, including us, can recover it.</Callout>}
      <button className="btn primary mt" disabled={!ok || count === 0} onClick={run}><Download size={14} aria-hidden="true" /> Download backup</button>
      {msg && <div className="mt"><Callout tone={msg.tone === 'success' ? 'success' : 'error'}>{msg.text}</Callout></div>}
    </Card>
  );
}

function Restore({ onDone }: { onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  let kind: 'plain' | 'encrypted' | 'bad' | null = null;
  if (text !== null) { try { kind = parseBackup(text).kind; } catch { kind = 'bad'; } }
  const pick = async (f: File | undefined) => { setMsg(null); setPass(''); if (!f) return; if (f.size > 20_000_000) { setMsg({ tone: 'error', text: 'That file is too large to be a backup.' }); return; } setName(f.name); setText(await f.text()); };
  const run = async () => {
    try {
      const p = parseBackup(text ?? '');
      const b = p.kind === 'plain' ? p.backup : await decryptBackup(p.payload, pass);
      if (mode === 'replace' && !window.confirm('Replace everything on this device with the backup?')) return;
      const r = restoreBackup(b, localStorage, mode);
      setMsg({ tone: 'success', text: `Restored ${r.written} entries${r.skipped ? `, skipped ${r.skipped} that were not valid` : ''}. Reload the page to see them in the tools.` });
      setText(null); setName(''); setPass(''); onDone();
    } catch (e) { setMsg({ tone: 'error', text: e instanceof Error ? e.message : 'Could not restore.' }); }
  };
  return (
    <Card title="Restore" subtitle="Load a backup made on this or another device">
      <input ref={input} type="file" accept="application/json,.json" aria-label="Backup file" onChange={(e) => pick(e.target.files?.[0])} />
      {name && <p style={{ marginBottom: 0 }}>{name}: {kind === 'bad' ? <b>not a Finlight backup</b> : kind === 'encrypted' ? <b>encrypted, enter the passphrase</b> : <b>ready to restore</b>}</p>}
      {kind === 'encrypted' && <div className="mt"><Field label="Passphrase"><input className="input" type="password" autoComplete="off" value={pass} onChange={(e) => setPass(e.target.value)} /></Field></div>}
      {(kind === 'plain' || kind === 'encrypted') && (
        <div className="mt">
          <Field label="How to restore">
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value as 'merge' | 'replace')}>
              <option value="merge">Add to what is here (backup wins where both exist)</option><option value="replace">Replace everything here with the backup</option>
            </select>
          </Field>
          <button className="btn primary mt" disabled={kind === 'encrypted' && !pass} onClick={run}><Upload size={14} aria-hidden="true" /> Restore</button>
        </div>)}
      {msg && <div className="mt"><Callout tone={msg.tone === 'success' ? 'success' : 'error'}>{msg.text}</Callout></div>}
    </Card>
  );
}

function Wipe({ count, onDone }: { count: number; onDone: () => void }) {
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Card title="Wipe this device" subtitle="Removes every figure and preference saved here. You stay signed in, and nothing on the server changes.">
      <Field label="Type DELETE to confirm"><input className="input" aria-label="Type DELETE to confirm" value={typed} onChange={(e) => setTyped(e.target.value)} /></Field>
      <button className="btn danger mt" disabled={typed !== 'DELETE' || count === 0} onClick={() => { const n = wipe(localStorage); setMsg(`Removed ${n} entries. Reload the page to see the tools start fresh.`); setTyped(''); onDone(); }}>
        <Trash2 size={14} aria-hidden="true" /> Wipe everything on this device</button>
      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}
    </Card>
  );
}
