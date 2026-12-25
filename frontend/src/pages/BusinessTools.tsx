import { Plus, Printer, Trash2 } from 'lucide-react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { cashProjection, discountBreakEven, invoiceCsv, invoiceTotals, loanReadiness, netTaxPayable, payrollCost, type InvoiceLine, type Readiness, type TaxLine } from '../lib/bizTools';
import { downloadFile, fmtMoney } from '../lib/format';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'invoice' | 'payroll' | 'runway' | 'ready' | 'discount' | 'tax';
const TABS: { value: Tab; label: string }[] = [
  { value: 'invoice', label: 'Invoice maker' }, { value: 'payroll', label: 'Cost of a team' }, { value: 'runway', label: 'Cash runway' },
  { value: 'ready', label: 'Ready to borrow?' }, { value: 'discount', label: 'Cost of a discount' }, { value: 'tax', label: 'Sales tax to pay' },
];
const n = (v: number | null) => v ?? 0;

/** Tools for running a small business. Rates and rules are numbers you type; nothing assumes a country's law. */
export function BusinessTools() {
  const [tab, setTab] = usePersisted<Tab>('biz.tab', 'invoice');
  return (
    <div className="page">
      <PageHeader title="Business tools" badge={<Badge tone="accent">Small business</Badge>}
        subtitle="Make an invoice, see what your team really costs, how long your cash lasts, whether a lender would say yes, what a discount costs you and the sales tax you owe. Everything stays on this device." />
      <Tabs label="Business tool" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'invoice' && <InvoiceTool />}
        {tab === 'payroll' && <PayrollTool />}
        {tab === 'runway' && <RunwayTool />}
        {tab === 'ready' && <ReadyTool />}
        {tab === 'discount' && <DiscountTool />}
        {tab === 'tax' && <TaxTool />}
      </div>
    </div>
  );
}

function InvoiceTool() {
  const cur = useSettings().settings.currency;
  const [from, setFrom] = usePersisted('biz.inv.from', 'Your business name');
  const [to, setTo] = usePersisted('biz.inv.to', 'Customer name');
  const [no, setNo] = usePersisted('biz.inv.no', 'INV-001');
  const [lines, setLines] = usePersisted<InvoiceLine[]>('biz.inv.lines', [{ description: 'Service', qty: 1, price: 10000 }]);
  const [disc, setDisc] = usePersisted<number | null>('biz.inv.disc', 0);
  const [taxPct, setTaxPct] = usePersisted<number | null>('biz.inv.tax', 0);
  const [note, setNote] = usePersisted('biz.inv.note', 'Payment due within 15 days.');
  const t = invoiceTotals(lines, n(disc), n(taxPct));
  const set = (i: number, p: Partial<InvoiceLine>) => setLines(lines.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const today = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="stack">
      <Card className="no-print" title="Invoice details" actions={<span className="row" style={{ gap: 6 }}>
        <button className="btn" onClick={() => downloadFile(`${no || 'invoice'}.csv`, invoiceCsv(lines, t))}>CSV</button>
        <button className="btn primary" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Print / PDF</button></span>}>
        <div className="grid cols-3">
          <Field label="From (your business)"><input className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="To (customer)"><input className="input" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
          <Field label="Invoice number"><input className="input" value={no} onChange={(e) => setNo(e.target.value)} /></Field>
        </div>
        <div className="table-wrap mt"><table className="table"><thead><tr><th>Description</th><th className="num">Quantity</th><th className="num">Unit price</th><th /></tr></thead>
          <tbody>{lines.map((l, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Line ${i + 1} description`} value={l.description} onChange={(e) => set(i, { description: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`Line ${i + 1} quantity`} value={l.qty} min={0} onChange={(v) => set(i, { qty: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`Line ${i + 1} unit price`} value={l.price} min={0} onChange={(v) => set(i, { price: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <div className="row mt" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <button className="btn sm" onClick={() => setLines([...lines, { description: '', qty: 1, price: 0 }])}><Plus size={14} aria-hidden="true" /> Add a line</button>
          <NumberField label="Discount (%)" value={disc} onChange={setDisc} min={0} max={100} />
          <NumberField label="Tax (%)" value={taxPct} onChange={setTaxPct} min={0} max={100} hint="Type your local rate, or leave 0." />
        </div>
        <Field label="Note at the bottom"><input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      </Card>
      <div className="card" aria-label="Invoice preview" style={{ padding: 20 }}>
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}><div><b style={{ fontSize: 20 }}>Invoice {no}</b><div className="faint">{today}</div></div><div style={{ textAlign: 'right' }}><b>{from}</b></div></div>
        <p style={{ margin: '14px 0 6px' }}>Bill to: <b>{to}</b></p>
        <div className="table-wrap"><table className="table"><thead><tr><th>Description</th><th className="num">Qty</th><th className="num">Unit price</th><th className="num">Amount</th></tr></thead>
          <tbody>{lines.map((l, i) => <tr key={i}><td>{l.description}</td><td className="num">{l.qty}</td><td className="num">{fmtMoney(l.price, cur, 2)}</td><td className="num">{fmtMoney(l.qty * l.price, cur, 2)}</td></tr>)}
            <tr><td colSpan={3}>Subtotal</td><td className="num">{fmtMoney(t.subtotal, cur, 2)}</td></tr>
            {t.discount > 0 && <tr><td colSpan={3}>Discount ({n(disc)}%)</td><td className="num">{fmtMoney(-t.discount, cur, 2)}</td></tr>}
            {t.tax > 0 && <tr><td colSpan={3}>Tax ({n(taxPct)}%)</td><td className="num">{fmtMoney(t.tax, cur, 2)}</td></tr>}
            <tr><td colSpan={3}><b>Total due</b></td><td className="num"><b>{fmtMoney(t.total, cur, 2)}</b></td></tr></tbody></table></div>
        <p className="faint" style={{ marginBottom: 0 }}>{note}</p>
      </div>
    </div>
  );
}

function PayrollTool() {
  const cur = useSettings().settings.currency;
  const [head, setHead] = usePersisted<number | null>('biz.pay.head', 5);
  const [gross, setGross] = usePersisted<number | null>('biz.pay.gross', 50000);
  const [pct, setPct] = usePersisted<number | null>('biz.pay.pct', 13);
  const [ben, setBen] = usePersisted<number | null>('biz.pay.ben', 2000);
  const [one, setOne] = usePersisted<number | null>('biz.pay.one', 50000);
  const r = payrollCost({ headcount: n(head), grossMonthly: n(gross), employerContribPct: n(pct), benefitsMonthly: n(ben), oneOffYearly: n(one) });
  return (
    <div className="stack">
      <Card title="What your team really costs" subtitle="Salary is only part of it">
        <div className="grid cols-3">
          <NumberField label="People" value={head} onChange={setHead} min={0} />
          <NumberField label="Salary each, a month" value={gross} onChange={setGross} min={0} />
          <NumberField label="Employer contributions (% of salary)" value={pct} onChange={setPct} min={0} max={100} hint="Pension, insurance and payroll taxes you pay as the employer. Check your country’s rate." />
          <NumberField label="Benefits each, a month" value={ben} onChange={setBen} min={0} />
          <NumberField label="Bonus and extras each, a year" value={one} onChange={setOne} min={0} />
        </div>
      </Card>
      <div className="grid cols-4">
        <Kpi label="One person costs a month" value={fmtMoney(r.perPersonMonthly, cur)} />
        <Kpi label="One person costs a year" value={fmtMoney(r.perPersonYearly, cur)} />
        <Kpi label="Team a month" value={fmtMoney(r.monthly, cur)} />
        <Kpi label="Team a year" value={fmtMoney(r.yearly, cur)} hint={`${(r.overheadShare * 100).toFixed(0)}% on top of salary`} />
      </div>
    </div>
  );
}

function RunwayTool() {
  const cur = useSettings().settings.currency;
  const [cash, setCash] = usePersisted<number | null>('biz.run.cash', 600000);
  const [inc, setInc] = usePersisted<number | null>('biz.run.inc', 150000);
  const [cost, setCost] = usePersisted<number | null>('biz.run.cost', 220000);
  const [g, setG] = usePersisted<number | null>('biz.run.g', 3);
  const r = cashProjection(n(cash), n(inc), n(cost), Math.min(100, Math.max(-50, n(g))), 36);
  const W = 640, H = 220, P = 36;
  const vals = r.points.map((p) => p.cash);
  const lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
  const x = (m: number) => P + (m / Math.max(1, r.points.length - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
  return (
    <div className="stack">
      <Card title="Cash runway" subtitle="How many months the cash lasts at today’s income and costs">
        <div className="grid cols-4">
          <NumberField label="Cash now" value={cash} onChange={setCash} min={0} />
          <NumberField label="Money in each month" value={inc} onChange={setInc} min={0} />
          <NumberField label="Money out each month" value={cost} onChange={setCost} min={0} />
          <NumberField label="Income growth a month (%)" value={g} onChange={setG} min={-50} max={100} />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Cash runs out in" value={r.outAt ? `${r.outAt} months` : 'Not within 3 years'} />
        <Kpi label="Lowest cash" value={fmtMoney(r.lowest, cur)} />
        <Kpi label="Monthly gap now" value={fmtMoney(n(inc) - n(cost), cur)} />
      </div>
      <Card title="Cash over time">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Line chart of cash by month" style={{ width: '100%', height: 'auto' }}>
          <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity={0.3} strokeDasharray="4 4" />
          <polyline fill="none" stroke="var(--accent, #4f46e5)" strokeWidth={2.5} points={r.points.map((p) => `${x(p.month)},${y(p.cash)}`).join(' ')} />
          <text x={P} y={14} fontSize={11} fill="currentColor">{fmtMoney(hi, cur)}</text>
          <text x={P} y={H - 8} fontSize={11} fill="currentColor">Month 0</text>
          <text x={W - P} y={H - 8} fontSize={11} fill="currentColor" textAnchor="end">Month {r.points.length - 1}</text>
        </svg>
      </Card>
      {r.outAt && <Callout tone="warn">At this pace the money runs out in month {r.outAt}. Cut costs, raise income or arrange funding before then.</Callout>}
    </div>
  );
}

function ReadyTool() {
  const [v, setV] = usePersisted<Readiness>('biz.ready', { yearsTrading: 2, marginPct: 8, debtServiceCover: 1.3, debtToEquity: 1.5, creditBand: 'fair', hasCollateral: false, recordsUpToDate: true });
  const r = loanReadiness(v);
  const tone = r.verdict === 'Ready' ? 'success' : r.verdict === 'Nearly ready' ? 'info' : 'warn';
  return (
    <div className="stack">
      <Card title="Would a lender say yes?" subtitle="A checklist of what lenders usually look at">
        <div className="grid cols-3">
          <NumberField label="Years in business" value={v.yearsTrading} onChange={(x) => setV({ ...v, yearsTrading: n(x) })} min={0} />
          <NumberField label="Profit margin (%)" value={v.marginPct} onChange={(x) => setV({ ...v, marginPct: n(x) })} />
          <NumberField label="Earnings ÷ loan payments (times)" value={v.debtServiceCover} onChange={(x) => setV({ ...v, debtServiceCover: n(x) })} min={0} hint="1.25 means earnings cover payments 1.25 times." />
          <NumberField label="Debt ÷ owners’ money (times)" value={v.debtToEquity} onChange={(x) => setV({ ...v, debtToEquity: n(x) })} min={0} />
          <Field label="Credit record"><select className="input" value={v.creditBand} onChange={(e) => setV({ ...v, creditBand: e.target.value as Readiness['creditBand'] })}><option value="strong">Strong</option><option value="fair">Fair</option><option value="weak">Weak or late payments</option></select></Field>
          <div className="stack" style={{ gap: 6 }}>
            <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={v.hasCollateral} onChange={(e) => setV({ ...v, hasCollateral: e.target.checked })} /> I can offer security</label>
            <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={v.recordsUpToDate} onChange={(e) => setV({ ...v, recordsUpToDate: e.target.checked })} /> My books and filings are up to date</label>
          </div>
        </div>
      </Card>
      <Callout tone={tone} title={`${r.verdict}: ${r.score} out of 100`}>This is a guide to what to fix before applying, not a lender’s decision.</Callout>
      <Card title="Where the points come from" flush><div className="table-wrap"><table className="table"><thead><tr><th>Check</th><th className="num">Points</th><th>What would help</th></tr></thead>
        <tbody>{r.points.map((p) => <tr key={p.label}><td>{p.label}</td><td className="num">{p.got} / {p.of}</td><td className="faint">{p.tip ?? 'Good'}</td></tr>)}</tbody></table></div></Card>
    </div>
  );
}

function DiscountTool() {
  const cur = useSettings().settings.currency;
  const [price, setPrice] = usePersisted<number | null>('biz.disc.price', 1000);
  const [cost, setCost] = usePersisted<number | null>('biz.disc.cost', 600);
  const [d, setD] = usePersisted<number | null>('biz.disc.d', 15);
  const r = discountBreakEven(n(price), n(cost), n(d));
  return (
    <div className="stack">
      <Card title="What a discount really costs" subtitle="How many more sales you need just to earn the same profit">
        <div className="grid cols-3">
          <NumberField label="Selling price" value={price} onChange={setPrice} min={0} />
          <NumberField label="Your cost per unit" value={cost} onChange={setCost} min={0} />
          <NumberField label="Discount (%)" value={d} onChange={setD} min={0} max={100} />
        </div>
      </Card>
      {r ? <div className="grid cols-3">
        <Kpi label="Profit per unit now" value={fmtMoney(r.margin, cur)} />
        <Kpi label="Profit per unit after discount" value={fmtMoney(r.newMargin, cur)} />
        <Kpi label="Extra sales needed" value={`${r.extraSalesPct.toFixed(0)}%`} hint="Just to stand still" />
      </div> : <Callout tone="warn">At this discount there is no profit on each sale, so no number of extra sales makes it back.</Callout>}
    </div>
  );
}

function TaxTool() {
  const cur = useSettings().settings.currency;
  const [sales, setSales] = usePersisted<TaxLine[]>('biz.tax.sales', [{ label: 'Sales at standard rate', net: 1_000_000, ratePct: 18 }]);
  const [buys, setBuys] = usePersisted<TaxLine[]>('biz.tax.buys', [{ label: 'Purchases and costs', net: 600_000, ratePct: 18 }]);
  const r = netTaxPayable(sales, buys);
  const editor = (title: string, list: TaxLine[], setList: (l: TaxLine[]) => void) => (
    <Card title={title}>
      <div className="table-wrap"><table className="table"><thead><tr><th>Label</th><th className="num">Amount before tax</th><th className="num">Rate (%)</th><th /></tr></thead>
        <tbody>{list.map((l, i) => (
          <tr key={i}>
            <td><input className="input" aria-label={`${title} ${i + 1} label`} value={l.label} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} /></td>
            <td><NumberField compact ariaLabel={`${title} ${i + 1} amount`} value={l.net} min={0} onChange={(v) => setList(list.map((x, j) => (j === i ? { ...x, net: n(v) } : x)))} /></td>
            <td><NumberField compact ariaLabel={`${title} ${i + 1} rate`} value={l.ratePct} min={0} max={100} onChange={(v) => setList(list.map((x, j) => (j === i ? { ...x, ratePct: n(v) } : x)))} /></td>
            <td><button className="btn sm ghost" aria-label={`Remove ${l.label}`} onClick={() => setList(list.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
          </tr>))}</tbody></table></div>
      <button className="btn sm mt" onClick={() => setList([...list, { label: 'New line', net: 0, ratePct: 0 }])}><Plus size={14} aria-hidden="true" /> Add a line</button>
    </Card>
  );
  return (
    <div className="stack">
      {editor('Sales', sales, setSales)}
      {editor('Purchases', buys, setBuys)}
      <div className="grid cols-3">
        <Kpi label="Tax you charged" value={fmtMoney(r.output, cur)} />
        <Kpi label="Tax you paid" value={fmtMoney(r.input, cur)} />
        <Kpi label={r.payable >= 0 ? 'To pay over' : 'Credit to carry forward'} value={fmtMoney(Math.abs(r.payable), cur)} />
      </div>
      <p className="faint" style={{ fontSize: 12.5 }}>Works for GST, VAT or sales tax. Type the rates your country uses. Some purchases cannot be claimed, so check the rules. For Indian GST returns use the GST page.</p>
    </div>
  );
}
