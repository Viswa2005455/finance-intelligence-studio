import { Plus, Trash2 } from 'lucide-react';
import { Badge, Callout, Card, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { acquisition, compareSuppliers, customerValue, funnel, loanVsEquity, newShop, pricingTests, productProfit, projection, reorder, seasonality, staffCost, type Channel, type Shift, type Supplier } from '../lib/growth';
import { fmtMoney } from '../lib/format';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'cust' | 'funnel' | 'season' | 'buy' | 'staff' | 'shop' | 'fund' | 'plan' | 'price' | 'products';
const TABS: { value: Tab; label: string }[] = [
  { value: 'cust', label: 'Customers' }, { value: 'funnel', label: 'Sales funnel' }, { value: 'season', label: 'Seasons' }, { value: 'buy', label: 'Buying and stock' }, { value: 'staff', label: 'Staff cost' },
  { value: 'shop', label: 'New shop' }, { value: 'fund', label: 'Loan or equity' }, { value: 'plan', label: '3-year plan' }, { value: 'price', label: 'Price tests' }, { value: 'products', label: 'Product profit' },
];
const n = (v: number | null) => v ?? 0;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ACC = '#4f6bed', GOOD = '#16a34a', BAD = '#dc2626';

/** Tools for growing a small business. Every figure is typed by you and stays on this device. */
export function GrowthTools() {
  const [tab, setTab] = usePersisted<Tab>('growth.tab', 'cust');
  return (
    <div className="page">
      <PageHeader title="Growth tools" badge={<Badge tone="accent">Small business</Badge>}
        subtitle="What a customer is worth, where the sales funnel leaks, which months are busy, which supplier is cheapest, whether a new shop pays back, and how to price and fund growth." />
      <Tabs label="Growth tool" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'cust' && <Customers />}{tab === 'funnel' && <Funnel />}{tab === 'season' && <Seasons />}{tab === 'buy' && <Buying />}{tab === 'staff' && <Staff />}
        {tab === 'shop' && <Shop />}{tab === 'fund' && <Fund />}{tab === 'plan' && <Plan />}{tab === 'price' && <Price />}{tab === 'products' && <Products />}
      </div>
    </div>
  );
}

function Customers() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('growth.cust', { avgOrder: 1000, ordersPerYear: 4, marginPct: 30, lifetimeYears: 3, acquisitionCost: 1200 });
  const [ch, setCh] = usePersisted<Channel[]>('growth.channels', [{ name: 'Online ads', spend: 50000, customers: 40 }, { name: 'Referrals', spend: 10000, customers: 25 }, { name: 'Flyers', spend: 15000, customers: 6 }]);
  const c = customerValue(v), a = acquisition(ch);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  const set = (i: number, p: Partial<Channel>) => setCh(ch.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="What a customer is worth" subtitle="Lifetime value compared with what it costs to win them"><div className="grid cols-3">
        {f('avgOrder', 'Average order')}{f('ordersPerYear', 'Orders a year')}{f('marginPct', 'Margin on each order (%)')}{f('lifetimeYears', 'Years a customer stays')}{f('acquisitionCost', 'Cost to win one customer')}
      </div></Card>
      <div className="grid cols-4"><Kpi label="Lifetime value" value={fmtMoney(c.lifetimeValue, cur)} /><Kpi label="Value ÷ cost to win" value={Number.isFinite(c.ratio) ? `${c.ratio.toFixed(1)}×` : '—'} /><Kpi label="Wins its cost back in" value={Number.isFinite(c.paybackMonths) ? `${c.paybackMonths.toFixed(0)} months` : '—'} /><Kpi label="Verdict" value={c.verdict} /></div>
      <p className="faint" style={{ fontSize: 12.5 }}>A common rule of thumb is a value of at least 3 times the cost to win a customer.</p>
      <Card title="Cost to win a customer, by channel">
        <div className="table-wrap"><table className="table"><thead><tr><th>Channel</th><th className="num">Spend</th><th className="num">New customers</th><th className="num">Cost each</th><th /></tr></thead>
          <tbody>{a.rows.map((r, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Channel ${i + 1}`} value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${r.name} spend`} value={r.spend} min={0} onChange={(x) => set(i, { spend: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${r.name} customers`} value={r.customers} min={0} onChange={(x) => set(i, { customers: n(x) })} /></td>
              <td className="num">{r.cac === null ? '—' : <>{fmtMoney(r.cac, cur)} {r.name === a.best && <Badge tone="pos">Cheapest</Badge>}{r.name === a.worst && <Badge tone="neg">Dearest</Badge>}</>}</td>
              <td><button className="btn sm ghost" aria-label={`Remove ${r.name}`} onClick={() => setCh(ch.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setCh([...ch, { name: '', spend: 0, customers: 0 }])}><Plus size={14} aria-hidden="true" /> Add a channel</button>
        {a.blended !== null && <p style={{ marginBottom: 0 }}>Blended cost per new customer: <b>{fmtMoney(a.blended, cur)}</b></p>}
      </Card>
    </div>
  );
}

function Funnel() {
  const cur = useSettings().settings.currency;
  const [stages, setStages] = usePersisted<{ name: string; count: number }[]>('growth.funnel', [{ name: 'Visitors', count: 5000 }, { name: 'Enquiries', count: 400 }, { name: 'Quotes', count: 150 }, { name: 'Customers', count: 30 }]);
  const [spend, setSpend] = usePersisted<number | null>('growth.funnel.spend', 40000);
  const f = funnel(stages, n(spend));
  const set = (i: number, p: Partial<{ name: string; count: number }>) => setStages(stages.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Sales funnel" subtitle="How many people reach each step, and where you lose them">
        <div className="table-wrap"><table className="table"><thead><tr><th>Step</th><th className="num">People</th><th className="num">From the step before</th><th className="num">Of the start</th><th /></tr></thead>
          <tbody>{f.rows.map((r, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Step ${i + 1}`} value={r.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${r.name} people`} value={r.count} min={0} onChange={(x) => set(i, { count: n(x) })} /></td>
              <td className="num">{i === 0 ? '—' : `${r.stepPct.toFixed(1)}%`}</td><td className="num">{r.overallPct.toFixed(1)}%</td>
              <td><button className="btn sm ghost" aria-label={`Remove ${r.name}`} onClick={() => setStages(stages.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setStages([...stages, { name: '', count: 0 }])}><Plus size={14} aria-hidden="true" /> Add a step</button>
        <div className="mt"><NumberField label="Marketing spend for this period" value={spend} min={0} onChange={setSpend} /></div>
      </Card>
      {f.weakest && <Callout tone="warn" title={`Biggest leak: ${f.weakest}`}>This is where the fewest people move on. Fixing it usually pays more than getting more people in at the top.</Callout>}
      <div className="grid cols-2"><Kpi label="Cost per enquiry or lead" value={f.costPerLead === null ? '—' : fmtMoney(f.costPerLead, cur)} /><Kpi label="Cost per customer" value={f.costPerCustomer === null ? '—' : fmtMoney(f.costPerCustomer, cur)} /></div>
    </div>
  );
}

function Seasons() {
  const cur = useSettings().settings.currency;
  const [m, setM] = usePersisted<number[]>('growth.season', [80, 75, 90, 100, 110, 95, 85, 90, 120, 160, 190, 150].map((x) => x * 1000));
  const s = seasonality(m);
  const W = 560, H = 190, bw = (W - 20) / 12, max = Math.max(...s.index, 100);
  return (
    <div className="stack">
      <Card title="Seasonal sales" subtitle="Enter a year of monthly sales. An index of 100 is an average month."><div className="grid cols-4">
        {MONTHS.map((name, i) => <NumberField key={name} label={name} value={m[i]} min={0} onChange={(x) => setM(m.map((y, j) => (j === i ? n(x) : y)))} />)}
      </div></Card>
      <div className="grid cols-3"><Kpi label="Busiest month" value={MONTHS[s.peak]} hint={`${s.index[s.peak].toFixed(0)} index`} /><Kpi label="Quietest month" value={MONTHS[s.low]} hint={`${s.index[s.low].toFixed(0)} index`} /><Kpi label="Average month" value={fmtMoney(s.avg, cur)} /></div>
      <Card title="Month by month">
        <svg viewBox={`0 0 ${W} ${H + 26}`} role="img" aria-label="Seasonal index by month" style={{ width: '100%', maxWidth: 620 }}>
          <line x1="10" x2={W - 10} y1={H - (100 / max) * (H - 14)} y2={H - (100 / max) * (H - 14)} stroke="#94a3b8" strokeDasharray="4 3" />
          {s.index.map((v, i) => <g key={i}><rect x={10 + i * bw + 3} y={H - (Math.max(0, v) / max) * (H - 14)} width={bw - 6} height={(Math.max(0, v) / max) * (H - 14)} fill={v >= 100 ? GOOD : ACC} opacity="0.85" /><text x={10 + i * bw + bw / 2} y={H + 16} fontSize="10" textAnchor="middle" fill="currentColor">{MONTHS[i]}</text></g>)}
        </svg>
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>Green months sell above average. Plan stock, staff and cash around them. One year may not show the usual pattern.</p>
      </Card>
    </div>
  );
}

function Buying() {
  const cur = useSettings().settings.currency;
  const [sup, setSup] = usePersisted<Supplier[]>('growth.suppliers', [{ name: 'Supplier A', price: 100, shippingPerOrder: 3000, minOrder: 500 }, { name: 'Supplier B', price: 104, shippingPerOrder: 500, minOrder: 50 }]);
  const [need, setNeed] = usePersisted<number | null>('growth.need', 5000);
  const [size, setSize] = usePersisted<number | null>('growth.size', 500);
  const [r, setR] = usePersisted('growth.reorder', { yearlyDemand: 5000, leadDays: 10, safetyDays: 5, orderCost: 800, holdingCostPerUnit: 12 });
  const rows = compareSuppliers(sup, n(need), n(size));
  const ro = reorder(r);
  const set = (i: number, p: Partial<Supplier>) => setSup(sup.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const g = (k: keyof typeof r, label: string) => <NumberField label={label} value={r[k]} min={0} onChange={(x) => setR({ ...r, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Compare suppliers" subtitle="Price per unit is not the whole cost: add shipping and minimum orders">
        <div className="grid cols-2"><NumberField label="Units you need in a year" value={need} min={0} onChange={setNeed} /><NumberField label="Usual order size" value={size} min={1} onChange={setSize} /></div>
        <div className="table-wrap mt"><table className="table"><thead><tr><th>Supplier</th><th className="num">Price per unit</th><th className="num">Shipping per order</th><th className="num">Minimum order</th><th /></tr></thead>
          <tbody>{sup.map((s, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Supplier ${i + 1}`} value={s.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${s.name} price`} value={s.price} min={0} onChange={(x) => set(i, { price: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${s.name} shipping`} value={s.shippingPerOrder} min={0} onChange={(x) => set(i, { shippingPerOrder: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${s.name} minimum`} value={s.minOrder} min={0} onChange={(x) => set(i, { minOrder: n(x) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${s.name}`} onClick={() => setSup(sup.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setSup([...sup, { name: '', price: 0, shippingPerOrder: 0, minOrder: 1 }])}><Plus size={14} aria-hidden="true" /> Add a supplier</button>
      </Card>
      <Card title="Total yearly cost" flush><div className="table-wrap"><table className="table"><thead><tr><th>Supplier</th><th className="num">Orders</th><th className="num">Total</th><th className="num">Per unit, all in</th></tr></thead>
        <tbody>{rows.map((s, i) => <tr key={s.name + i}><td>{s.name} {i === 0 && rows.length > 1 && <Badge tone="pos">Cheapest</Badge>}</td><td className="num">{s.orders}</td><td className="num">{fmtMoney(s.total, cur)}</td><td className="num">{fmtMoney(s.perUnit, cur, 2)}</td></tr>)}</tbody></table></div></Card>
      <Card title="When and how much to reorder"><div className="grid cols-3">{g('yearlyDemand', 'Units sold in a year')}{g('leadDays', 'Days for a delivery to arrive')}{g('safetyDays', 'Spare days of stock')}{g('orderCost', 'Cost of placing one order')}{g('holdingCostPerUnit', 'Cost of keeping one unit for a year')}</div></Card>
      <div className="grid cols-3"><Kpi label="Order again when stock reaches" value={ro.reorderPoint.toLocaleString()} hint="units" /><Kpi label="Best order size" value={ro.eoq.toLocaleString()} hint="units (lowest total cost)" /><Kpi label="Orders a year" value={ro.ordersPerYear.toFixed(1)} /></div>
    </div>
  );
}

function Staff() {
  const cur = useSettings().settings.currency;
  const [sh, setSh] = usePersisted<Shift[]>('growth.shifts', [{ role: 'Cashier', staff: 2, hoursPerWeek: 40, hourlyWage: 120 }, { role: 'Stock and delivery', staff: 1, hoursPerWeek: 30, hourlyWage: 110 }]);
  const [on, setOn] = usePersisted<number | null>('growth.oncost', 12);
  const [sales, setSales] = usePersisted<number | null>('growth.staffsales', 400000);
  const r = staffCost(sh, n(on), n(sales));
  const set = (i: number, p: Partial<Shift>) => setSh(sh.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Staff cost" subtitle="Hours, wages and employer extras against monthly sales">
        <div className="table-wrap"><table className="table"><thead><tr><th>Role</th><th className="num">People</th><th className="num">Hours a week each</th><th className="num">Hourly wage</th><th /></tr></thead>
          <tbody>{sh.map((s, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Role ${i + 1}`} value={s.role} onChange={(e) => set(i, { role: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${s.role} people`} value={s.staff} min={0} onChange={(x) => set(i, { staff: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${s.role} hours`} value={s.hoursPerWeek} min={0} onChange={(x) => set(i, { hoursPerWeek: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${s.role} wage`} value={s.hourlyWage} min={0} onChange={(x) => set(i, { hourlyWage: n(x) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${s.role}`} onClick={() => setSh(sh.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setSh([...sh, { role: '', staff: 1, hoursPerWeek: 40, hourlyWage: 0 }])}><Plus size={14} aria-hidden="true" /> Add a role</button>
        <div className="grid cols-2 mt"><NumberField label="Employer extras on top of wages (%)" value={on} min={0} onChange={setOn} /><NumberField label="Sales a month" value={sales} min={0} onChange={setSales} /></div>
      </Card>
      <div className="grid cols-4"><Kpi label="Paid hours a week" value={r.hours.toLocaleString()} /><Kpi label="Cost a week" value={fmtMoney(r.weekly, cur)} /><Kpi label="Cost a month" value={fmtMoney(r.monthly, cur)} /><Kpi label="Share of sales" value={`${r.pctOfSales.toFixed(1)}%`} /></div>
    </div>
  );
}

function Shop() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('growth.shop', { setupCost: 1_500_000, monthlySales: 500000, grossMarginPct: 40, monthlyRent: 60000, monthlyStaff: 70000, monthlyOther: 20000, rampMonths: 8 });
  const r = newShop(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Will a new shop or branch pay back?" subtitle="Sales build up gradually after opening"><div className="grid cols-3">
        {f('setupCost', 'Set-up cost (fit-out, deposit, stock)')}{f('monthlySales', 'Sales a month once established')}{f('grossMarginPct', 'Gross margin (%)')}{f('monthlyRent', 'Rent a month')}{f('monthlyStaff', 'Staff a month')}{f('monthlyOther', 'Other costs a month')}{f('rampMonths', 'Months to reach full sales')}
      </div></Card>
      <div className="grid cols-4">
        <Kpi label="Profit a month when established" value={fmtMoney(r.matureProfit, cur)} /><Kpi label="Pays back in" value={r.payback === null ? 'Not within 10 years' : `${r.payback} months`} />
        <Kpi label="Cash you need up front" value={fmtMoney(r.cashNeeded, cur)} hint="Set-up plus early losses" /><Kpi label="Sales to cover monthly costs" value={Number.isFinite(r.breakEvenSales) ? fmtMoney(r.breakEvenSales, cur) : '—'} />
      </div>
      {r.matureProfit <= 0 && <Callout tone="warn" title="This shop loses money even when established">Margin or sales are too low for the monthly costs.</Callout>}
    </div>
  );
}

function Fund() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('growth.fund', { need: 2_000_000, loanRatePct: 12, years: 5, equityGivenPct: 15, valueAtEnd: 20_000_000 });
  const r = loanVsEquity(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Loan or equity?" subtitle="Borrowing costs interest. Selling a share costs part of every future profit."><div className="grid cols-3">
        {f('need', 'Money you need')}{f('loanRatePct', 'Loan interest (% a year)')}{f('years', 'Years')}{f('equityGivenPct', 'Share of the business you would give (%)')}{f('valueAtEnd', 'What the business may be worth at the end')}
      </div></Card>
      <div className="grid cols-3"><Kpi label="Loan: monthly payment" value={fmtMoney(r.emi, cur)} /><Kpi label="Loan: extra cost" value={fmtMoney(r.loanCost, cur)} /><Kpi label="Equity: value given away, above the money raised" value={fmtMoney(r.equityCost, cur)} /></div>
      <Callout tone="info" title={`On these numbers the ${r.cheaper} is cheaper`}>Equity has no monthly payment and shares the risk, but it costs more the better the business does. The end value is your own guess.</Callout>
    </div>
  );
}

function Plan() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('growth.plan', { revenue: 5_000_000, g1: 15, g2: 12, g3: 10, grossMarginPct: 45, opexPctOfRevenue: 32, taxPct: 25 });
  const rows = projection({ revenue: v.revenue, growthPct: [v.g1, v.g2, v.g3], grossMarginPct: v.grossMarginPct, opexPctOfRevenue: v.opexPctOfRevenue, taxPct: v.taxPct });
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Three-year projection" subtitle="A simple plan for a lender or for yourself"><div className="grid cols-4">
        {f('revenue', 'Sales this year')}{f('g1', 'Growth, year 1 (%)')}{f('g2', 'Growth, year 2 (%)')}{f('g3', 'Growth, year 3 (%)')}{f('grossMarginPct', 'Gross margin (%)')}{f('opexPctOfRevenue', 'Running costs (% of sales)')}{f('taxPct', 'Tax (% of profit)')}
      </div></Card>
      <Card title="Projection" flush><div className="table-wrap"><table className="table"><thead><tr><th>Year</th><th className="num">Sales</th><th className="num">Gross profit</th><th className="num">Running costs</th><th className="num">Tax</th><th className="num">Net profit</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.year}><td>{r.year}</td><td className="num">{fmtMoney(r.revenue, cur)}</td><td className="num">{fmtMoney(r.gross, cur)}</td><td className="num">{fmtMoney(r.opex, cur)}</td><td className="num">{fmtMoney(r.tax, cur)}</td><td className="num"><b>{fmtMoney(r.netProfit, cur)}</b></td></tr>)}</tbody></table></div></Card>
      <p className="faint" style={{ fontSize: 12.5 }}>A straight-line plan from your assumptions, not a forecast. Lenders will want to see how you reached the growth rates.</p>
    </div>
  );
}

function Price() {
  const cur = useSettings().settings.currency;
  const [cost, setCost] = usePersisted<number | null>('growth.price.cost', 70);
  const [t, setT] = usePersisted<{ price: number; units: number }[]>('growth.price.tests', [{ price: 100, units: 100 }, { price: 80, units: 130 }, { price: 120, units: 70 }]);
  const r = pricingTests(t, n(cost));
  const set = (i: number, p: Partial<{ price: number; units: number }>) => setT(t.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const topRev = r.rows.length ? r.rows.reduce((a, b) => (b.revenue > a.revenue ? b : a)).price : null;
  return (
    <div className="stack">
      <Card title="Price experiments" subtitle="Try different prices for a few weeks each and record what sold"><NumberField label="Cost of one unit" value={cost} min={0} onChange={setCost} />
        <div className="table-wrap mt"><table className="table"><thead><tr><th className="num">Price tried</th><th className="num">Units sold</th><th className="num">Sales</th><th className="num">Profit</th><th /></tr></thead>
          <tbody>{r.rows.map((x, i) => (
            <tr key={i}>
              <td><NumberField compact ariaLabel={`Test ${i + 1} price`} value={x.price} min={0} onChange={(v) => set(i, { price: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`Test ${i + 1} units`} value={x.units} min={0} onChange={(v) => set(i, { units: n(v) })} /></td>
              <td className="num">{fmtMoney(x.revenue, cur)}</td><td className="num">{fmtMoney(x.profit, cur)} {x.price === r.bestPrice && <Badge tone="pos">Most profit</Badge>}</td>
              <td><button className="btn sm ghost" aria-label={`Remove test ${i + 1}`} onClick={() => setT(t.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setT([...t, { price: 0, units: 0 }])}><Plus size={14} aria-hidden="true" /> Add a test</button></Card>
      {r.bestPrice !== null && topRev !== null && topRev !== r.bestPrice && <Callout tone="info" title="Most sales is not most profit">The price with the highest sales ({fmtMoney(topRev, cur)}) is not the one that earns the most profit ({fmtMoney(r.bestPrice, cur)}).</Callout>}
      <p className="faint" style={{ fontSize: 12.5 }}>Short tests can be skewed by season, promotions or stock-outs. Repeat before changing prices for good.</p>
    </div>
  );
}

function Products() {
  const cur = useSettings().settings.currency;
  const [items, setItems] = usePersisted<{ name: string; price: number; cost: number; units: number }[]>('growth.products', [
    { name: 'Product A', price: 250, cost: 200, units: 900 }, { name: 'Product B', price: 120, cost: 60, units: 400 }, { name: 'Product C', price: 900, cost: 700, units: 60 }]);
  const rows = productProfit(items);
  const set = (i: number, p: Partial<{ name: string; price: number; cost: number; units: number }>) => setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Profit per product" subtitle="Which products earn your money, and which only look busy">
        <div className="table-wrap"><table className="table"><thead><tr><th>Product</th><th className="num">Price</th><th className="num">Cost</th><th className="num">Units sold</th><th /></tr></thead>
          <tbody>{items.map((p, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Product ${i + 1}`} value={p.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              {(['price', 'cost', 'units'] as const).map((k) => <td key={k}><NumberField compact ariaLabel={`${p.name} ${k}`} value={p[k]} min={0} onChange={(x) => set(i, { [k]: n(x) })} /></td>)}
              <td><button className="btn sm ghost" aria-label={`Remove ${p.name}`} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setItems([...items, { name: '', price: 0, cost: 0, units: 0 }])}><Plus size={14} aria-hidden="true" /> Add a product</button>
      </Card>
      <Card title="Ranked by profit" flush><div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>Product</th><th className="num">Sales</th><th className="num">Margin</th><th className="num">Profit</th><th className="num">Share of profit</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.name + r.rank}><td>{r.rank}</td><td>{r.name}</td><td className="num">{fmtMoney(r.revenue, cur)}</td><td className="num">{r.marginPct.toFixed(0)}%</td><td className="num" style={{ color: r.profit < 0 ? BAD : undefined }}>{fmtMoney(r.profit, cur)}</td><td className="num">{r.shareOfProfitPct.toFixed(0)}%</td></tr>)}</tbody></table></div></Card>
    </div>
  );
}
