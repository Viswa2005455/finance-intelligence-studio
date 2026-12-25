/** Split shared costs between people with the fewest payments, and keep a list of where important papers are. */
import { useState } from 'react';
import { Card } from './ui';
import { PAPER_IDEAS, balances, expiring, missingNominee, settle, type Paper, type Share } from '../lib/settle';
import { fmtMoney } from '../lib/format';
import { usePersisted } from '../lib/usePersisted';
import { useSettings } from '../lib/settings';
import { localToday } from '../lib/localDate';

const id = () => Math.random().toString(36).slice(2, 9);
export function SharedCosts() {
  const cur = useSettings().settings.currency;
  const [people, setPeople] = usePersisted<string>('shared.people', 'Me, Friend');
  const [shares, setShares] = usePersisted<Share[]>('shared.costs', []);
  const [what, setWhat] = useState(''); const [payer, setPayer] = useState(''); const [amt, setAmt] = useState('');
  const names = people.split(',').map((x) => x.trim()).filter(Boolean);
  const bal = balances(shares), pay = settle(bal);
  const add = () => { const a = parseFloat(amt); const p = payer || names[0]; if (!what.trim() || !(a > 0) || !p) return; setShares([...shares, { id: id(), what: what.trim(), paidBy: p, amount: a, among: names }]); setWhat(''); setAmt(''); };
  return (
    <Card title="Shared costs" subtitle="Roommates, trips or family. Costs are split equally between everyone listed. Works on this device; to share, send a backup file.">
      <label className="field"><span className="label">People (separate with commas)</span><input className="input" aria-label="People sharing costs" value={people} onChange={(e) => setPeople(e.target.value)} /></label>
      <div className="row mt" style={{ gap: 8, flexWrap: 'wrap' }}>
        <input className="input" aria-label="Shared cost description" placeholder="What for" value={what} onChange={(e) => setWhat(e.target.value)} />
        <select className="input compact" aria-label="Who paid" value={payer || names[0] || ''} onChange={(e) => setPayer(e.target.value)}>{names.map((n) => <option key={n}>{n}</option>)}</select>
        <input className="input compact" aria-label="Shared cost amount" type="number" min={0} placeholder="Amount" value={amt} onChange={(e) => setAmt(e.target.value)} />
        <button className="btn sm" onClick={add}>Add cost</button>
      </div>
      {shares.length > 0 && <ul style={{ paddingLeft: 18 }}>{shares.map((s) => <li key={s.id}>{s.what}: {fmtMoney(s.amount, cur, 2)} paid by {s.paidBy} <button className="btn sm ghost" aria-label={`Delete ${s.what}`} onClick={() => setShares(shares.filter((x) => x.id !== s.id))}>Delete</button></li>)}</ul>}
      {pay.length === 0 ? <p className="faint">{shares.length ? 'Everyone is settled.' : 'No shared costs yet.'}</p> : <><strong>To settle up:</strong><ul style={{ paddingLeft: 18 }}>{pay.map((p, i) => <li key={i}>{p.from} pays {p.to} {fmtMoney(p.amount, cur, 2)}</li>)}</ul></>}
    </Card>
  );
}
export function PapersKept() {
  const [papers, setPapers] = usePersisted<Paper[]>('household.papers', []);
  const [name, setName] = useState('');
  const today = localToday();
  const soon = expiring(papers, today), noNom = missingNominee(papers);
  const upd = (pid: string, patch: Partial<Paper>) => setPapers(papers.map((p) => p.id === pid ? { ...p, ...patch } : p));
  return (
    <Card title="Important papers: where they are" subtitle="Write where each paper is kept, never the numbers on it. Family can find it when needed.">
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <input className="input" list="paper-ideas" aria-label="Paper name" placeholder="Will, insurance, passport…" value={name} onChange={(e) => setName(e.target.value)} />
        <datalist id="paper-ideas">{PAPER_IDEAS.map((p) => <option key={p} value={p} />)}</datalist>
        <button className="btn sm" onClick={() => { if (!name.trim()) return; setPapers([...papers, { id: id(), name: name.trim(), where: '', nominee: '', expires: '' }]); setName(''); }}>Add paper</button>
      </div>
      {soon.length > 0 && <p role="status"><strong>Expiring soon or past:</strong> {soon.map((p) => `${p.name} (${p.expires})`).join(', ')}</p>}
      {noNom.length > 0 && <p className="faint">No nominee written for: {noNom.map((p) => p.name).join(', ')}.</p>}
      {papers.map((p) => (
        <div key={p.id} className="row mt" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong style={{ minWidth: 120 }}>{p.name}</strong>
          <input className="input compact" aria-label={`Where ${p.name} is kept`} placeholder="Where kept" value={p.where} onChange={(e) => upd(p.id, { where: e.target.value })} />
          <input className="input compact" aria-label={`Nominee for ${p.name}`} placeholder="Nominee" value={p.nominee} onChange={(e) => upd(p.id, { nominee: e.target.value })} />
          <input className="input compact" type="date" aria-label={`Expiry of ${p.name}`} value={p.expires} onChange={(e) => upd(p.id, { expires: e.target.value })} />
          <button className="btn sm ghost" aria-label={`Delete ${p.name}`} onClick={() => setPapers(papers.filter((x) => x.id !== p.id))}>Delete</button>
        </div>))}
    </Card>
  );
}
