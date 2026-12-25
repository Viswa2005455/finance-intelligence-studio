/** Extra invoice tools: saved customers, statements, time tracking, retainers and job profit. Everything stays on this device. */
import { Download, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { addDays, type Invoice } from '../lib/invoices';
import { jobProfit, retainer, statement, timeLines, unbilled, type Customer, type TimeEntry } from '../lib/invoiceMore';
import { lineTotals } from '../lib/invoiceMore';
import type { Txn } from '../lib/ledger';
import { downloadFile, csvCell } from '../lib/format';
import { usePersisted } from '../lib/usePersisted';
import { Card, Field, NumberField } from './ui';

const id = () => Math.random().toString(36).slice(2, 10);
const monthStart = (t: string) => `${t.slice(0, 7)}-01`;

export function InvoiceTools({ list, setList, txns, today, fmt, nextRef }: { list: Invoice[]; setList: (l: Invoice[]) => void; txns: Txn[]; today: string; fmt: (n: number) => string; nextRef: () => string }) {
  const [customers, setCustomers] = usePersisted<Customer[]>('invoices.customers', []);
  const [time, setTime] = usePersisted<TimeEntry[]>('invoices.time', []);
  const [c, setC] = useState<Customer>({ name: '', phone: '', email: '', address: '', termsDays: 30 });
  const [st, setSt] = useState({ customer: '', from: monthStart(today), to: today });
  const [te, setTe] = useState({ client: '', project: '', hours: null as number | null, rate: null as number | null });
  const [ret, setRet] = useState({ client: '', hours: null as number | null });
  const [msg, setMsg] = useState<string | null>(null);
  const names = [...new Set([...customers.map((x) => x.name), ...list.map((i) => i.customer)])].sort();
  const stm = st.customer ? statement(list, st.customer, st.from, st.to) : null;
  const clients = [...new Set(time.filter((x) => !x.billed).map((x) => x.client))];

  const billHours = (client: string) => {
    const entries = unbilled(time, client);
    const lines = timeLines(entries);
    if (!lines.length) return;
    const ref = nextRef();
    const terms = customers.find((x) => x.name.toLowerCase() === client.toLowerCase())?.termsDays ?? 30;
    setList([...list, { id: id(), customer: client, ref, issued: today, due: addDays(today, terms), amount: lineTotals(lines).total, payments: [], lines }]);
    const ids = new Set(entries.map((e) => e.id));
    setTime(time.map((x) => (ids.has(x.id) ? { ...x, billed: ref } : x)));
    setMsg(`Invoice ${ref} made for ${client}: ${fmt(lineTotals(lines).total)}.`);
  };
  const csvStatement = () => {
    if (!stm) return;
    const rows = [`${csvCell(`Statement for ${st.customer}`)},${st.from} to ${st.to}`, 'date,details,charged,paid,balance', `,Opening balance,,,${stm.opening}`, ...stm.rows.map((r) => `${r.date},${csvCell(r.text)},${r.debit || ''},${r.credit || ''},${r.balance}`)];
    downloadFile(`statement-${st.customer.replace(/\W+/g, '-').toLowerCase()}.csv`, rows.join('\n'), 'text/csv');
  };

  return (
    <>
      {msg && <p role="status" style={{ fontSize: 14 }}>{msg}</p>}
      <div className="grid cols-2">
        <Card title="Customers" subtitle="Save phone, email, address and usual payment terms. New invoices pick up the terms.">
          <div className="grid cols-2">
            <Field label="Customer name"><input className="input" aria-label="Saved customer name" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} /></Field>
            <Field label="Phone (for WhatsApp)"><input className="input" aria-label="Customer phone" inputMode="tel" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} /></Field>
            <Field label="Email"><input className="input" aria-label="Customer email" type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} /></Field>
            <NumberField label="Usual days to pay" value={c.termsDays} min={0} onChange={(v) => setC({ ...c, termsDays: v })} />
          </div>
          <Field label="Address"><input className="input" aria-label="Customer address" value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} /></Field>
          <button className="btn mt" disabled={!c.name.trim()} onClick={() => { setCustomers([...customers.filter((x) => x.name.toLowerCase() !== c.name.trim().toLowerCase()), { ...c, name: c.name.trim() }]); setC({ name: '', phone: '', email: '', address: '', termsDays: 30 }); }}><Plus size={14} aria-hidden="true" /> Save customer</button>
          {customers.length > 0 && <ul style={{ margin: '10px 0 0', paddingLeft: 0, listStyle: 'none', fontSize: 14 }}>{customers.map((x) => (
            <li key={x.name} className="row" style={{ gap: 8, padding: '3px 0' }}><span style={{ flex: 1 }}>{x.name}{x.phone ? ` · ${x.phone}` : ''}{x.termsDays !== null ? ` · ${x.termsDays} days` : ''}</span>
              <button className="btn sm ghost" aria-label={`Remove customer ${x.name}`} onClick={() => setCustomers(customers.filter((y) => y.name !== x.name))}><Trash2 size={14} aria-hidden="true" /></button></li>))}</ul>}
        </Card>
        <Card title="Statement of account" subtitle="Everything charged, paid and credited for one customer, with a running balance.">
          <div className="grid cols-3">
            <Field label="Customer"><select className="input" aria-label="Statement customer" value={st.customer} onChange={(e) => setSt({ ...st, customer: e.target.value })}><option value="">Choose</option>{names.map((n) => <option key={n}>{n}</option>)}</select></Field>
            <Field label="From"><input className="input" type="date" aria-label="Statement from" value={st.from} onChange={(e) => setSt({ ...st, from: e.target.value })} /></Field>
            <Field label="To"><input className="input" type="date" aria-label="Statement to" value={st.to} onChange={(e) => setSt({ ...st, to: e.target.value })} /></Field>
          </div>
          {stm && <>
            <div className="table-wrap mt"><table className="table" aria-label="Statement"><thead><tr><th>Date</th><th>Details</th><th className="num">Balance</th></tr></thead>
              <tbody><tr><td /><td>Opening balance</td><td className="num">{fmt(stm.opening)}</td></tr>{stm.rows.map((r, i) => <tr key={i}><td>{r.date}</td><td>{r.text} {r.debit ? `+${fmt(r.debit)}` : `−${fmt(r.credit)}`}</td><td className="num">{fmt(r.balance)}</td></tr>)}</tbody></table></div>
            <p style={{ fontSize: 14 }}>Closing balance: <strong>{fmt(stm.closing)}</strong></p>
            <button className="btn sm" onClick={csvStatement}><Download size={14} aria-hidden="true" /> Statement CSV</button>
          </>}
        </Card>
      </div>
      <div className="grid cols-2">
        <Card title="Time tracking" subtitle="Log hours for a client, then turn the unbilled hours into an invoice.">
          <div className="grid cols-2">
            <Field label="Client"><input className="input" aria-label="Time client" list="inv-clients" value={te.client} onChange={(e) => setTe({ ...te, client: e.target.value })} /></Field>
            <Field label="Project"><input className="input" aria-label="Time project" value={te.project} onChange={(e) => setTe({ ...te, project: e.target.value })} /></Field>
            <NumberField label="Hours" value={te.hours} min={0} onChange={(v) => setTe({ ...te, hours: v })} />
            <NumberField label="Rate an hour" value={te.rate} min={0} onChange={(v) => setTe({ ...te, rate: v })} />
          </div>
          <datalist id="inv-clients">{names.map((n) => <option key={n} value={n} />)}</datalist>
          <button className="btn mt" disabled={!te.client.trim() || !((te.hours ?? 0) > 0) || !((te.rate ?? -1) >= 0) || te.rate === null} onClick={() => { setTime([...time, { id: id(), date: today, client: te.client.trim(), project: te.project.trim(), hours: te.hours!, rate: te.rate! }]); setTe({ ...te, hours: null }); }}><Plus size={14} aria-hidden="true" /> Log hours</button>
          {clients.map((cl) => { const u = unbilled(time, cl); const tot = lineTotals(timeLines(u)).total; return (
            <div key={cl} className="row mt" style={{ gap: 8, alignItems: 'center', fontSize: 14 }}><span style={{ flex: 1 }}>{cl}: {u.reduce((a, x) => a + x.hours, 0)} unbilled hours, {fmt(tot)}</span>
              <button className="btn sm primary" aria-label={`Bill hours for ${cl}`} onClick={() => billHours(cl)}>Make invoice</button></div>); })}
        </Card>
        <Card title="Retainers and job profit" subtitle="Hours used this month against a retainer, and what you billed against #client-tagged costs in the Money log.">
          <div className="grid cols-2">
            <Field label="Client"><select className="input" aria-label="Retainer client" value={ret.client} onChange={(e) => setRet({ ...ret, client: e.target.value })}><option value="">Choose</option>{names.map((n) => <option key={n}>{n}</option>)}</select></Field>
            <NumberField label="Hours paid for a month" value={ret.hours} min={0} onChange={(v) => setRet({ ...ret, hours: v })} />
          </div>
          {ret.client && (() => {
            const r = (ret.hours ?? 0) > 0 ? retainer(time, ret.client, today.slice(0, 7), ret.hours!) : null;
            const p = jobProfit(list, txns, ret.client);
            return <ul style={{ fontSize: 14, margin: '8px 0 0', paddingLeft: 18 }}>
              {r && <li>{r.used} of {r.paid} hours used this month{r.over ? ` — ${-r.left} over` : `, ${r.left} left`}.</li>}
              <li>Billed {fmt(p.billed)}, costs tagged #{p.tag} {fmt(p.costs)}, profit <strong>{fmt(p.profit)}</strong>.</li>
            </ul>;
          })()}
        </Card>
      </div>
    </>
  );
}
