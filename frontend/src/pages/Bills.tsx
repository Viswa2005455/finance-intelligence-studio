import { PayPlan } from '../components/PayPlan';
import { CalendarPlus, Check, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { KIND_LABEL, beforePayday, byAccount, cancelSavings, clashes, myShare, paidThisMonth, payBill, priceRise, runAutopay, shareOfIncome, suggestFromLog, yearlyCosts } from '../lib/billsPlus';
import type { Account } from '../lib/ledgerPlus';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { dueWithin, monthlyCost, nextDue, toIcs, upcoming, validDate, type Bill, type Freq, type Kind, type Status } from '../lib/bills';
import { fmtMoney } from '../lib/format';
import { guessCategory, monthSummary, type Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();
const id = () => Math.random().toString(36).slice(2, 10);
const FREQ: Record<Freq, string> = { monthly: 'Every month', quarterly: 'Every 3 months', yearly: 'Every year', once: 'Once' };
const TONE: Record<Status, 'neg' | 'warn' | 'accent' | 'pos'> = { overdue: 'neg', today: 'warn', soon: 'warn', later: 'pos' };

/** Bills and due dates. Mark one paid and it moves to the next date; export all of them to a calendar. */
export function Bills() {
  const cur = useSettings().settings.currency;
  const [bills, setBills] = usePersisted<Bill[]>('bills.list', []);
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [alsoLog, setAlsoLog] = usePersisted<boolean>('bills.alsolog', true);
  const [f, setF] = useState({ name: '', amount: null as number | null, freq: 'monthly' as Freq, due: today(), autopay: false, kind: 'bill' as Kind, note: '', variable: false, people: 1 as number | null, account: '' });
  const [accounts] = usePersisted<Account[]>('ledger.accounts', []);
  const [payday, setPayday] = usePersisted<number | null>('bills.payday', 1);
  const [payFor, setPayFor] = useState<{ id: string; amount: number | null } | null>(null);
  const cat = (b: Bill) => (guessCategory(b.name) === 'Other' ? 'Bills' : guessCategory(b.name));
  useEffect(() => {
    const r = runAutopay(bills, today(), id, cat);
    if (r.txns.length === 0) return;
    setBills(r.bills);
    if (alsoLog) setTxns([...txns, ...r.txns]);
    setMsg(`${r.txns.length} autopay payment${r.txns.length === 1 ? '' : 's'} recorded${alsoLog ? ' and added to the Money log' : ''}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [msg, setMsg] = useState<string | null>(null);
  const t = today();
  const list = upcoming(bills, t);
  const valid = f.name.trim() !== '' && (f.amount ?? 0) > 0 && validDate(f.due);

  const add = () => {
    if (!valid) return;
    setBills([...bills, { id: id(), name: f.name.trim(), amount: f.amount!, freq: f.freq, due: f.due, autopay: f.autopay, anchor: +f.due.slice(8, 10), kind: f.kind,
      ...(f.note.trim() ? { note: f.note.trim() } : {}), ...(f.variable ? { variable: true } : {}), ...((f.people ?? 1) > 1 ? { people: Math.round(f.people!) } : {}), ...(f.account ? { account: f.account } : {}) }]);
    setF({ ...f, name: '', amount: null, note: '' });
  };
  const paid = (b: Bill, amount = b.amount) => {
    if (alsoLog) setTxns([...txns, { id: id(), date: t, kind: 'out', amount, category: cat(b), note: b.name, ...(b.account ? { account: b.account } : {}) }]);
    const n = payBill(b, t, amount);
    setBills(n ? bills.map((x) => (x.id === b.id ? n : x)) : bills.filter((x) => x.id !== b.id));
    setMsg(n ? `${b.name} marked paid. Next due ${n.due}${b.variable ? `, estimated ${fmtMoney(n.amount, cur, 0)}` : ''}.` : `${b.name} marked paid and removed.`);
    setPayFor(null);
  };
  const patch = (bid: string, p: Partial<Bill>) => setBills(bills.map((x) => (x.id === bid ? { ...x, ...p } : x)));
  const sugg = suggestFromLog(txns, bills);
  const yc = yearlyCosts(bills);
  const save = cancelSavings(bills);
  const cl = clashes(bills, t);
  const bp = payday ? beforePayday(bills, t, Math.min(31, Math.max(1, Math.round(payday)))) : null;
  const acc = byAccount(bills, Object.fromEntries(accounts.map((a) => [a.id, a.name])));
  const prevYm = (() => { const [y, m] = t.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; })();
  const inc = monthSummary(txns, prevYm).income;
  const pct = shareOfIncome(bills, inc);
  const doneMonth = paidThisMonth(bills, t);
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
        <div className="grid cols-3 mt">
          <Field label="What kind"><select className="input" aria-label="What kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Kind })}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Note (policy or plan number, late fee)"><input className="input" aria-label="Bill note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
          <NumberField label="Shared between (people)" value={f.people} min={1} onChange={(v) => setF({ ...f, people: v })} />
          {accounts.length > 0 && <Field label="Paid from"><select className="input" aria-label="Paid from" value={f.account} onChange={(e) => setF({ ...f, account: e.target.value })}><option value="">Not set</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>}
        </div>
        <div className="row mt" style={{ gap: 16, flexWrap: 'wrap', fontSize: 14 }}>
          <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={f.autopay} onChange={(e) => setF({ ...f, autopay: e.target.checked })} /> Paid automatically (autopay, logged on the date)</label>
          <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={f.variable} onChange={(e) => setF({ ...f, variable: e.target.checked })} /> Amount changes each time</label>
        </div>
        <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> Add bill</button>
      </Card>
      {msg && <div className="mt"><Callout tone="success">{msg}</Callout></div>}
      <Card title="Coming up" flush actions={<label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={alsoLog} onChange={(e) => setAlsoLog(e.target.checked)} /> Also add to Money log when paid</label>}>
        {list.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>No bills yet. Add rent, phone, insurance or anything with a due date.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Bill</th><th>Due</th><th>When</th><th className="num">Amount</th><th /></tr></thead>
            <tbody>{list.map((b) => (
              <tr key={b.id}>
                <td>{b.name} {b.autopay && <Badge tone="accent">Autopay</Badge>} {b.cancel && <Badge tone="warn">To cancel</Badge>} {(() => { const r = priceRise(b); return r ? <Badge tone="neg">Up {r.pct}%</Badge> : null; })()}
                  <div className="faint" style={{ fontSize: 12 }}>{KIND_LABEL[b.kind ?? 'bill']} · {FREQ[b.freq]}{b.variable ? ' · estimate' : ''}{(b.people ?? 1) > 1 ? ` · your share ${fmtMoney(myShare(b), cur, 0)}` : ''}{b.note ? ` · ${b.note}` : ''}</div></td>
                <td>{b.due}</td>
                <td><Badge tone={TONE[b.status]}>{b.status === 'overdue' ? `${-b.days} day${b.days === -1 ? '' : 's'} overdue` : b.status === 'today' ? 'Today' : `In ${b.days} day${b.days === 1 ? '' : 's'}`}</Badge></td>
                <td className="num">{fmtMoney(b.amount, cur, 2)}</td>
                <td className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                  {payFor?.id === b.id ? <>
                    <NumberField label="" compact ariaLabel={`Amount paid for ${b.name}`} value={payFor.amount} min={0} onChange={(v) => setPayFor({ id: b.id, amount: v })} />
                    <button className="btn sm primary" aria-label={`Save payment for ${b.name}`} disabled={!((payFor.amount ?? 0) > 0)} onClick={() => paid(b, payFor.amount!)}>Save</button></>
                    : <button className="btn sm" aria-label={`Mark ${b.name} paid`} onClick={() => (b.variable ? setPayFor({ id: b.id, amount: b.amount }) : paid(b))}><Check size={14} aria-hidden="true" /> Paid</button>}
                  {b.freq !== 'once' && <button className="btn sm ghost" aria-label={`${b.cancel ? 'Keep' : 'Plan to cancel'} ${b.name}`} onClick={() => patch(b.id, { cancel: !b.cancel })}>{b.cancel ? 'Keep' : 'Cancel?'}</button>}
                  <button className="btn sm ghost" aria-label={`Remove ${b.name}`} onClick={() => setBills(bills.filter((x) => x.id !== b.id))}><Trash2 size={14} aria-hidden="true" /></button>
                </td>
              </tr>))}</tbody></table></div>)}
      </Card>
      {cl.length > 0 && <Callout tone="warn" title="Several bills in one week">{cl.map((c) => `From ${c.from}: ${c.names.join(', ')} (${fmtMoney(c.total, cur, 0)})`).join('. ')}.</Callout>}
      <div className="grid cols-2">
        <Card title="Before your next payday" subtitle="Bills due between today and the day your pay arrives.">
          <NumberField label="Payday (day of the month)" value={payday} min={1} onChange={setPayday} />
          {bp && <p style={{ fontSize: 14, marginBottom: 0 }}>Next payday {bp.payday}. {bp.bills.length === 0 ? 'No bills due before then.' : `${bp.bills.length} bill${bp.bills.length === 1 ? '' : 's'} due before then: ${fmtMoney(bp.total, cur, 0)} (${bp.bills.map((x) => x.name).join(', ')}).`}</p>}
        </Card>
        <Card title="This month" subtitle={pct !== null ? `Bills take about ${pct}% of last month's income.` : 'Add income to the Money log to see the share bills take.'}>
          {doneMonth.length === 0 ? <p className="faint" style={{ margin: 0 }}>Nothing marked paid yet this month.</p> : <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{doneMonth.map((b) => <li key={b.id}>✓ {b.name} paid {b.lastPaid}</li>)}</ul>}
          {acc.length > 1 && <p style={{ fontSize: 13, marginBottom: 0 }}>A month by account: {acc.map((a) => `${a.account} ${fmtMoney(a.monthly, cur, 0)}`).join(' · ')}</p>}
        </Card>
      </div>
      {yc.length > 0 && (
        <Card title="What they cost in a year" subtitle={save > 0 ? `Cancelling the ones marked would save ${fmtMoney(save, cur, 0)} a year.` : 'Tap “Cancel?” on a bill to plan to drop it and see the saving.'} flush>
          <div className="table-wrap"><table className="table"><thead><tr><th>Bill</th><th>Kind</th><th className="num">A year</th></tr></thead>
            <tbody>{yc.map((y) => <tr key={y.id}><td>{y.name}</td><td>{KIND_LABEL[y.kind]}</td><td className="num">{fmtMoney(y.yearly, cur, 0)}</td></tr>)}</tbody></table></div>
        </Card>)}
      {sugg.length > 0 && (
        <Card title="Found in your Money log" subtitle="These charges repeat every month but are not on your list yet.">
          <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none' }}>{sugg.slice(0, 8).map((r) => (
            <li key={r.name} className="row" style={{ gap: 8, padding: '4px 0', alignItems: 'center' }}><span style={{ flex: 1 }}>{r.name}: about {fmtMoney(r.typical, cur, 0)} a month ({fmtMoney(r.yearly, cur, 0)} a year)</span>
              <button className="btn sm" aria-label={`Add ${r.name} as a bill`} onClick={() => { const day = +r.last.slice(8, 10); const n = nextDue({ due: r.last, freq: 'monthly' }, day) ?? t; setBills([...bills, { id: id(), name: r.name.charAt(0).toUpperCase() + r.name.slice(1), amount: r.typical, freq: 'monthly', due: n, autopay: false, anchor: day, kind: 'subscription' }]); setMsg(`${r.name} added, next due ${n}.`); }}>Add</button></li>))}</ul>
        </Card>)}
      <PayPlan todayISO={today()} />
      <Card title="Reminders on your phone" subtitle="Download a calendar file and open it in your calendar app. Each bill repeats on its schedule with a reminder the day before.">
        <button className="btn" disabled={bills.length === 0} onClick={exportIcs}><CalendarPlus size={14} aria-hidden="true" /> Download calendar file (.ics)</button>
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>This is a one-time export. Bills you add or change later need exporting again. The app itself cannot send notifications.</p>
      </Card>
    </div>
  );
}
