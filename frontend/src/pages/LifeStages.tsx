import { Plus, Trash2 } from 'lucide-react';
import { Badge, Callout, Card, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney } from '../lib/format';
import { PRESETS, budgetTotals, carCost, fire, firstJob, jobLossRunway, retirementIncome, type BudgetItem } from '../lib/lifeStages';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'event' | 'first' | 'car' | 'job' | 'retire' | 'fire';
const TABS: { value: Tab; label: string }[] = [
  { value: 'event', label: 'Event budgets' }, { value: 'first', label: 'First job' }, { value: 'car', label: 'Buying a car' },
  { value: 'job', label: 'If I lose my job' }, { value: 'retire', label: 'Retirement income' }, { value: 'fire', label: 'Retire early' },
];
const n = (v: number | null) => v ?? 0;

/** Planners for big moments in life. Every figure is typed by you and stays on this device. */
export function LifeStages() {
  const [tab, setTab] = usePersisted<Tab>('life.tab', 'event');
  return (
    <div className="page">
      <PageHeader title="Life stages" badge={<Badge tone="accent">Planning ahead</Badge>}
        subtitle="Budget a wedding, a baby or a move, see what a first salary leaves, what a car really costs, how long savings last without a job, and what a retirement pot can pay." />
      <Tabs label="Life stage planner" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'event' && <EventTool />}{tab === 'first' && <FirstJob />}{tab === 'car' && <CarTool />}
        {tab === 'job' && <JobLoss />}{tab === 'retire' && <Retire />}{tab === 'fire' && <FireTool />}
      </div>
    </div>
  );
}

function EventTool() {
  const cur = useSettings().settings.currency;
  const [kind, setKind] = usePersisted('life.event.kind', 'Wedding');
  const [all, setAll] = usePersisted<Record<string, BudgetItem[]>>('life.event.items', {});
  const items = all[kind] ?? PRESETS[kind].map((name) => ({ name, planned: 0, paid: 0 }));
  const save = (next: BudgetItem[]) => setAll({ ...all, [kind]: next });
  const set = (i: number, p: Partial<BudgetItem>) => save(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const t = budgetTotals(items);
  return (
    <div className="stack">
      <Tabs label="Event" value={kind} onChange={setKind} options={Object.keys(PRESETS).map((k) => ({ value: k, label: k }))} />
      <Card title={`${kind} budget`} subtitle="Planned is what you expect to spend; paid is what has left your account">
        <div className="table-wrap"><table className="table"><thead><tr><th>Item</th><th className="num">Planned</th><th className="num">Paid</th><th /></tr></thead>
          <tbody>{items.map((x, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Item ${i + 1}`} value={x.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${x.name} planned`} value={x.planned} min={0} onChange={(v) => set(i, { planned: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`${x.name} paid`} value={x.paid} min={0} onChange={(v) => set(i, { paid: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${x.name}`} onClick={() => save(items.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => save([...items, { name: '', planned: 0, paid: 0 }])}><Plus size={14} aria-hidden="true" /> Add an item</button>
      </Card>
      <div className="grid cols-3"><Kpi label="Planned" value={fmtMoney(t.planned, cur)} /><Kpi label="Paid so far" value={fmtMoney(t.paid, cur)} hint={`${t.pctPaid.toFixed(0)}% of plan`} /><Kpi label="Still to pay" value={fmtMoney(t.remaining, cur)} /></div>
      {t.over.length > 0 && <Callout tone="warn" title="Over plan">Already paid more than planned for: {t.over.join(', ')}.</Callout>}
    </div>
  );
}

function FirstJob() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('life.first', { grossMonthly: 50000, taxPct: 5, deductionsPct: 12, rent: 15000, essentials: 10000 });
  const r = firstJob(v);
  const f = (k: keyof typeof v, label: string, hint?: string) => <NumberField label={label} value={v[k]} min={0} hint={hint} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="What a first salary leaves" subtitle="Read the payslip: the tax and deduction lines show the percentages"><div className="grid cols-3">
        {f('grossMonthly', 'Salary before deductions, a month')}{f('taxPct', 'Income tax (% of salary)')}{f('deductionsPct', 'Retirement fund and other deductions (%)')}{f('rent', 'Rent')}{f('essentials', 'Food, transport, phone and bills')}
      </div></Card>
      <div className="grid cols-3"><Kpi label="Take-home pay" value={fmtMoney(r.takeHome, cur)} /><Kpi label="Left after essentials" value={fmtMoney(r.free, cur)} /><Kpi label="Share you could save" value={`${r.savePct.toFixed(0)}%`} /></div>
      {r.free < 0 && <Callout tone="warn">Costs are higher than take-home pay. Look at rent first: it is usually the biggest lever.</Callout>}
    </div>
  );
}

function CarTool() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('life.car', { price: 1_000_000, downPct: 20, ratePct: 9, loanYears: 5, insuranceYearly: 30000, fuelMonthly: 6000, serviceYearly: 12000, ownYears: 5, resalePct: 45 });
  const r = carCost(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="What a car really costs"><div className="grid cols-3">
        {f('price', 'Price')}{f('downPct', 'Down payment (%)')}{f('ratePct', 'Loan interest (% a year)')}{f('loanYears', 'Loan years')}{f('insuranceYearly', 'Insurance a year')}{f('fuelMonthly', 'Fuel a month')}{f('serviceYearly', 'Servicing a year')}{f('ownYears', 'Years you will keep it')}{f('resalePct', 'Resale value after that (% of price)')}
      </div></Card>
      <div className="grid cols-4">
        <Kpi label="Loan payment a month" value={fmtMoney(r.emi, cur)} /><Kpi label="All-in a month" value={fmtMoney(r.monthlyAllIn, cur)} />
        <Kpi label="Total cost of owning" value={fmtMoney(r.total, cur)} hint="After resale" /><Kpi label="True cost a month" value={fmtMoney(r.perMonth, cur)} />
      </div>
    </div>
  );
}

function JobLoss() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('life.job', { savings: 300000, monthlyEssentials: 30000, monthlyNice: 20000, cutNicePct: 60, benefitMonthly: 0, severance: 0 });
  const r = jobLossRunway(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  const m = (x: number) => (Number.isFinite(x) ? `${x.toFixed(1)} months` : 'No limit');
  return (
    <div className="stack">
      <Card title="If I lose my job"><div className="grid cols-3">
        {f('savings', 'Savings you could use')}{f('severance', 'Notice pay or severance')}{f('monthlyEssentials', 'Must-pay costs a month')}{f('monthlyNice', 'Other spending a month')}{f('cutNicePct', 'How much of the other spending you would cut (%)')}{f('benefitMonthly', 'Unemployment benefit a month')}
      </div></Card>
      <div className="grid cols-3"><Kpi label="Months you can last" value={m(r.months)} hint="With cuts" /><Kpi label="Without cutting" value={m(r.monthsNoCuts)} /><Kpi label="Spending each month" value={fmtMoney(r.burn, cur)} /></div>
    </div>
  );
}

function Retire() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('life.retire', { pot: 10_000_000, years: 25, returnPct: 8, inflationPct: 5 });
  const r = retirementIncome(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="What a retirement pot can pay" subtitle="Shown in today’s money, so it keeps its buying power as prices rise"><div className="grid cols-4">
        {f('pot', 'Savings at retirement')}{f('years', 'Years it must last')}{f('returnPct', 'Return (% a year)')}{f('inflationPct', 'Inflation (% a year)')}
      </div></Card>
      <div className="grid cols-3"><Kpi label="A month, in today’s money" value={fmtMoney(r.monthly, cur)} /><Kpi label="A year" value={fmtMoney(r.yearly, cur)} /><Kpi label="Share of the pot per year" value={`${r.withdrawalRatePct.toFixed(1)}%`} /></div>
    </div>
  );
}

function FireTool() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('life.fire', { yearlyExpenses: 600000, withdrawalPct: 4, saved: 1_000_000, monthlySaving: 40000, returnPct: 8, inflationPct: 5 });
  const r = fire(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Retire early" subtitle="The number you need is your yearly spending divided by a safe withdrawal rate"><div className="grid cols-3">
        {f('yearlyExpenses', 'Spending a year in retirement')}{f('withdrawalPct', 'Safe withdrawal rate (%)')}{f('saved', 'Saved so far')}{f('monthlySaving', 'Saved each month')}{f('returnPct', 'Return (% a year)')}{f('inflationPct', 'Inflation (% a year)')}
      </div></Card>
      <div className="grid cols-3"><Kpi label="Number you need" value={fmtMoney(r.target, cur)} /><Kpi label="Years to get there" value={r.reached ? `${r.years.toFixed(1)}` : 'Over 80'} /><Kpi label="Status" value={r.reached ? (r.years === 0 ? 'Already there' : 'On track') : 'Not reachable'} /></div>
      <p className="faint" style={{ fontSize: 12.5 }}>A what-if with the returns you typed. 4% is a common rule of thumb, not a promise.</p>
    </div>
  );
}
