import { Ban, Check, Copy, Download, Plus, Printer, Share2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { downloadFile, fmtMoney } from '../lib/format';
import {
  addDays, addPayment, ageing, averageDaysToPay, balance, byCustomer, customerHabits, daysOverdue, expectedByWeek, groupedReminder, lateFee, nextRepeat, paidTotal, printHtml, reminderText, stateOf, toCsv, writeOffRest, writtenOffTotal,
  totalOutstanding, totalOverdue, validDate, type Invoice, type State, type Tone,
} from '../lib/invoices';
import { invoiceTxn } from '../lib/links';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

const today = () => new Date().toISOString().slice(0, 10);
const id = () => Math.random().toString(36).slice(2, 10);
const TONE: Record<State, 'neg' | 'warn' | 'accent' | 'pos'> = { overdue: 'neg', 'due-soon': 'warn', open: 'accent', settled: 'pos' };
const LABEL: Record<State, string> = { overdue: 'Overdue', 'due-soon': 'Due soon', open: 'Open', settled: 'Paid' };
const ORDER: Record<State, number> = { overdue: 0, 'due-soon': 1, open: 2, settled: 3 };

/** Invoices you have sent. Record what comes in, see who is late, and copy a reminder message. */
export function Invoices() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 2);
  const [list, setList] = usePersisted<Invoice[]>('invoices.list', []);
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [alsoLog, setAlsoLog] = usePersisted<boolean>('invoices.alsolog', true);
  const t = today();
  const [f, setF] = useState({ customer: '', ref: '', issued: t, days: 30 as number | null, amount: null as number | null });
  const [payFor, setPayFor] = useState<{ id: string; amount: number | null } | null>(null);
  const [remindId, setRemindId] = useState<string | null>(null);
  const [tone, setTone] = useState<Tone>('friendly');
  const [msg, setMsg] = useState<string | null>(null);
  const [showPaid, setShowPaid] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [allForCustomer, setAllForCustomer] = useState(false);
  const [feeRate, setFeeRate] = usePersisted<number | null>('invoices.feerate', 18);
  const [myDetails, setMyDetails] = usePersisted<string>('invoices.from', '');
  const [confirmOff, setConfirmOff] = useState<string | null>(null);

  const due = validDate(f.issued) ? addDays(f.issued, f.days ?? 0) : '';
  const valid = f.customer.trim() !== '' && (f.amount ?? 0) > 0 && validDate(f.issued) && (f.days ?? -1) >= 0;
  const add = () => {
    if (!valid) return;
    setList([...list, { id: id(), customer: f.customer.trim(), ref: f.ref.trim(), issued: f.issued, due, amount: f.amount!, payments: [], ...(repeat ? { repeat: 'monthly' as const } : {}) }]);
    setF({ ...f, customer: '', ref: '', amount: null });
    setMsg(null);
  };
  const update = (n: Invoice) => setList(list.map((x) => (x.id === n.id ? n : x)));
  const receive = (i: Invoice, amount: number) => {
    const n = addPayment(i, t, amount);
    if (n === i) return;
    const next = balance(n) === 0 && i.repeat === 'monthly' && !list.some((x) => x.customer === i.customer && x.repeat === 'monthly' && x.issued > i.issued) ? nextRepeat(i, id()) : null;
    setList([...list.map((x) => (x.id === n.id ? n : x)), ...(next ? [next] : [])]);
    if (alsoLog) setTxns([...txns, invoiceTxn(i, amount, t, id())]);
    setMsg(balance(n) === 0 ? `${i.customer} has paid in full.${next ? ` Next month's invoice${next.ref ? ` ${next.ref}` : ''} is added, due ${next.due}.` : ''}` : `Recorded ${fmt(amount)} from ${i.customer}. ${fmt(balance(n))} still owed.`);
    setPayFor(null);
  };

  const shown = list.filter((i) => showPaid || stateOf(i, t) !== 'settled')
    .sort((a, b) => ORDER[stateOf(a, t)] - ORDER[stateOf(b, t)] || a.due.localeCompare(b.due));
  const settledCount = list.filter((i) => stateOf(i, t) === 'settled').length;
  const age = ageing(list, t);
  const topMax = Math.max(1, ...age.map((a) => a.total));
  const who = byCustomer(list, t);
  const avg = averageDaysToPay(list);
  const remind = list.find((i) => i.id === remindId) ?? null;
  const text = remind ? (allForCustomer ? groupedReminder(list, remind.customer, t, fmt) : reminderText(remind, t, fmt, tone)) : '';
  const fee = remind ? lateFee(allForCustomer ? 0 : balance(remind), feeRate ?? 0, daysOverdue(remind, t)) : 0;
  const weeks = expectedByWeek(list, t, 8);
  const weekMax = Math.max(1, ...weeks.map((w) => w.total));
  const habits = customerHabits(list);
  const printOne = (i: Invoice) => {
    const w = window.open('', '_blank');
    if (!w) { setMsg('Your browser blocked the print window. Allow pop-ups for this site and try again.'); return; }
    w.document.write(printHtml(i, myDetails, fmt)); w.document.close(); w.focus(); w.print();
  };

  const copy = async () => { try { await navigator.clipboard.writeText(text); setMsg('Copied. Paste it into a message.'); } catch { setMsg('Could not copy automatically. Select the text in the box and copy it.'); } };
  const share = async () => { try { await navigator.share({ text }); setMsg(null); } catch { /* cancelled */ } };
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="page">
      <PageHeader title="Invoices: who owes me" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="List the invoices you have sent, note each payment as it arrives, and see who is late. Copy a polite reminder with one tap." />
      <div className="grid cols-3">
        <Kpi label="Still owed to you" value={fmt(totalOutstanding(list))} /><Kpi label="Of which overdue" value={fmt(totalOverdue(list, t))} deltaTone={totalOverdue(list, t) > 0 ? 'neg' : undefined} />
        <Kpi label="Average days to get paid" value={avg === null ? 'Not yet' : `${avg} days`} hint="From invoice date to the last payment, on invoices that are fully paid." />
      </div>

      <Card title="Add an invoice">
        <div className="grid cols-3">
          <Field label="Customer"><input className="input" aria-label="Customer" value={f.customer} onChange={(e) => setF({ ...f, customer: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <Field label="Invoice number (optional)"><input className="input" aria-label="Invoice number" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
          <NumberField label="Amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />
          <Field label="Invoice date"><input className="input" type="date" aria-label="Invoice date" value={f.issued} onChange={(e) => setF({ ...f, issued: e.target.value })} /></Field>
          <NumberField label="Days to pay" value={f.days} min={0} onChange={(v) => setF({ ...f, days: v })} />
          <Field label="Due date"><div className="input" aria-label="Computed due date" style={{ display: 'flex', alignItems: 'center' }}>{due || 'Enter a valid date'}</div></Field>
        </div>
        <label className="row mt" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repeats every month (next one is added when this is paid)</label>
        <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> Add invoice</button>
      </Card>

      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}

      <Card title="Invoices" flush actions={
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={alsoLog} onChange={(e) => setAlsoLog(e.target.checked)} /> Add payments to Money log</label>
          {settledCount > 0 && <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={showPaid} onChange={(e) => setShowPaid(e.target.checked)} /> Show paid ({settledCount})</label>}
          <button className="btn sm" disabled={list.length === 0} onClick={() => downloadFile('finlight-invoices.csv', toCsv(list, t))}><Download size={14} aria-hidden="true" /> CSV</button>
        </div>}>
        {shown.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>{list.length === 0 ? 'No invoices yet. Add the first one above.' : 'Nothing is owed. Every invoice is paid.'}</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Customer</th><th>Due</th><th>Status</th><th className="num">Owed</th><th /></tr></thead>
            <tbody>{shown.map((i) => {
              const s = stateOf(i, t), late = daysOverdue(i, t);
              return (
                <tr key={i.id}>
                  <td>{i.customer}<div className="faint" style={{ fontSize: 12 }}>{i.ref || 'No number'} · {fmt(i.amount)}{paidTotal(i) > 0 ? ` · ${fmt(paidTotal(i))} paid` : ''}{i.writeOff ? ` · ${fmt(i.writeOff)} written off` : ''}{i.repeat ? ' · repeats monthly' : ''}</div></td>
                  <td>{i.due}</td>
                  <td><Badge tone={TONE[s]}>{s === 'overdue' ? `${late} day${late === 1 ? '' : 's'} late` : LABEL[s]}</Badge></td>
                  <td className="num">{fmt(balance(i))}</td>
                  <td>
                    {payFor?.id === i.id ? (
                      <div className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                        <NumberField label="" ariaLabel={`Payment received from ${i.customer}`} compact value={payFor.amount} min={0} onChange={(v) => setPayFor({ id: i.id, amount: v })} />
                        <button className="btn sm primary" aria-label={`Save payment from ${i.customer}`} disabled={!((payFor.amount ?? 0) > 0)} onClick={() => receive(i, payFor.amount ?? 0)}>Save</button>
                        <button className="btn sm ghost" onClick={() => setPayFor(null)}>Cancel</button>
                      </div>
                    ) : (
                      <div className="row" style={{ gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        {s !== 'settled' && <button className="btn sm" aria-label={`Mark ${i.customer} ${i.ref} paid in full`} onClick={() => receive(i, balance(i))}><Check size={14} aria-hidden="true" /> Paid</button>}
                        {s !== 'settled' && <button className="btn sm" aria-label={`Record a part payment from ${i.customer}`} onClick={() => setPayFor({ id: i.id, amount: null })}>Part payment</button>}
                        <button className="btn sm" aria-label={`Write a reminder to ${i.customer}`} onClick={() => setRemindId(i.id)}>Reminder</button>
                        <button className="btn sm ghost" aria-label={`Print invoice ${i.customer} ${i.ref}`} onClick={() => printOne(i)}><Printer size={14} aria-hidden="true" /></button>
                        {s !== 'settled' && (confirmOff === i.id
                          ? <button className="btn sm danger" aria-label={`Confirm write off ${i.customer} ${i.ref}`} onClick={() => { update(writeOffRest(i)); setConfirmOff(null); setMsg(`Wrote off ${fmt(balance(i))} from ${i.customer}. It no longer counts as owed.`); }}>Confirm write off</button>
                          : <button className="btn sm ghost" aria-label={`Write off ${i.customer} ${i.ref}`} onClick={() => setConfirmOff(i.id)}><Ban size={14} aria-hidden="true" /></button>)}
                        <button className="btn sm ghost" aria-label={`Delete invoice ${i.customer} ${i.ref}`} onClick={() => { setList(list.filter((x) => x.id !== i.id)); if (remindId === i.id) setRemindId(null); }}><Trash2 size={14} aria-hidden="true" /></button>
                      </div>)}
                  </td>
                </tr>);
            })}</tbody></table></div>)}
      </Card>

      {remind && (
        <Card title={`Reminder for ${remind.customer}`} subtitle="Edit the wording if you like, then copy it into WhatsApp, email or an SMS. Nothing is sent from here."
          actions={<button className="btn sm ghost" onClick={() => setRemindId(null)}>Close</button>}>
          <div className="row" style={{ gap: 8, marginBottom: 8 }}>
            <button className={`btn sm${tone === 'friendly' ? ' primary' : ''}`} aria-pressed={tone === 'friendly'} onClick={() => setTone('friendly')}>Friendly</button>
            <button className={`btn sm${tone === 'firm' ? ' primary' : ''}`} aria-pressed={tone === 'firm'} onClick={() => setTone('firm')}>Firm</button>
            <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={allForCustomer} onChange={(e) => setAllForCustomer(e.target.checked)} /> One message for all of {remind.customer}'s invoices</label>
          </div>
          <textarea className="input" aria-label="Reminder message" rows={5} readOnly value={text} style={{ width: '100%' }} />
          <div className="row mt" style={{ gap: 8 }}>
            <button className="btn" onClick={copy}><Copy size={14} aria-hidden="true" /> Copy</button>
            {canShare && <button className="btn" onClick={share}><Share2 size={14} aria-hidden="true" /> Share</button>}
          </div>
          {!allForCustomer && daysOverdue(remind, t) > 0 && (
            <div className="row mt" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 14 }}>
              <NumberField label="" ariaLabel="Late fee rate a year (%)" compact value={feeRate} min={0} onChange={setFeeRate} />
              <span>% a year late fee would be <strong>{fmt(fee)}</strong> for {daysOverdue(remind, t)} days. Only charge it if your terms allow.</span>
            </div>)}
        </Card>)}

      <Card title="Cash expected by week" subtitle="Unpaid amounts by due date. Anything already overdue is in the first week, assuming it gets paid.">
        <div role="img" aria-label="Cash expected by week">
          {weeks.map((w, k) => (
            <div key={w.start} className="row" style={{ gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 6 }}>
              <span style={{ width: 96 }}>{k === 0 ? 'This week' : `From ${w.start.slice(5)}`}</span>
              <div style={{ flex: 1, height: 8, background: 'var(--border, #e5e7eb)', borderRadius: 4, overflow: 'hidden' }}><div style={{ width: `${(w.total / weekMax) * 100}%`, height: '100%', background: '#16a34a' }} /></div>
              <strong style={{ width: 110, textAlign: 'right' }}>{fmt(w.total)}</strong>
            </div>))}
        </div>
      </Card>

      <div className="grid cols-2">
        <Card title="How late is the money?" subtitle="Unpaid amounts, counted from each due date.">
          <div role="img" aria-label="Amount owed by how late it is">
            {age.map((a) => (
              <div key={a.label} style={{ marginBottom: 10 }}>
                <div className="row" style={{ justifyContent: 'space-between', fontSize: 13 }}><span>{a.label}{a.count > 0 ? ` (${a.count})` : ''}</span><strong>{fmt(a.total)}</strong></div>
                <div style={{ height: 8, background: 'var(--border, #e5e7eb)', borderRadius: 4, overflow: 'hidden' }}>
                  <div style={{ width: `${(a.total / topMax) * 100}%`, height: '100%', background: a.label === 'Not yet due' ? '#4f6bed' : a.label === '1 to 30 days' ? '#f59e0b' : '#dc2626' }} />
                </div>
              </div>))}
          </div>
        </Card>
        <Card title="Who owes the most" flush>
          {who.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Nobody owes you anything right now.</p> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Customer</th><th className="num">Owes</th><th className="num">Oldest late</th></tr></thead>
              <tbody>{who.map((w) => <tr key={w.customer}><td>{w.customer}{w.count > 1 && <span className="faint" style={{ fontSize: 12 }}> · {w.count} invoices</span>}</td><td className="num">{fmt(w.owed)}</td><td className="num">{w.oldest > 0 ? `${w.oldest} days` : 'On time'}</td></tr>)}</tbody></table></div>)}
        </Card>
      </div>
      <div className="grid cols-2">
        <Card title="How customers usually pay" subtitle="From invoices paid in full. Negative days mean early." flush>
          {habits.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Shows up once some invoices are fully paid.</p> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>Customer</th><th className="num">Invoices</th><th className="num">Usually</th></tr></thead>
              <tbody>{habits.map((h) => <tr key={h.customer}><td>{h.customer}</td><td className="num">{h.invoices}</td><td className="num">{h.avgLate > 0 ? `${h.avgLate} days late` : h.avgLate < 0 ? `${-h.avgLate} days early` : 'On time'}</td></tr>)}</tbody></table></div>)}
        </Card>
        <Card title="Your details for printing" subtitle={writtenOffTotal(list) > 0 ? `Written off so far: ${fmt(writtenOffTotal(list))}` : 'Shown at the top of a printed invoice.'}>
          <textarea className="input" aria-label="Your details for printing" rows={4} placeholder={'Your name or shop\nAddress\nPhone or email'} value={myDetails} onChange={(e) => setMyDetails(e.target.value)} style={{ width: '100%' }} />
        </Card>
      </div>
      <p className="faint" style={{ fontSize: 12.5 }}>This is a simple record kept in this browser. It is not an accounting system and does not issue tax invoices. Use the backup page to keep a copy.</p>
    </div>
  );
}
