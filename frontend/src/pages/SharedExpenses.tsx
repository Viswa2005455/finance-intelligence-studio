import { Check, Copy, Download, Plus, Trash2, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { downloadFile, fmtMoney } from '../lib/format';
import type { Txn } from '../lib/ledger';
import { sharedTxn } from '../lib/links';
import { balances, migrateGroups, removePerson, settle, settlePayment, shareOf, splitFor, summaryText, toCsv, totalSpent, type Expense, type Group } from '../lib/shared';
import { useSettings } from '../lib/settings';
import { loadRaw } from '../lib/storage';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const id = () => Math.random().toString(36).slice(2, 10);
const today = () => localToday();
const old = <T,>(k: string, d: T): T => loadRaw<T>(k, d);

/** Costs shared by a group. Several groups, equal or uneven splits, and repayments that clear what is owed. */
export function SharedExpenses() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 2);
  const [stored, setStored] = usePersisted<Group[]>('shared.groups', []);
  const groups = migrateGroups(stored, { title: old('fis.shared.title', ''), people: old('fis.shared.people', []), expenses: old('fis.shared.expenses', []), me: old('fis.shared.me', '') });
  const [activeId, setActiveId] = usePersisted<string>('shared.active', 'g1');
  const g = groups.find((x) => x.id === activeId) ?? groups[0];
  const save = (n: Group) => setStored(groups.map((x) => (x.id === g.id ? n : x)));
  const { people, expenses: items, me } = g;

  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [name, setName] = useState('');
  const [f, setF] = useState({ what: '', paidBy: '', amount: null as number | null, among: null as string[] | null, uneven: false, shares: {} as Record<string, number | null> });
  const [msg, setMsg] = useState<string | null>(null);

  const addPerson = () => {
    const n = name.trim();
    if (!n) return;
    if (people.some((p) => p.toLowerCase() === n.toLowerCase())) { setMsg(`${n} is already in the group.`); return; }
    save({ ...g, people: [...people, n] }); setName(''); setMsg(null);
  };
  const dropPerson = (p: string) => {
    const next = removePerson(people, items, p);
    if (!next) { setMsg(`${p} is in an expense. Delete those expenses first.`); return; }
    save({ ...g, people: next, me: me === p ? '' : me }); setMsg(null);
  };
  const paidBy = people.includes(f.paidBy) ? f.paidBy : (people[0] ?? '');
  const among = (f.among ?? people).filter((p) => people.includes(p));
  const weights = Object.fromEntries(among.map((p) => [p, f.shares[p] ?? 1])) as Record<string, number>;
  const valid = f.what.trim() !== '' && (f.amount ?? 0) > 0 && paidBy !== '' && among.length > 0 && (!f.uneven || Object.values(weights).some((w) => w > 0));
  const add = () => {
    if (!valid) return;
    const e: Expense = { id: id(), what: f.what.trim(), paidBy, amount: f.amount!, among, ...(f.uneven ? { shares: weights } : {}) };
    save({ ...g, expenses: [...items, e] });
    const mine = people.includes(me) ? sharedTxn(e, me, today(), id()) : null;
    if (mine) setTxns([...txns, mine]);
    setF({ ...f, what: '', amount: null }); setMsg(null);
  };
  const toggle = (p: string) => setF({ ...f, among: among.includes(p) ? among.filter((x) => x !== p) : [...among, p] });
  const newGroup = () => {
    const n: Group = { id: id(), name: `Group ${groups.length + 1}`, people: [], expenses: [], me: '' };
    setStored([...groups, n]); setActiveId(n.id); setMsg(null);
  };
  const dropGroup = () => {
    if (g.expenses.length > 0 && !window.confirm(`Delete the group "${g.name}" and its ${g.expenses.length} expenses? This cannot be undone.`)) return;
    if (groups.length < 2) return;
    const rest = groups.filter((x) => x.id !== g.id);
    setStored(rest); setActiveId(rest[0].id);
  };

  const bal = balances(people, items), pays = settle(bal), share = shareOf(people, items);
  const text = summaryText(people, items, fmt, g.name.trim() || 'Shared expenses');
  const copy = async () => { try { await navigator.clipboard.writeText(text); setMsg('Copied. Paste it into your group chat.'); } catch { setMsg('Could not copy automatically. Select the text in the box and copy it.'); } };
  const record = (from: string, to: string, amount: number) => { save({ ...g, expenses: [...items, settlePayment(id(), from, to, amount)] }); setMsg(`Recorded: ${from} paid ${to} ${fmt(amount)}.`); };

  return (
    <div className="page">
      <PageHeader title="Shared expenses" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="For a trip, a flat or a group dinner. Add who paid and who it was for, split equally or unevenly, and see the fewest payments that settle everyone up." />

      <Card title="Group">
        <div className="grid cols-2">
          <Field label="Choose a group"><select className="input" aria-label="Choose a group" value={g.id} onChange={(e) => { setActiveId(e.target.value); setMsg(null); }}>{groups.map((x) => <option key={x.id} value={x.id}>{x.name || 'Unnamed group'}</option>)}</select></Field>
          <Field label="Name of this group"><input className="input" aria-label="Group name" value={g.name} onChange={(e) => save({ ...g, name: e.target.value })} /></Field>
        </div>
        <div className="row mt" style={{ gap: 8 }}>
          <button className="btn sm" onClick={newGroup}><Plus size={14} aria-hidden="true" /> New group</button>
          {groups.length > 1 && <button className="btn sm ghost" aria-label={`Delete group ${g.name}`} onClick={dropGroup}><Trash2 size={14} aria-hidden="true" /> Delete this group</button>}
        </div>
      </Card>

      <div className="grid cols-3">
        <Kpi label="Total spent" value={fmt(totalSpent(items))} hint={`${items.filter((x) => !x.settle).length} expense${items.filter((x) => !x.settle).length === 1 ? '' : 's'}`} />
        <Kpi label="People" value={String(people.length)} />
        <Kpi label="Payments to settle up" value={String(pays.length)} />
      </div>

      <Card title="Who is in the group">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <input className="input" aria-label="Person name" placeholder="Add a person" value={name} style={{ flex: 1, minWidth: 140 }} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addPerson()} />
          <button className="btn" disabled={name.trim() === ''} onClick={addPerson}><UserPlus size={14} aria-hidden="true" /> Add person</button>
        </div>
        <div className="row mt" style={{ gap: 6, flexWrap: 'wrap' }}>
          {people.length === 0 && <span className="faint" style={{ fontSize: 13 }}>Add at least two people to start.</span>}
          {people.map((p) => <span key={p} className="row" style={{ gap: 4 }}><Badge tone="accent">{p}</Badge><button className="btn sm ghost" aria-label={`Remove ${p}`} onClick={() => dropPerson(p)}><Trash2 size={12} aria-hidden="true" /></button></span>)}
        </div>
      </Card>

      {msg && <div className="mt"><Callout tone="info">{msg}</Callout></div>}

      {people.length >= 2 && (
        <Card title="Add an expense">
          <div className="grid cols-3">
            <Field label="What for"><input className="input" aria-label="Expense for" value={f.what} onChange={(e) => setF({ ...f, what: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
            <NumberField label="Amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />
            <Field label="Paid by"><select className="input" aria-label="Paid by" value={paidBy} onChange={(e) => setF({ ...f, paidBy: e.target.value })}>{people.map((p) => <option key={p}>{p}</option>)}</select></Field>
          </div>
          <div className="row mt" style={{ gap: 8 }}>
            <button className={`btn sm${!f.uneven ? ' primary' : ''}`} aria-pressed={!f.uneven} onClick={() => setF({ ...f, uneven: false })}>Split equally</button>
            <button className={`btn sm${f.uneven ? ' primary' : ''}`} aria-pressed={f.uneven} onClick={() => setF({ ...f, uneven: true })}>Split by shares</button>
          </div>
          <fieldset style={{ border: 0, padding: 0, margin: '12px 0 0' }}>
            <legend style={{ fontSize: 13, marginBottom: 4 }}>{f.uneven ? 'Shares for each person (for example 2 for someone who had twice as much)' : 'Shared equally between'}</legend>
            <div className="row" style={{ gap: 12, flexWrap: 'wrap' }}>
              {people.map((p) => (
                <span key={p} className="row" style={{ gap: 6, fontSize: 14 }}>
                  <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={among.includes(p)} onChange={() => toggle(p)} /> {p}</label>
                  {f.uneven && among.includes(p) && <NumberField label="" ariaLabel={`Shares for ${p}`} compact value={f.shares[p] ?? 1} min={0} onChange={(v) => setF({ ...f, shares: { ...f.shares, [p]: v } })} />}
                </span>))}
            </div>
            {f.uneven && (f.amount ?? 0) > 0 && among.length > 0 && <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>{Object.entries(splitFor({ id: '', what: '', paidBy, amount: f.amount!, among, shares: weights })).map(([p, v]) => `${p} ${fmt(v)}`).join(' · ')}</p>}
          </fieldset>
          <Field label="Add my own share to Money log as"><select className="input" aria-label="I am" value={people.includes(me) ? me : ''} onChange={(e) => save({ ...g, me: e.target.value })}><option value="">Do not add to Money log</option>{people.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> Add expense</button>
        </Card>)}

      {items.length > 0 && (
        <>
          <Card title="Who owes whom" subtitle="The fewest payments that clear every balance. Tap Paid when one happens.">
            {pays.length === 0 ? <p style={{ margin: 0 }}>Everyone is settled up.</p> : (
              <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>{pays.map((x, k) => (
                <li key={k} className="row" style={{ gap: 8, padding: '4px 0', flexWrap: 'wrap' }}>
                  <span><strong>{x.from}</strong> pays <strong>{x.to}</strong> {fmt(x.amount)}</span>
                  <button className="btn sm" aria-label={`Record that ${x.from} paid ${x.to}`} onClick={() => record(x.from, x.to, x.amount)}><Check size={14} aria-hidden="true" /> Paid</button>
                </li>))}</ul>)}
            <textarea className="input mt" aria-label="Settle-up summary" rows={Math.min(8, pays.length + 4)} readOnly value={text} style={{ width: '100%' }} />
            <div className="row mt" style={{ gap: 8 }}>
              <button className="btn" onClick={copy}><Copy size={14} aria-hidden="true" /> Copy summary</button>
              <button className="btn" onClick={() => downloadFile(`finlight-${(g.name || 'group').replace(/[^\w-]+/g, '-').toLowerCase()}.csv`, toCsv(items))}><Download size={14} aria-hidden="true" /> CSV</button>
            </div>
          </Card>
          <Card title="Each person" flush>
            <div className="table-wrap"><table className="table"><thead><tr><th>Person</th><th className="num">Own share</th><th className="num">Position</th></tr></thead>
              <tbody>{people.map((p) => {
                const top = Math.max(1, ...people.map((x) => share[x] ?? 0));
                return (
                  <tr key={p}><td>{p}<div aria-hidden="true" style={{ height: 4, marginTop: 4, width: `${((share[p] ?? 0) / top) * 100}%`, background: '#4f6bed', borderRadius: 2 }} /></td><td className="num">{fmt(share[p] ?? 0)}</td><td className="num">{(bal[p] ?? 0) > 0 ? <Badge tone="pos">gets back {fmt(bal[p])}</Badge> : (bal[p] ?? 0) < 0 ? <Badge tone="neg">owes {fmt(-bal[p])}</Badge> : <span className="faint">square</span>}</td></tr>);
              })}</tbody></table></div>
          </Card>
          <Card title="Expenses and repayments" flush>
            <div className="table-wrap"><table className="table"><thead><tr><th>What</th><th>Paid by</th><th className="num">Amount</th><th /></tr></thead>
              <tbody>{items.map((x) => (
                <tr key={x.id}>
                  <td>{x.what} {x.settle && <Badge tone="pos">Repayment</Badge>}<div className="faint" style={{ fontSize: 12 }}>{x.settle ? `To ${x.among[0]}` : x.shares ? Object.entries(splitFor(x)).map(([p, v]) => `${p} ${fmt(v)}`).join(', ') : `Between ${x.among.join(', ')}`}</div></td>
                  <td>{x.paidBy}</td><td className="num">{fmt(x.amount)}</td>
                  <td><button className="btn sm ghost" aria-label={`Delete expense ${x.what}`} onClick={() => save({ ...g, expenses: items.filter((y) => y.id !== x.id) })}><Trash2 size={14} aria-hidden="true" /></button></td>
                </tr>))}</tbody></table></div>
          </Card>
        </>)}
      <p className="faint" style={{ fontSize: 12.5 }}>Splits are worked out to the cent. Only you can see these groups; they are kept in this browser. Use the backup page to keep a copy.</p>
    </div>
  );
}
