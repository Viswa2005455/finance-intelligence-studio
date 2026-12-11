import { CalendarPlus, Check, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { dueWithin, monthlyCost, nextDue, toIcs, upcoming, validDate, type Bill, type Freq, type Status } from '../lib/bills';
import { fmtMoney } from '../lib/format';
import { guessCategory, type Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

const today = () => new Date().toISOString().slice(0, 10);
const id = () => Math.random().toString(36).slice(2, 10);
const FREQ: Record<Freq, string> = { monthly: 'Every month', quarterly: 'Every 3 months', yearly: 'Every year', once: 'Once' };
const TONE: Record<Status, 'neg' | 'warn' | 'accent' | 'pos'> = { overdue: 'neg', today: 'warn', soon: 'warn', later: 'pos' };

/** Bills and due dates. Mark one paid and it moves to the next date; export all of them to a calendar. */
export function Bills() {
  const cur = useSettings().settings.currency;
  const [bills, setBills] = usePersisted<Bill[]>('bills.list', []);
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [alsoLog, setAlsoLog] = usePersisted<boolean>('bills.alsolog', true);
  const [f, setF] = useState({ name: '', amount: null as number | null, freq: 'monthly' as Freq, due: today(), autopay: false });
  const [msg, setMsg] = useState<string | null>(null);
  const t = today();
  const list = upcoming(bills, t);
  const valid = f.name.trim() !== '' && (f.amount ?? 0) > 0 && validDate(f.due);

  const add = () => {
    if (!valid) return;
    setBills([...bills, { id: id(), name: f.name.trim(), amount: f.amount!, freq: f.freq, due: f.due, autopay: f.autopay, anchor: +f.due.slice(8, 10) }]);
    setF({ ...f, name: '', amount: null });
  };
  const paid = (b: Bill) => {
    if (alsoLog) setTxns([...txns, { id: id(), date: t, kind: 'out', amount: b.amount, category: guessCategory(b.name) === 'Other' ? 'Bills' : guessCategory(b.name), note: b.name }]);
    const n = nextDue(b);
    setBills(n ? bills.map((x) => (x.id === b.id ? { ...x, due: n } : x)) : bills.filter((x) => x.id !== b.id));
    setMsg(n ? `${b.name} marked paid. Next due ${n}.` : `${b.name} marked paid and removed.`);
  };
  const exportIcs = () => {
    const url = URL.createObjectURL(new Blob([toIcs(bills, new Date(), (n) => fmtMoney(n, cur, 0))], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'finlight-bills.ics' });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="page">
      <PageHeader title="Bills and reminders" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Keep track of what is due and when. Mark a bill paid to move it to the next date, and export the dates to your phone calendar for reminders." />
      <div className="grid cols-3">
        <Kpi label="Due in the next 7 days" value={fmtMoney(dueWithin(bills, t, 7), cur)} /><Kpi label="Overdue" value={String(list.filter((x) => x.status === 'overdue').length)} /><Kpi label="Average cost a month" value={fmtMoney(monthlyCost(bills), cur)} />
      </div>
      <Card title="Add a bill">
        <div className="grid cols-3">
          <Field label="Name"><input className="input" aria-label="Bill name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <NumberField label="Amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />
          <Field label="Repeats"><select className="input" aria-label="Repeats" value={f.freq} onChange={(e) => setF({ ...f, freq: e.target.value as Freq })}>{(Object.keys(FREQ) as Freq[]).map((k) => <option key={k} value={k}>{FREQ[k]}</option>)}</select></Field>
          <Field label="Next due date"><input className="input" type="date" aria-label="Next due date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
        </div>
        <label className="row mt" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" checked={f.autopay} onChange={(e) => setF({ ...f, autopay: e.target.checked })} /> Paid automatically (autopay)</label>
        <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> Add bill</button>
      </Card>
      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}
      <Card title="Coming up" flush actions={<label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={alsoLog} onChange={(e) => setAlsoLog(e.target.checked)} /> Also add to Money log when paid</label>}>
        {list.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>No bills yet. Add rent, phone, insurance or anything with a due date.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Bill</th><th>Due</th><th>When</th><th className="num">Amount</th><th /></tr></thead>
            <tbody>{list.map((b) => (
              <tr key={b.id}>
                <td>{b.name} {b.autopay && <Badge tone="accent">Autopay</Badge>}<div className="faint" style={{ fontSize: 12 }}>{FREQ[b.freq]}</div></td>
                <td>{b.due}</td>
                <td><Badge tone={TONE[b.status]}>{b.status === 'overdue' ? `${-b.days} day${b.days === -1 ? '' : 's'} overdue` : b.status === 'today' ? 'Today' : `In ${b.days} day${b.days === 1 ? '' : 's'}`}</Badge></td>
                <td className="num">{fmtMoney(b.amount, cur, 2)}</td>
                <td className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                  <button className="btn sm" aria-label={`Mark ${b.name} paid`} onClick={() => paid(b)}><Check size={14} aria-hidden="true" /> Paid</button>
                  <button className="btn sm ghost" aria-label={`Remove ${b.name}`} onClick={() => setBills(bills.filter((x) => x.id !== b.id))}><Trash2 size={14} aria-hidden="true" /></button>
                </td>
              </tr>))}</tbody></table></div>)}
      </Card>
      <Card title="Reminders on your phone" subtitle="Download a calendar file and open it in your calendar app. Each bill repeats on its schedule with a reminder the day before.">
        <button className="btn" disabled={bills.length === 0} onClick={exportIcs}><CalendarPlus size={14} aria-hidden="true" /> Download calendar file (.ics)</button>
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>This is a one-time export. Bills you add or change later need exporting again. The app itself cannot send notifications.</p>
      </Card>
    </div>
  );
}
