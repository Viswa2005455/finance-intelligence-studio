import { Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney } from '../lib/format';
import { parseStatement } from '../lib/money';
import { cardPayoff, debtPayoff, educationFund, emergencyFund, findSubscriptions, freelancerSetAside, netWorth, raiseWorth, type Debt, type NetItem } from '../lib/planner';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { COUNTRIES, countryByCode, money } from '../lib/worldTax';

type Tab = 'debts' | 'card' | 'emergency' | 'education' | 'raise' | 'freelance' | 'networth' | 'subs';
const TABS: { value: Tab; label: string }[] = [
  { value: 'debts', label: 'Pay off debts' }, { value: 'card', label: 'Credit card' }, { value: 'emergency', label: 'Emergency fund' },
  { value: 'education', label: 'Education fund' }, { value: 'raise', label: 'Worth of a raise' }, { value: 'freelance', label: 'Freelancer tax' },
  { value: 'networth', label: 'Net worth' }, { value: 'subs', label: 'Hidden subscriptions' },
];
const n = (v: number | null) => v ?? 0;
const months = (m: number) => (m >= 24 ? `${Math.floor(m / 12)} years ${m % 12} months` : `${m} months`);

/** Planning tools for everyday money decisions. Everything is worked out on this device from numbers you type. */
export function Planner() {
  const [tab, setTab] = usePersisted<Tab>('planner.tab', 'debts');
  return (
    <div className="page">
      <PageHeader title="Money planner" badge={<Badge tone="accent">Plan ahead</Badge>}
        subtitle="Pay off debt faster, build a safety cushion, plan a child’s education, see what a raise is really worth and find forgotten subscriptions. Everything stays on this device." />
      <Tabs label="Planner tool" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'debts' && <DebtTool />}
        {tab === 'card' && <CardTool />}
        {tab === 'emergency' && <EmergencyTool />}
        {tab === 'education' && <EducationTool />}
        {tab === 'raise' && <RaiseTool />}
        {tab === 'freelance' && <FreelanceTool />}
        {tab === 'networth' && <NetWorthTool />}
        {tab === 'subs' && <SubscriptionTool />}
      </div>
    </div>
  );
}

function useCur() { return useSettings().settings.currency; }

function DebtTool() {
  const cur = useCur();
  const [debts, setDebts] = usePersisted<Debt[]>('planner.debts', [
    { name: 'Credit card', balance: 80000, aprPct: 36, minPayment: 4000 },
    { name: 'Car loan', balance: 400000, aprPct: 9, minPayment: 12000 },
    { name: 'Friend', balance: 20000, aprPct: 0, minPayment: 2000 },
  ]);
  const [extra, setExtra] = usePersisted<number | null>('planner.debts.extra', 5000);
  const snow = useMemo(() => debtPayoff(debts, n(extra), 'snowball'), [debts, extra]);
  const aval = useMemo(() => debtPayoff(debts, n(extra), 'avalanche'), [debts, extra]);
  const set = (i: number, patch: Partial<Debt>) => setDebts(debts.map((d, j) => (j === i ? { ...d, ...patch } : d)));
  const best = aval.totalInterest <= snow.totalInterest ? 'Avalanche' : 'Snowball';
  return (
    <div className="stack">
      <Card title="Your debts" subtitle="Pay the minimum on each, and put any extra money on one at a time">
        <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th className="num">Balance</th><th className="num">Interest a year (%)</th><th className="num">Minimum a month</th><th /></tr></thead>
          <tbody>{debts.map((d, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Debt ${i + 1} name`} value={d.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${d.name} balance`} value={d.balance} min={0} onChange={(v) => set(i, { balance: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`${d.name} interest`} value={d.aprPct} min={0} max={100} onChange={(v) => set(i, { aprPct: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`${d.name} minimum payment`} value={d.minPayment} min={0} onChange={(v) => set(i, { minPayment: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${d.name}`} onClick={() => setDebts(debts.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <div className="row mt" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <button className="btn sm" onClick={() => setDebts([...debts, { name: `Debt ${debts.length + 1}`, balance: 0, aprPct: 0, minPayment: 0 }])}><Plus size={14} aria-hidden="true" /> Add a debt</button>
          <NumberField label="Extra you can pay each month" value={extra} onChange={setExtra} min={0} />
        </div>
      </Card>
      <div className="grid cols-2">
        {[['Avalanche: highest interest first', aval], ['Snowball: smallest balance first', snow]].map(([title, r]) => {
          const res = r as typeof aval;
          return (
            <Card key={title as string} title={title as string}>
              {res.finished ? <>
                <div className="grid cols-2"><Kpi label="Debt-free in" value={months(res.months)} /><Kpi label="Total interest" value={fmtMoney(res.totalInterest, cur)} /></div>
                <ol className="faint" style={{ margin: '10px 0 0', paddingLeft: 18 }}>{res.order.map((o) => <li key={o.name}>{o.name}: cleared in month {o.month}</li>)}</ol>
              </> : <Callout tone="warn">These payments never clear the debts: they do not cover the interest. Raise a minimum or add extra money.</Callout>}
            </Card>
          );
        })}
      </div>
      {aval.finished && snow.finished && (
        <Callout tone="info" title={`${best} costs less interest here`}>
          Avalanche saves {fmtMoney(Math.max(0, snow.totalInterest - aval.totalInterest), cur)} in interest. Snowball gives quicker early wins, which some people find easier to stick with. Either works if you keep paying.
        </Callout>
      )}
    </div>
  );
}

function CardTool() {
  const cur = useCur();
  const [bal, setBal] = usePersisted<number | null>('planner.card.bal', 100000);
  const [apr, setApr] = usePersisted<number | null>('planner.card.apr', 36);
  const [pct, setPct] = usePersisted<number | null>('planner.card.minpct', 5);
  const [pay, setPay] = usePersisted<number | null>('planner.card.pay', 8000);
  const minR = cardPayoff(n(bal), n(apr), { minPct: n(pct), floor: 200 });
  const fixR = cardPayoff(n(bal), n(apr), { fixed: n(pay) });
  const row = (title: string, r: typeof minR) => (
    <Card title={title}>
      {r.finished ? <div className="grid cols-2"><Kpi label="Paid off in" value={months(r.months)} /><Kpi label="Total interest" value={fmtMoney(r.totalInterest, cur)} /></div>
        : <Callout tone="warn">This payment does not cover the interest, so the balance never falls.</Callout>}
    </Card>
  );
  return (
    <div className="stack">
      <Card title="Credit card" subtitle="Paying only the minimum versus a fixed amount every month">
        <div className="grid cols-4">
          <NumberField label="Balance owed" value={bal} onChange={setBal} min={0} />
          <NumberField label="Interest a year (%)" value={apr} onChange={setApr} min={0} max={100} />
          <NumberField label="Card minimum (% of balance)" value={pct} onChange={setPct} min={0} max={100} />
          <NumberField label="Fixed amount you could pay" value={pay} onChange={setPay} min={0} />
        </div>
      </Card>
      <div className="grid cols-2">{row('Paying only the minimum', minR)}{row('Paying the fixed amount', fixR)}</div>
      {minR.finished && fixR.finished && <Callout tone="success">The fixed amount saves {fmtMoney(minR.totalInterest - fixR.totalInterest, cur)} in interest and {months(Math.max(0, minR.months - fixR.months))}.</Callout>}
    </div>
  );
}

function EmergencyTool() {
  const cur = useCur();
  const [save, setSave] = usePersisted<number | null>('planner.em.save', 150000);
  const [spend, setSpend] = usePersisted<number | null>('planner.em.spend', 40000);
  const [target, setTarget] = usePersisted<number | null>('planner.em.target', 6);
  const r = emergencyFund(n(save), n(spend), n(target));
  const tone = r.status === 'ok' ? 'success' : r.status === 'building' ? 'info' : 'warn';
  return (
    <div className="stack">
      <Card title="Emergency fund" subtitle="Money you could reach quickly if income stopped">
        <div className="grid cols-3">
          <NumberField label="Easy-to-reach savings" value={save} onChange={setSave} min={0} />
          <NumberField label="Spending each month" value={spend} onChange={setSpend} min={0} />
          <NumberField label="Months you want covered" value={target} onChange={setTarget} min={1} max={36} hint="3 to 6 is common; more if your income is uneven." />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Months covered" value={Number.isFinite(r.covered) ? r.covered.toFixed(1) : '—'} />
        <Kpi label="Target amount" value={fmtMoney(r.target, cur)} />
        <Kpi label="Still to save" value={fmtMoney(r.gap, cur)} />
      </div>
      <Callout tone={tone} title={r.status === 'ok' ? 'You have your target covered' : r.status === 'building' ? 'Getting there' : 'A thin cushion'}>
        {r.status === 'ok' ? 'Keep it in an account you can reach quickly, and top it up as your spending grows.'
          : `Saving ${fmtMoney(r.gap / 12, cur)} a month would close the gap in a year.`}
      </Callout>
    </div>
  );
}

function EducationTool() {
  const cur = useCur();
  const [cost, setCost] = usePersisted<number | null>('planner.edu.cost', 2_000_000);
  const [years, setYears] = usePersisted<number | null>('planner.edu.years', 12);
  const [infl, setInfl] = usePersisted<number | null>('planner.edu.infl', 7);
  const [have, setHave] = usePersisted<number | null>('planner.edu.have', 100000);
  const [ret, setRet] = usePersisted<number | null>('planner.edu.ret', 8);
  const r = educationFund(n(cost), n(years), n(infl), n(have), n(ret));
  return (
    <div className="stack">
      <Card title="Education fund" subtitle="What a course costing this much today will cost when your child gets there">
        <div className="grid cols-3">
          <NumberField label="Cost of the course today" value={cost} onChange={setCost} min={0} />
          <NumberField label="Years until it starts" value={years} onChange={setYears} min={0} max={30} />
          <NumberField label="Education cost rise a year (%)" value={infl} onChange={setInfl} min={0} max={30} />
          <NumberField label="Already saved for it" value={have} onChange={setHave} min={0} />
          <NumberField label="Return you expect a year (%)" value={ret} onChange={setRet} min={0} max={30} hint="Use a cautious number." />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Cost when it starts" value={fmtMoney(r.futureCost, cur)} />
        <Kpi label="Your savings grow to" value={fmtMoney(r.savedGrows, cur)} />
        <Kpi label="Save each month" value={fmtMoney(r.monthly, cur)} hint={r.monthly === 0 ? 'Already on track' : undefined} />
      </div>
    </div>
  );
}

function CountryPick({ code, setCode }: { code: string; setCode: (c: string) => void }) {
  return (
    <Field label="Country"><select className="input" value={code} onChange={(e) => setCode(e.target.value)}>
      {COUNTRIES.filter((c) => c.bands).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
    </select></Field>
  );
}

function RaiseTool() {
  const [code, setCode] = usePersisted('planner.raise.country', 'IN');
  const [gross, setGross] = usePersisted<number | null>('planner.raise.gross', 1_500_000);
  const [pct, setPct] = usePersisted<number | null>('planner.raise.pct', 10);
  const c = countryByCode(code) ?? COUNTRIES[0];
  const r = raiseWorth(c, n(gross), n(pct));
  const m = (v: number) => money(v, c.currency, c.code);
  return (
    <div className="stack">
      <Card title="What a raise is worth after tax" subtitle="A higher salary is taxed at your top band, so you keep less than the full rise">
        <div className="grid cols-3">
          <CountryPick code={c.code} setCode={setCode} />
          <NumberField label={`Yearly salary now (${c.currency})`} value={gross} onChange={setGross} min={0} />
          <NumberField label="Raise (%)" value={pct} onChange={setPct} min={0} max={500} />
        </div>
      </Card>
      {r && <>
        <div className="grid cols-4">
          <Kpi label="Raise before tax" value={m(r.grossGain)} />
          <Kpi label="You keep a year" value={m(r.netGain)} hint={`${m(r.netGain / 12)} a month`} />
          <Kpi label="Share you keep" value={`${(r.keepShare * 100).toFixed(0)}%`} />
          <Kpi label="Extra tax a year" value={m(r.taxAfter - r.taxBefore)} />
        </div>
        <p className="faint" style={{ fontSize: 12.5 }}>Income tax only, on one employed person; social security and state tax are not included. Not tax advice.</p>
      </>}
    </div>
  );
}

function FreelanceTool() {
  const [code, setCode] = usePersisted('planner.free.country', 'IN');
  const [inc, setInc] = usePersisted<number | null>('planner.free.inc', 2_400_000);
  const [exp, setExp] = usePersisted<number | null>('planner.free.exp', 400_000);
  const c = countryByCode(code) ?? COUNTRIES[0];
  const r = freelancerSetAside(c, n(inc), n(exp));
  const m = (v: number) => money(v, c.currency, c.code);
  return (
    <div className="stack">
      <Card title="Freelancer: how much to set aside" subtitle="Tax is on your profit (income less business costs). Put this part of every payment aside.">
        <div className="grid cols-3">
          <CountryPick code={c.code} setCode={setCode} />
          <NumberField label={`Income for the year (${c.currency})`} value={inc} onChange={setInc} min={0} />
          <NumberField label="Business costs for the year" value={exp} onChange={setExp} min={0} />
        </div>
      </Card>
      {r && <div className="grid cols-4">
        <Kpi label="Profit" value={m(r.profit)} />
        <Kpi label="Estimated income tax" value={m(r.tax)} />
        <Kpi label="Set aside from each payment" value={`${(r.shareOfIncome * 100).toFixed(1)}%`} />
        <Kpi label="Set aside a month" value={m(r.perMonth)} />
      </div>}
      <p className="faint" style={{ fontSize: 12.5 }}>Estimate of income tax only. Some countries add self-employment or social security charges, and many have simplified schemes. Check the official site.</p>
    </div>
  );
}

function NetWorthTool() {
  const cur = useCur();
  const [items, setItems] = usePersisted<NetItem[]>('planner.networth', [
    { name: 'Savings account', amount: 300000, kind: 'asset' }, { name: 'Investments', amount: 500000, kind: 'asset' },
    { name: 'Home loan', amount: 1500000, kind: 'debt' },
  ]);
  const r = netWorth(items);
  const set = (i: number, patch: Partial<NetItem>) => setItems(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="stack">
      <Card title="What you own and owe" subtitle="List the main things. It only changes when you change it, and stays on this device.">
        <div className="table-wrap"><table className="table"><thead><tr><th>Item</th><th>Type</th><th className="num">Amount</th><th /></tr></thead>
          <tbody>{items.map((x, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Item ${i + 1} name`} value={x.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><select className="input" aria-label={`${x.name} type`} value={x.kind} onChange={(e) => set(i, { kind: e.target.value as NetItem['kind'] })}><option value="asset">I own</option><option value="debt">I owe</option></select></td>
              <td><NumberField compact ariaLabel={`${x.name} amount`} value={x.amount} min={0} onChange={(v) => set(i, { amount: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${x.name}`} onClick={() => setItems(items.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setItems([...items, { name: 'New item', amount: 0, kind: 'asset' }])}><Plus size={14} aria-hidden="true" /> Add an item</button>
      </Card>
      <div className="grid cols-3">
        <Kpi label="You own" value={fmtMoney(r.assets, cur)} />
        <Kpi label="You owe" value={fmtMoney(r.debts, cur)} />
        <Kpi label="Net worth" value={fmtMoney(r.net, cur)} deltaTone={r.net >= 0 ? 'pos' : 'neg'} />
      </div>
    </div>
  );
}

function SubscriptionTool() {
  const cur = useCur();
  const [text, setText] = usePersisted('planner.subs.text', '');
  const subs = useMemo(() => findSubscriptions(parseStatement(text).txns), [text]);
  const total = subs.reduce((s, x) => s + x.yearly, 0);
  return (
    <div className="stack">
      <Card title="Hidden subscriptions" subtitle="Paste statement lines as date, description, amount (spending negative). Three or more months in a row of a similar amount shows up here.">
        <textarea className="input" rows={8} aria-label="Statement lines" placeholder={'2026-01-05, NETFLIX, -649\n2026-02-05, NETFLIX, -649\n2026-03-06, NETFLIX, -649'}
          value={text} onChange={(e) => setText(e.target.value)} />
        <p className="faint" style={{ fontSize: 12.5, margin: '6px 0 0' }}>Nothing leaves this device. To read a photo of a statement first, use the photo reader on the My Money page.</p>
      </Card>
      {text.trim() && (subs.length ? <>
        <Kpi label="Repeating charges cost you a year" value={fmtMoney(total, cur)} />
        <Card title="Found" flush><div className="table-wrap"><table className="table"><thead><tr><th>Charge</th><th className="num">Times</th><th className="num">Each</th><th className="num">A year</th><th>Last seen</th></tr></thead>
          <tbody>{subs.map((s) => <tr key={s.name}><td>{s.name}</td><td className="num">{s.times}</td><td className="num">{fmtMoney(s.average, cur)}</td><td className="num">{fmtMoney(s.yearly, cur)}</td><td>{s.lastDate}</td></tr>)}</tbody></table></div></Card>
      </> : <Callout tone="info">No repeating monthly charges found. Add at least three months of lines.</Callout>)}
    </div>
  );
}
