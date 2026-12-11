import { Plus, Trash2 } from 'lucide-react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { convert, friendLoanPlan, rentByRoom, splitBill, tipSplit, unitPrices, type Pack, type Person, type Room } from '../lib/everyday';
import { downloadFile, fmtMoney } from '../lib/format';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'split' | 'unit' | 'rent' | 'tip' | 'friend' | 'convert';
const TABS: { value: Tab; label: string }[] = [
  { value: 'split', label: 'Split a bill' }, { value: 'unit', label: 'Which pack is cheaper' }, { value: 'rent', label: 'Share the rent' },
  { value: 'tip', label: 'Tip and service' }, { value: 'friend', label: 'Loan to a friend' }, { value: 'convert', label: 'Convert money' },
];
const n = (v: number | null) => v ?? 0;

/** Small helpers for everyday money moments. Everything stays on this device. */
export function Everyday() {
  const [tab, setTab] = usePersisted<Tab>('everyday.tab', 'split');
  return (
    <div className="page">
      <PageHeader title="Everyday helpers" badge={<Badge tone="accent">Quick</Badge>}
        subtitle="Split a bill with friends, find the cheaper pack, share rent fairly, work out a tip, write a repayment plan for a loan to a friend, or convert money at a rate you type." />
      <Tabs label="Everyday helper" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'split' && <SplitTool />}{tab === 'unit' && <UnitTool />}{tab === 'rent' && <RentTool />}
        {tab === 'tip' && <TipTool />}{tab === 'friend' && <FriendTool />}{tab === 'convert' && <ConvertTool />}
      </div>
    </div>
  );
}

function SplitTool() {
  const cur = useSettings().settings.currency;
  const [people, setPeople] = usePersisted<Person[]>('everyday.split', [{ name: 'Asha', paid: 3000, weight: 1 }, { name: 'Ben', paid: 0, weight: 1 }, { name: 'Chen', paid: 900, weight: 1 }]);
  const r = splitBill(people);
  const set = (i: number, p: Partial<Person>) => setPeople(people.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Who paid what" subtitle="Enter what each person paid. Shares are equal unless you change the weight (2 = pays double).">
        <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th className="num">Paid</th><th className="num">Share weight</th><th /></tr></thead>
          <tbody>{people.map((p, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Person ${i + 1} name`} value={p.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${p.name} paid`} value={p.paid} min={0} onChange={(v) => set(i, { paid: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`${p.name} weight`} value={p.weight} min={0} onChange={(v) => set(i, { weight: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${p.name}`} onClick={() => setPeople(people.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setPeople([...people, { name: `Person ${people.length + 1}`, paid: 0, weight: 1 }])}><Plus size={14} aria-hidden="true" /> Add a person</button>
      </Card>
      <Kpi label="Total spent" value={fmtMoney(r.total, cur)} />
      <Card title="Who pays whom">
        {r.transfers.length ? <ul style={{ margin: 0, paddingLeft: 18 }}>{r.transfers.map((t, i) => <li key={i}><b>{t.from}</b> pays <b>{t.to}</b> {fmtMoney(t.amount, cur, 2)}</li>)}</ul> : <p className="faint" style={{ margin: 0 }}>Everyone is even.</p>}
      </Card>
    </div>
  );
}

function UnitTool() {
  const cur = useSettings().settings.currency;
  const [packs, setPacks] = usePersisted<Pack[]>('everyday.packs', [{ name: 'Small pack', price: 50, amount: 100 }, { name: 'Family pack', price: 190, amount: 500 }, { name: 'Bulk bag', price: 340, amount: 1000 }]);
  const rows = unitPrices(packs);
  const set = (i: number, p: Partial<Pack>) => setPacks(packs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Compare packs" subtitle="Use the same unit for every pack (grams, litres, pieces)">
        <div className="table-wrap"><table className="table"><thead><tr><th>Pack</th><th className="num">Price</th><th className="num">Amount</th><th /></tr></thead>
          <tbody>{packs.map((p, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Pack ${i + 1} name`} value={p.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${p.name} price`} value={p.price} min={0} onChange={(v) => set(i, { price: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`${p.name} amount`} value={p.amount} min={0} onChange={(v) => set(i, { amount: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${p.name}`} onClick={() => setPacks(packs.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setPacks([...packs, { name: `Pack ${packs.length + 1}`, price: 0, amount: 1 }])}><Plus size={14} aria-hidden="true" /> Add a pack</button>
      </Card>
      {rows.length > 0 && <Card title="Cheapest first" flush><div className="table-wrap"><table className="table"><thead><tr><th>Pack</th><th className="num">Price per unit</th><th className="num">More than the best</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}{r.best && <> <Badge tone="pos">Best value</Badge></>}</td><td className="num">{fmtMoney(r.perUnit, cur, 2)}</td><td className="num">{r.best ? '—' : `+${r.moreThanBestPct.toFixed(0)}%`}</td></tr>)}</tbody></table></div></Card>}
    </div>
  );
}

function RentTool() {
  const cur = useSettings().settings.currency;
  const [rent, setRent] = usePersisted<number | null>('everyday.rent.total', 30000);
  const [rooms, setRooms] = usePersisted<Room[]>('everyday.rent.rooms', [{ name: 'Big room', size: 180, extra: 15 }, { name: 'Middle room', size: 140, extra: 0 }, { name: 'Small room', size: 100, extra: 0 }]);
  const rows = rentByRoom(n(rent), rooms);
  const set = (i: number, p: Partial<Room>) => setRooms(rooms.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Share the rent by room" subtitle="Bigger rooms pay more. Add a percentage for extras such as an attached bathroom or a balcony.">
        <NumberField label="Total rent a month" value={rent} onChange={setRent} min={0} />
        <div className="table-wrap mt"><table className="table"><thead><tr><th>Room</th><th className="num">Size</th><th className="num">Extras (% more)</th><th /></tr></thead>
          <tbody>{rooms.map((r, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Room ${i + 1} name`} value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${r.name} size`} value={r.size} min={0} onChange={(v) => set(i, { size: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`${r.name} extras`} value={r.extra} min={0} onChange={(v) => set(i, { extra: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${r.name}`} onClick={() => setRooms(rooms.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setRooms([...rooms, { name: `Room ${rooms.length + 1}`, size: 100, extra: 0 }])}><Plus size={14} aria-hidden="true" /> Add a room</button>
      </Card>
      <div className="grid cols-3">{rows.map((r) => <Kpi key={r.name} label={r.name} value={fmtMoney(r.share, cur)} hint={`${r.pct.toFixed(0)}% of the rent`} />)}</div>
    </div>
  );
}

function TipTool() {
  const cur = useSettings().settings.currency;
  const [bill, setBill] = usePersisted<number | null>('everyday.tip.bill', 2000);
  const [tip, setTip] = usePersisted<number | null>('everyday.tip.pct', 10);
  const [svc, setSvc] = usePersisted<number | null>('everyday.tip.svc', 0);
  const [people, setPeople] = usePersisted<number | null>('everyday.tip.people', 4);
  const r = tipSplit(n(bill), n(tip), n(svc), Math.max(1, n(people)));
  return (
    <div className="stack">
      <Card title="Tip and service charge"><div className="grid cols-4">
        <NumberField label="Bill" value={bill} onChange={setBill} min={0} />
        <NumberField label="Tip (%)" value={tip} onChange={setTip} min={0} max={100} />
        <NumberField label="Service charge added (%)" value={svc} onChange={setSvc} min={0} max={100} />
        <NumberField label="People sharing" value={people} onChange={setPeople} min={1} />
      </div></Card>
      <div className="grid cols-3"><Kpi label="Tip" value={fmtMoney(r.tip, cur, 2)} /><Kpi label="Everything together" value={fmtMoney(r.total, cur, 2)} /><Kpi label="Each person pays" value={fmtMoney(r.each, cur, 2)} /></div>
    </div>
  );
}

function FriendTool() {
  const cur = useSettings().settings.currency;
  const [amount, setAmount] = usePersisted<number | null>('everyday.fl.amount', 50000);
  const [rate, setRate] = usePersisted<number | null>('everyday.fl.rate', 0);
  const [months, setMonths] = usePersisted<number | null>('everyday.fl.months', 10);
  const [lender, setLender] = usePersisted('everyday.fl.lender', 'Lender name');
  const [borrower, setBorrower] = usePersisted('everyday.fl.borrower', 'Borrower name');
  const m = Math.max(1, Math.round(n(months)));
  const p = friendLoanPlan(n(amount), n(rate), m);
  const csv = ['Month,Payment,Interest,Principal,Balance', ...p.rows.map((r) => [r.month, r.payment.toFixed(2), r.interest.toFixed(2), r.principal.toFixed(2), r.balance.toFixed(2)].join(','))].join('\r\n');
  return (
    <div className="stack">
      <Card title="A written repayment plan" subtitle="Writing it down keeps friendships easy" actions={<button className="btn sm" onClick={() => downloadFile('repayment-plan.csv', csv)}>CSV</button>}>
        <div className="grid cols-3">
          <Field label="Lender"><input className="input" value={lender} onChange={(e) => setLender(e.target.value)} /></Field>
          <Field label="Borrower"><input className="input" value={borrower} onChange={(e) => setBorrower(e.target.value)} /></Field>
          <NumberField label="Amount" value={amount} onChange={setAmount} min={0} />
          <NumberField label="Interest a year (%)" value={rate} onChange={setRate} min={0} max={100} hint="0 for an interest-free loan." />
          <NumberField label="Months to repay" value={months} onChange={setMonths} min={1} max={120} />
        </div>
      </Card>
      <Callout tone="info">{borrower} repays {lender} {fmtMoney(p.payment, cur, 2)} a month for {m} months{p.totalInterest > 0.005 ? `, ${fmtMoney(p.totalInterest, cur, 2)} of it interest` : ', with no interest'}.</Callout>
      <Card title="Month by month" flush><div className="table-wrap"><table className="table"><thead><tr><th>Month</th><th className="num">Payment</th><th className="num">Interest</th><th className="num">Left to repay</th></tr></thead>
        <tbody>{p.rows.map((r) => <tr key={r.month}><td>{r.month}</td><td className="num">{fmtMoney(r.payment, cur, 2)}</td><td className="num">{fmtMoney(r.interest, cur, 2)}</td><td className="num">{fmtMoney(r.balance, cur, 2)}</td></tr>)}</tbody></table></div></Card>
    </div>
  );
}

function ConvertTool() {
  const [amount, setAmount] = usePersisted<number | null>('everyday.fx.amount', 100);
  const [rate, setRate] = usePersisted<number | null>('everyday.fx.rate', 83);
  const [from, setFrom] = usePersisted('everyday.fx.from', 'USD');
  const [to, setTo] = usePersisted('everyday.fx.to', 'INR');
  const out = convert(n(amount), n(rate));
  const fmt = (v: number, c: string) => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: c.trim().toUpperCase() || 'USD', maximumFractionDigits: 2 }).format(v); } catch { return `${v.toFixed(2)} ${c}`; } };
  return (
    <div className="stack">
      <Card title="Convert money" subtitle="Type today’s rate from your bank or a trusted source. Nothing is fetched online.">
        <div className="grid cols-4">
          <NumberField label="Amount" value={amount} onChange={setAmount} min={0} />
          <Field label="From (currency code)"><input className="input" maxLength={3} value={from} onChange={(e) => setFrom(e.target.value.toUpperCase())} /></Field>
          <Field label="To (currency code)"><input className="input" maxLength={3} value={to} onChange={(e) => setTo(e.target.value.toUpperCase())} /></Field>
          <NumberField label={`1 ${from || '…'} equals ${to || '…'}`} value={rate} onChange={setRate} min={0} />
        </div>
      </Card>
      <div className="grid cols-2"><Kpi label={`${fmt(n(amount), from)} is`} value={fmt(out, to)} /><Kpi label={`1 ${to || '…'} is`} value={n(rate) > 0 ? fmt(1 / n(rate), from) : '—'} /></div>
    </div>
  );
}
