import { Ban, Check, Copy, Download, Plus, Printer, Share2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { downloadFile, fmtMoney } from '../lib/format';
import {
  addDays, addPayment, ageing, averageDaysToPay, balance, byCustomer, customerHabits, daysOverdue, expectedByWeek, groupedReminder, lateFee, nextRepeat, paidTotal, printHtml, reminderText, stateOf, toCsv, writeOffRest, writtenOffTotal,
  totalOutstanding, totalOverdue, validDate, type Invoice, type State, type Tone,
} from '../lib/invoices';
import { invoiceTxn } from '../lib/links';
import { addCredit, findCustomer, lineNet, lineTotals, nextNumber, quoteToInvoice, upiLink, whatsappLink, type Customer } from '../lib/invoiceMore';
import type { Line } from '../lib/invoices';
import { InvoiceTools } from '../components/InvoiceTools';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { InvoiceDoc } from '../components/InvoiceDoc';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';
import { bringIntoView } from '../lib/bringIntoView';

const today = () => localToday();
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
  const [quotes, setQuotes] = usePersisted<Invoice[]>('invoices.quotes', []);
  const [customers] = usePersisted<Customer[]>('invoices.customers', []);
  const [prefix, setPrefix] = usePersisted<string>('invoices.prefix', 'INV');
  const [upi, setUpi] = usePersisted<string>('invoices.upi', '');
  const [useLines, setUseLines] = useState(false);
  const [lines, setLines] = useState<Line[]>([{ desc: '', qty: 1, rate: 0 }]);
  const [isQuote, setIsQuote] = useState(false);
  const [credit, setCredit] = useState<{ id: string; amount: number | null; reason: string } | null>(null);
  const lt = lineTotals(lines);
  const nextRef = () => nextNumber([...list, ...quotes].map((x) => x.ref), prefix.trim() || 'INV', +t.slice(0, 4));
  const setLine = (k: number, p: Partial<Line>) => setLines(lines.map((l, i) => (i === k ? { ...l, ...p } : l)));

  const due = validDate(f.issued) ? addDays(f.issued, f.days ?? 0) : '';
  const amountNow = useLines ? lt.total : f.amount ?? 0;
  const valid = f.customer.trim() !== '' && amountNow > 0 && validDate(f.issued) && (f.days ?? -1) >= 0;
  const add = () => {
    if (!valid) return;
    const inv: Invoice = { id: id(), customer: f.customer.trim(), ref: f.ref.trim(), issued: f.issued, due, amount: amountNow, payments: [], ...(repeat ? { repeat: 'monthly' as const } : {}), ...(useLines ? { lines: lines.filter((l) => l.qty > 0) } : {}) };
    if (isQuote) setQuotes([...quotes, inv]); else setList([...list, inv]);
    setF({ ...f, customer: '', ref: '', amount: null });
    setLines([{ desc: '', qty: 1, rate: 0 }]);
    setMsg(null);
  };
  const update = (n: Invoice) => setList(list.map((x) => (x.id === n.id ? n : x)));
  const receive = (i: Invoice, amount: number) => {
    const n = addPayment(i, t, amount);
    if (n === i) return;
    const extra = Math.round((amount - balance(i)) * 100) / 100;
    if (extra > 0 && !window.confirm(`${fmt(amount)} is ${fmt(extra)} more than ${i.customer} owes on this invoice. Record it anyway?`)) return;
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
          <Field label="Customer"><input className="input" aria-label="Customer" list="inv-customers" value={f.customer} onChange={(e) => { const cu = findCustomer(customers, e.target.value); setF({ ...f, customer: e.target.value, ...(cu && cu.termsDays !== null ? { days: cu.termsDays } : {}) }); }} onKeyDown={(e) => e.key === 'Enter' && add()} /></Field>
          <Field label="Invoice number (optional)"><div className="row" style={{ gap: 6 }}><input className="input" aria-label="Invoice number" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /><button className="btn sm" type="button" onClick={() => setF({ ...f, ref: nextRef() })}>Next number</button></div></Field>
          {useLines ? <Field label="Amount"><div className="input" aria-label="Line items total" style={{ display: 'flex', alignItems: 'center' }}>{fmt(lt.total)}</div></Field>
            : <NumberField label="Amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />}
          <Field label="Invoice date"><input className="input" type="date" aria-label="Invoice date" value={f.issued} onChange={(e) => setF({ ...f, issued: e.target.value })} /></Field>
          <NumberField label="Days to pay" value={f.days} min={0} onChange={(v) => setF({ ...f, days: v })} />
          <Field label="Due date"><div className="input" aria-label="Computed due date" style={{ display: 'flex', alignItems: 'center' }}>{due || 'Enter a valid date'}</div></Field>
        </div>
        <datalist id="inv-customers">{customers.map((c) => <option key={c.name} value={c.name} />)}</datalist>
        <div className="row mt" style={{ gap: 16, flexWrap: 'wrap', fontSize: 14 }}>
          <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /> Repeats every month (next one is added when this is paid)</label>
          <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={useLines} onChange={(e) => setUseLines(e.target.checked)} /> Use line items (quantity, rate, discount, tax)</label>
          <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={isQuote} onChange={(e) => setIsQuote(e.target.checked)} /> This is a quote, not an invoice yet</label>
        </div>
        {useLines && (
          <div className="mt">
            {lines.map((l, k) => (
              <div key={k} className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 6, alignItems: 'center' }}>
                <input className="input" aria-label={`Line ${k + 1} description`} placeholder="Description" value={l.desc} onChange={(e) => setLine(k, { desc: e.target.value })} style={{ flex: 2, minWidth: 140 }} />
                <NumberField label="" compact ariaLabel={`Line ${k + 1} quantity`} value={l.qty} min={0} onChange={(v) => setLine(k, { qty: v ?? 0 })} />
                <NumberField label="" compact ariaLabel={`Line ${k + 1} rate`} value={l.rate} min={0} onChange={(v) => setLine(k, { rate: v ?? 0 })} />
                <NumberField label="" compact ariaLabel={`Line ${k + 1} discount %`} value={l.discountPct ?? null} min={0} onChange={(v) => setLine(k, { discountPct: v ?? undefined })} />
                <NumberField label="" compact ariaLabel={`Line ${k + 1} tax %`} value={l.taxPct ?? null} min={0} onChange={(v) => setLine(k, { taxPct: v ?? undefined })} />
                <span className="faint" style={{ fontSize: 13 }}>{fmt(lineNet(l))}</span>
                {lines.length > 1 && <button className="btn sm ghost" aria-label={`Remove line ${k + 1}`} onClick={() => setLines(lines.filter((_, i) => i !== k))}><Trash2 size={14} aria-hidden="true" /></button>}
              </div>))}
            <button className="btn sm" onClick={() => setLines([...lines, { desc: '', qty: 1, rate: 0 }])}><Plus size={14} aria-hidden="true" /> Add a line</button>
            <p style={{ fontSize: 13.5, margin: '6px 0 0' }}>Subtotal {fmt(lt.sub)}{lt.discount > 0 ? ` (after ${fmt(lt.discount)} discount)` : ''}{lt.byRate.map((r) => ` · tax ${r.rate}% ${fmt(r.amount)}`).join('')} · <strong>Total {fmt(lt.total)}</strong></p>
          </div>)}
        <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> {isQuote ? 'Save quote' : 'Add invoice'}</button>
      </Card>

      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}
      {quotes.length > 0 && (
        <Card title="Quotes" subtitle="Turn a quote into an invoice when the customer says yes." flush>
          <div className="table-wrap"><table className="table"><thead><tr><th>Customer</th><th className="num">Amount</th><th /></tr></thead>
            <tbody>{quotes.map((q) => <tr key={q.id}><td>{q.customer}<div className="faint" style={{ fontSize: 12 }}>{q.ref || 'No number'} · quoted {q.issued}</div></td><td className="num">{fmt(q.amount)}</td>
              <td className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                <button className="btn sm primary" aria-label={`Turn quote for ${q.customer} into an invoice`} onClick={() => { const terms = findCustomer(customers, q.customer)?.termsDays ?? 30; const inv = quoteToInvoice(q, t, addDays(t, terms), nextRef(), id()); setList([...list, inv]); setQuotes(quotes.filter((x) => x.id !== q.id)); setMsg(`Quote for ${q.customer} is now invoice ${inv.ref}, due ${inv.due}.`); }}>Make invoice</button>
                <button className="btn sm ghost" aria-label={`Delete quote for ${q.customer}`} onClick={() => setQuotes(quotes.filter((x) => x.id !== q.id))}><Trash2 size={14} aria-hidden="true" /></button></td></tr>)}</tbody></table></div>
        </Card>)}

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
                  <td>{i.customer}<div className="faint" style={{ fontSize: 12 }}>{i.ref || 'No number'} · {fmt(i.amount)}{paidTotal(i) > 0 ? ` · ${fmt(paidTotal(i))} paid` : ''}{i.writeOff ? ` · ${fmt(i.writeOff)} written off` : ''}{(i.credits ?? []).length ? ` · ${fmt(i.credits!.reduce((a, c) => a + c.amount, 0))} credited` : ''}{i.repeat ? ' · repeats monthly' : ''}</div></td>
                  <td>{i.due}</td>
                  <td><Badge tone={TONE[s]}>{s === 'overdue' ? `${late} day${late === 1 ? '' : 's'} late` : LABEL[s]}</Badge></td>
                  <td className="num">{fmt(balance(i))}</td>
                  <td>
                    {credit?.id === i.id ? (
                      <div className="row" style={{ gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                        <NumberField label="" ariaLabel={`Credit note amount for ${i.customer}`} compact value={credit.amount} min={0} onChange={(v) => setCredit({ ...credit, amount: v })} />
                        <input className="input" aria-label="Credit note reason" placeholder="Reason" value={credit.reason} onChange={(e) => setCredit({ ...credit, reason: e.target.value })} style={{ maxWidth: 160 }} />
                        <button className="btn sm primary" disabled={!((credit.amount ?? 0) > 0)} onClick={() => { update(addCredit(i, { date: t, amount: credit.amount!, reason: credit.reason })); setMsg(`Credit note of ${fmt(Math.min(credit.amount!, balance(i)))} added for ${i.customer}.`); setCredit(null); }}>Save credit</button>
                        <button className="btn sm ghost" onClick={() => setCredit(null)}>Cancel</button>
                      </div>
                    ) : payFor?.id === i.id ? (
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
                        {s !== 'settled' && <button className="btn sm ghost" aria-label={`Credit note for ${i.customer} ${i.ref}`} onClick={() => setCredit({ id: i.id, amount: null, reason: '' })}>Credit</button>}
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
        <div key={remind.id} ref={bringIntoView}><Card title={`Reminder for ${remind.customer}`} subtitle="Edit the wording if you like, then copy it into WhatsApp, email or an SMS. Nothing is sent from here."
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
            {(() => { const ph = findCustomer(customers, remind.customer)?.phone; return ph ? <a className="btn" href={whatsappLink(ph, text)} target="_blank" rel="noopener noreferrer">Open in WhatsApp</a> : null; })()}
          </div>
          {(() => { const link = upi ? upiLink(upi, myDetails.split('\n')[0] ?? '', balance(remind), remind.ref || remind.customer) : null; return upi && !link ? <p className="faint" style={{ fontSize: 13 }}>That UPI ID does not look right (it should be like name@bank).</p> : link ? <p style={{ fontSize: 13 }}>UPI pay link to paste into your message: <code style={{ wordBreak: 'break-all' }}>{link}</code></p> : null; })()}
          {!allForCustomer && daysOverdue(remind, t) > 0 && (
            <div className="row mt" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', fontSize: 14 }}>
              <NumberField label="" ariaLabel="Late fee rate a year (%)" compact value={feeRate} min={0} onChange={setFeeRate} />
              <span>% a year late fee would be <strong>{fmt(fee)}</strong> for {daysOverdue(remind, t)} days. Only charge it if your terms allow.</span>
            </div>)}
        </Card></div>)}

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
        <Card title="Numbering and payment links" subtitle="The Next number button counts on from the last number used this year. A UPI ID adds a pay link to reminders.">
          <div className="grid cols-2">
            <Field label="Number prefix"><input className="input" aria-label="Numbering prefix" value={prefix} onChange={(e) => setPrefix(e.target.value.replace(/[^\w-]/g, '').slice(0, 10))} /></Field>
            <Field label="Your UPI ID (optional)"><input className="input" aria-label="Your UPI ID" placeholder="name@bank" value={upi} onChange={(e) => setUpi(e.target.value)} /></Field>
          </div>
        </Card>
        <Card title="Your details for printing" subtitle={writtenOffTotal(list) > 0 ? `Written off so far: ${fmt(writtenOffTotal(list))}` : 'Shown at the top of a printed invoice.'}>
          <textarea className="input" aria-label="Your details for printing" rows={4} placeholder={'Your name or shop\nAddress\nPhone or email'} value={myDetails} onChange={(e) => setMyDetails(e.target.value)} style={{ width: '100%' }} />
        </Card>
      </div>
      <InvoiceDoc />
      <InvoiceTools list={list} setList={setList} txns={txns} today={t} fmt={fmt} nextRef={nextRef} />
      <p className="faint" style={{ fontSize: 12.5 }}>This is a simple record kept in this browser. It is not an accounting system and does not issue tax invoices. Use the backup page to keep a copy.</p>
    </div>
  );
}
