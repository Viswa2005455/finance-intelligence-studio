import { Plus, Trash2 } from 'lucide-react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { FRAUD_QUESTIONS, breakEven, cashBridge, commonSize, covenantStatus, customerRisk, dupont, dupontDriver, fraudScore, simulateProfit, workingCapitalDays, type Covenant, type Tri, type WcPeriod, type Year } from '../lib/analysisLab';
import { fmtMoney } from '../lib/format';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'be' | 'sim' | 'cov' | 'risk' | 'dupont' | 'common' | 'bridge' | 'wc' | 'fraud';
const TABS: { value: Tab; label: string }[] = [
  { value: 'be', label: 'Break-even' }, { value: 'sim', label: 'Profit simulator' }, { value: 'cov', label: 'Loan covenants' }, { value: 'risk', label: 'Customer credit risk' },
  { value: 'dupont', label: 'DuPont trend' }, { value: 'common', label: 'Common-size' }, { value: 'bridge', label: 'Cash bridge' }, { value: 'wc', label: 'Working-capital days' }, { value: 'fraud', label: 'Fraud-risk check' },
];
const n = (v: number | null) => v ?? 0;
const GOOD = '#16a34a', BAD = '#dc2626', ACC = '#4f6bed', MUTED = '#94a3b8';

/** Analysis tools that run on figures you type, so they work without uploading a company. */
export function AnalysisLab() {
  const [tab, setTab] = usePersisted<Tab>('lab.tab', 'be');
  return (
    <div className="page">
      <PageHeader title="Analysis lab" badge={<Badge tone="accent">Typed figures</Badge>}
        subtitle="Find the break-even point, simulate a range of profits, check loan covenants, score a customer’s credit risk, see what drives return on equity, and more. Every tool runs on figures you type and stays on this device." />
      <Tabs label="Analysis tool" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'be' && <BreakEvenTool />}{tab === 'sim' && <Simulator />}{tab === 'cov' && <Covenants />}{tab === 'risk' && <Risk />}{tab === 'dupont' && <DuPont />}
        {tab === 'common' && <Common />}{tab === 'bridge' && <Bridge />}{tab === 'wc' && <WorkingCapital />}{tab === 'fraud' && <Fraud />}
      </div>
    </div>
  );
}

function BreakEvenTool() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('lab.be', { price: 100, variableCost: 60, fixedCosts: 20000 });
  const b = breakEven(v);
  const W = 560, H = 260, P = 40;
  const maxU = b.points[b.points.length - 1].units || 1;
  const maxY = Math.max(...b.points.map((p) => Math.max(p.revenue, p.cost))) || 1;
  const x = (u: number) => P + (u / maxU) * (W - P - 70), y = (m: number) => H - P - (m / maxY) * (H - P - 24);
  const path = (k: 'revenue' | 'cost') => b.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.units).toFixed(1)},${y(p[k]).toFixed(1)}`).join(' ');
  const be = b.possible ? { x: x(b.units), y: y(b.revenue) } : null;
  return (
    <div className="stack">
      <Card title="Break-even point"><div className="grid cols-3">
        <NumberField label="Selling price per unit" value={v.price} min={0} onChange={(q) => setV({ ...v, price: n(q) })} />
        <NumberField label="Variable cost per unit" value={v.variableCost} min={0} onChange={(q) => setV({ ...v, variableCost: n(q) })} />
        <NumberField label="Fixed costs for the period" value={v.fixedCosts} min={0} onChange={(q) => setV({ ...v, fixedCosts: n(q) })} />
      </div></Card>
      {b.possible ? <div className="grid cols-4"><Kpi label="Break-even units" value={Math.ceil(b.units).toLocaleString()} /><Kpi label="Break-even sales" value={fmtMoney(b.revenue, cur)} /><Kpi label="Profit per unit" value={fmtMoney(b.unitMargin, cur, 2)} /><Kpi label="Margin" value={`${b.marginPct.toFixed(0)}%`} /></div>
        : <Callout tone="warn" title="You never break even">Each unit sells for less than it costs to make, so selling more only loses more.</Callout>}
      <Card title="Where profit starts">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Revenue and cost lines crossing at the break-even point" style={{ width: '100%', maxWidth: 620 }}>
          {be && <polygon points={`${be.x},${be.y} ${x(maxU)},${y(b.points.at(-1)!.revenue)} ${x(maxU)},${y(b.points.at(-1)!.cost)}`} fill={GOOD} opacity="0.18" />}
          <line x1={P} y1={H - P} x2={W - 60} y2={H - P} stroke={MUTED} /><line x1={P} y1={14} x2={P} y2={H - P} stroke={MUTED} />
          <path d={path('cost')} fill="none" stroke={BAD} strokeWidth="2" /><path d={path('revenue')} fill="none" stroke={ACC} strokeWidth="2" />
          {be && <><circle cx={be.x} cy={be.y} r="5" fill="currentColor" /><text x={be.x} y={be.y + 22} fontSize="11" textAnchor="middle" fill="currentColor" stroke="white" strokeWidth="3" paintOrder="stroke">Break-even</text></>}
          <text x={W - 60} y={H - 22} fontSize="11" textAnchor="end" fill={MUTED}>Units sold →</text>
          <text x={x(maxU) + 6} y={y(b.points.at(-1)!.revenue) + 4} fontSize="11" fill={ACC}>Sales</text>
          <text x={x(maxU) + 6} y={y(b.points.at(-1)!.cost) + 4} fontSize="11" fill={BAD}>Total cost</text>
        </svg>
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>The green zone is profit. Above the break-even units, every extra unit adds {fmtMoney(Math.max(0, b.unitMargin), cur, 2)}.</p>
      </Card>
    </div>
  );
}

function TriRow({ label, t, set }: { label: string; t: Tri; set: (t: Tri) => void }) {
  return (<>
    <NumberField label={`${label}: lowest`} value={t.low} onChange={(x) => set({ ...t, low: n(x) })} />
    <NumberField label={`${label}: most likely`} value={t.likely} onChange={(x) => set({ ...t, likely: n(x) })} />
    <NumberField label={`${label}: highest`} value={t.high} onChange={(x) => set({ ...t, high: n(x) })} />
  </>);
}
function Simulator() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('lab.sim', { price: { low: 90, likely: 100, high: 110 }, volume: { low: 600, likely: 1000, high: 1300 }, variableCost: { low: 55, likely: 60, high: 75 }, fixedCosts: 20000 });
  const r = simulateProfit({ ...v, runs: 5000, seed: 42 });
  const max = Math.max(...r.hist.map((h) => h.count)) || 1;
  const W = 560, H = 200, bw = (W - 20) / r.hist.length;
  return (
    <div className="stack">
      <Card title="Profit simulator" subtitle="Give a low, likely and high value for each uncertain input. It runs 5,000 what-ifs and shows the spread."><div className="grid cols-3">
        <TriRow label="Price" t={v.price} set={(t) => setV({ ...v, price: t })} /><TriRow label="Units sold" t={v.volume} set={(t) => setV({ ...v, volume: t })} /><TriRow label="Variable cost" t={v.variableCost} set={(t) => setV({ ...v, variableCost: t })} />
        <NumberField label="Fixed costs" value={v.fixedCosts} min={0} onChange={(x) => setV({ ...v, fixedCosts: n(x) })} />
      </div></Card>
      <div className="grid cols-4"><Kpi label="Typical profit" value={fmtMoney(r.p50, cur)} /><Kpi label="Bad case (1 in 20)" value={fmtMoney(r.p5, cur)} /><Kpi label="Good case (1 in 20)" value={fmtMoney(r.p95, cur)} /><Kpi label="Chance of a loss" value={`${r.probLoss.toFixed(0)}%`} /></div>
      <Card title="How profit could land">
        <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label="Histogram of simulated profits" style={{ width: '100%', maxWidth: 620 }}>
          {r.hist.map((h, i) => <rect key={i} x={10 + i * bw} y={H - (h.count / max) * (H - 10)} width={bw - 2} height={(h.count / max) * (H - 10)} fill={h.to <= 0 ? BAD : ACC} opacity="0.85" />)}
          <text x="10" y={H + 16} fontSize="11" fill={MUTED}>{fmtMoney(r.hist[0].from, cur)}</text>
          <text x={W - 10} y={H + 16} fontSize="11" textAnchor="end" fill={MUTED}>{fmtMoney(r.hist.at(-1)!.to, cur)}</text>
        </svg>
        <p className="faint" style={{ fontSize: 12.5, marginBottom: 0 }}>Red bars are losses. The picture depends entirely on the ranges you typed; it is not a forecast.</p>
      </Card>
    </div>
  );
}

function Covenants() {
  const [cs, setCs] = usePersisted<Covenant[]>('lab.cov', [{ name: 'Interest cover', actual: 3.2, limit: 2.5, kind: 'min' }, { name: 'Debt to equity', actual: 2.8, limit: 3, kind: 'max' }]);
  const set = (i: number, p: Partial<Covenant>) => setCs(cs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Loan covenant tracker" subtitle="Enter each ratio your lender requires, the limit in the agreement, and your latest figure">
        <div className="table-wrap"><table className="table"><thead><tr><th>Covenant</th><th>Rule</th><th className="num">Limit</th><th className="num">Your figure</th><th>Status</th><th /></tr></thead>
          <tbody>{cs.map((c, i) => { const s = covenantStatus(c); return (
            <tr key={i}>
              <td><input className="input" aria-label={`Covenant ${i + 1} name`} value={c.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><select className="input" aria-label={`${c.name} rule`} value={c.kind} onChange={(e) => set(i, { kind: e.target.value as 'min' | 'max' })}><option value="min">At least</option><option value="max">No more than</option></select></td>
              <td><NumberField compact ariaLabel={`${c.name} limit`} value={c.limit} onChange={(x) => set(i, { limit: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${c.name} figure`} value={c.actual} onChange={(x) => set(i, { actual: n(x) })} /></td>
              <td><Badge tone={!s.ok ? 'neg' : s.tight ? 'warn' : 'pos'}>{!s.ok ? 'Breach' : s.tight ? `Tight, ${s.headroomPct.toFixed(0)}% room` : `OK, ${s.headroomPct.toFixed(0)}% room`}</Badge></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${c.name}`} onClick={() => setCs(cs.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>); })}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setCs([...cs, { name: '', actual: 0, limit: 0, kind: 'min' }])}><Plus size={14} aria-hidden="true" /> Add a covenant</button>
      </Card>
      <p className="faint" style={{ fontSize: 12.5 }}>Read the exact definition in your loan agreement. Lenders often calculate these ratios differently from the usual textbook version.</p>
    </div>
  );
}

function Risk() {
  const [v, setV] = usePersisted('lab.risk', { yearsTrading: 5, currentRatio: 1.4, debtToEquity: 1, latePaymentsPct: 10, disputes: 0, creditRequestedVsRevenuePct: 10 });
  const r = customerRisk(v);
  const f = (k: keyof typeof v, label: string, hint?: string) => <NumberField label={label} value={v[k]} min={0} hint={hint} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Customer credit risk" subtitle="Before you give a customer time to pay, score them from their statements and payment record"><div className="grid cols-3">
        {f('yearsTrading', 'Years in business')}{f('currentRatio', 'Current ratio', 'Current assets divided by current liabilities.')}{f('debtToEquity', 'Debt to equity')}{f('latePaymentsPct', 'Their invoices paid late (%)')}{f('disputes', 'Past payment disputes')}{f('creditRequestedVsRevenuePct', 'Credit you would give (% of their yearly sales)')}
      </div></Card>
      <div className="grid cols-3"><Kpi label="Score out of 100" value={String(r.score)} /><Kpi label="Band" value={r.band} /><Kpi label="Suggested terms" value={r.limitAdvice} /></div>
      {r.notes.length > 0 && <Callout tone="warn" title="Why points were lost"><ul style={{ margin: 0, paddingLeft: 18 }}>{r.notes.map((x) => <li key={x}>{x}</li>)}</ul></Callout>}
      <p className="faint" style={{ fontSize: 12.5 }}>A simple rule-based score for your own screening, not a credit rating.</p>
    </div>
  );
}

function DuPont() {
  const [ys, setYs] = usePersisted<Year[]>('lab.dupont', [
    { label: 'Year 1', revenue: 1000000, netIncome: 80000, assets: 600000, equity: 300000 }, { label: 'Year 2', revenue: 1200000, netIncome: 110000, assets: 700000, equity: 340000 }]);
  const rows = ys.map(dupont);
  const d = dupontDriver(rows);
  const set = (i: number, p: Partial<Year>) => setYs(ys.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="DuPont trend" subtitle="Return on equity = profit margin × asset turnover × leverage. See which part moved.">
        <div className="table-wrap"><table className="table"><thead><tr><th>Year</th><th className="num">Sales</th><th className="num">Net profit</th><th className="num">Assets</th><th className="num">Equity</th><th /></tr></thead>
          <tbody>{ys.map((y, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Year ${i + 1} label`} value={y.label} onChange={(e) => set(i, { label: e.target.value })} /></td>
              {(['revenue', 'netIncome', 'assets', 'equity'] as const).map((k) => <td key={k}><NumberField compact ariaLabel={`${y.label} ${k}`} value={y[k]} onChange={(x) => set(i, { [k]: n(x) })} /></td>)}
              <td><button className="btn sm ghost" aria-label={`Remove ${y.label}`} onClick={() => setYs(ys.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setYs([...ys, { label: `Year ${ys.length + 1}`, revenue: 0, netIncome: 0, assets: 0, equity: 0 }])}><Plus size={14} aria-hidden="true" /> Add a year</button>
      </Card>
      <Card title="Breakdown" flush><div className="table-wrap"><table className="table"><thead><tr><th>Year</th><th className="num">Profit margin</th><th className="num">Asset turnover</th><th className="num">Leverage</th><th className="num">Return on equity</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td><td className="num">{r.marginPct.toFixed(1)}%</td><td className="num">{r.turnover.toFixed(2)}×</td><td className="num">{r.leverage.toFixed(2)}×</td><td className="num"><b>{r.roePct.toFixed(1)}%</b></td></tr>)}</tbody></table></div></Card>
      {d && <Callout tone="info" title={`Return on equity ${d.roeChange >= 0 ? 'rose' : 'fell'} by ${Math.abs(d.roeChange).toFixed(1)} points`}>The biggest mover was {d.driver}, which went {d.up ? 'up' : 'down'}.</Callout>}
    </div>
  );
}

function Common() {
  const cur = useSettings().settings.currency;
  const [lines, setLines] = usePersisted<{ label: string; amount: number }[]>('lab.common', [{ label: 'Sales', amount: 1000000 }, { label: 'Cost of goods sold', amount: 620000 }, { label: 'Salaries', amount: 150000 }, { label: 'Rent', amount: 60000 }, { label: 'Other costs', amount: 50000 }]);
  const [base, setBase] = usePersisted<number | null>('lab.common.base', 1000000);
  const rows = commonSize(lines, n(base));
  const set = (i: number, p: Partial<{ label: string; amount: number }>) => setLines(lines.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Common-size statement" subtitle="Every line as a share of sales, so you can compare with last year or with another business">
        <NumberField label="Base (usually total sales)" value={base} min={0} onChange={setBase} />
        <div className="table-wrap mt"><table className="table"><thead><tr><th>Line</th><th className="num">Amount</th><th className="num">% of base</th><th /></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Line ${i + 1}`} value={r.label} onChange={(e) => set(i, { label: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${r.label} amount`} value={r.amount} onChange={(x) => set(i, { amount: n(x) })} /></td>
              <td className="num"><b>{r.pct.toFixed(1)}%</b> <span className="faint">{fmtMoney(r.amount, cur)}</span></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${r.label}`} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setLines([...lines, { label: '', amount: 0 }])}><Plus size={14} aria-hidden="true" /> Add a line</button>
      </Card>
    </div>
  );
}

function Bridge() {
  const cur = useSettings().settings.currency;
  const [open, setOpen] = usePersisted<number | null>('lab.bridge.open', 500000);
  const [steps, setSteps] = usePersisted<{ label: string; amount: number }[]>('lab.bridge.steps', [{ label: 'Customer receipts', amount: 900000 }, { label: 'Supplier payments', amount: -450000 }, { label: 'Salaries', amount: -200000 }, { label: 'Loan repayment', amount: -100000 }]);
  const b = cashBridge(n(open), steps);
  const all = b.bars.flatMap((x) => [x.from, x.to]);
  const lo = Math.min(0, ...all), hi = Math.max(...all, 1);
  const W = 620, H = 240, bw = (W - 20) / b.bars.length;
  const y = (m: number) => 10 + (1 - (m - lo) / (hi - lo || 1)) * (H - 50);
  const set = (i: number, p: Partial<{ label: string; amount: number }>) => setSteps(steps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Cash bridge" subtitle="From opening cash to closing cash. Use a minus sign for money going out.">
        <NumberField label="Opening cash" value={open} onChange={setOpen} />
        <div className="table-wrap mt"><table className="table"><thead><tr><th>Movement</th><th className="num">Amount</th><th /></tr></thead>
          <tbody>{steps.map((s, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Movement ${i + 1}`} value={s.label} onChange={(e) => set(i, { label: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${s.label} amount`} value={s.amount} onChange={(x) => set(i, { amount: n(x) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${s.label}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setSteps([...steps, { label: '', amount: 0 }])}><Plus size={14} aria-hidden="true" /> Add a movement</button>
      </Card>
      <Kpi label="Closing cash" value={fmtMoney(b.closing, cur)} />
      <Card title="Bridge chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cash bridge from opening to closing cash" style={{ width: '100%', maxWidth: 680 }}>
          <line x1="10" x2={W - 10} y1={y(0)} y2={y(0)} stroke={MUTED} />
          {b.bars.map((r, i) => {
            const top = y(Math.max(r.from, r.to)), h = Math.max(2, Math.abs(y(r.from) - y(r.to)));
            return <g key={i}><rect x={10 + i * bw + 6} y={top} width={bw - 12} height={h} fill={r.kind === 'total' ? ACC : r.kind === 'up' ? GOOD : BAD} />
              <text x={10 + i * bw + bw / 2} y={H - 22} fontSize="10" textAnchor="middle" fill="currentColor">{r.label.length > 14 ? r.label.slice(0, 13) + '…' : r.label}</text></g>;
          })}
        </svg>
      </Card>
    </div>
  );
}

function WorkingCapital() {
  const [ps, setPs] = usePersisted<WcPeriod[]>('lab.wc', [
    { label: 'Q1', revenue: 1000000, cogs: 600000, receivables: 150000, inventory: 120000, payables: 80000, days: 90 },
    { label: 'Q2', revenue: 1100000, cogs: 660000, receivables: 200000, inventory: 150000, payables: 85000, days: 90 }]);
  const rows = ps.map(workingCapitalDays);
  const set = (i: number, p: Partial<WcPeriod>) => setPs(ps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const last = rows.at(-1), prev = rows.length > 1 ? rows.at(-2) : null;
  return (
    <div className="stack">
      <Card title="Working-capital days" subtitle="How many days cash is tied up in customers, stock and suppliers">
        <div className="table-wrap"><table className="table"><thead><tr><th>Period</th><th className="num">Sales</th><th className="num">Cost of sales</th><th className="num">Owed by customers</th><th className="num">Stock</th><th className="num">Owed to suppliers</th><th className="num">Days</th><th /></tr></thead>
          <tbody>{ps.map((p, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Period ${i + 1} label`} value={p.label} onChange={(e) => set(i, { label: e.target.value })} /></td>
              {(['revenue', 'cogs', 'receivables', 'inventory', 'payables', 'days'] as const).map((k) => <td key={k}><NumberField compact ariaLabel={`${p.label} ${k}`} value={p[k]} min={0} onChange={(x) => set(i, { [k]: n(x) })} /></td>)}
              <td><button className="btn sm ghost" aria-label={`Remove ${p.label}`} onClick={() => setPs(ps.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setPs([...ps, { label: `P${ps.length + 1}`, revenue: 0, cogs: 0, receivables: 0, inventory: 0, payables: 0, days: 90 }])}><Plus size={14} aria-hidden="true" /> Add a period</button>
      </Card>
      <Card title="Days" flush><div className="table-wrap"><table className="table"><thead><tr><th>Period</th><th className="num">Customers pay in</th><th className="num">Stock lasts</th><th className="num">You pay suppliers in</th><th className="num">Cash cycle</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td><td className="num">{r.dso.toFixed(0)}</td><td className="num">{r.dio.toFixed(0)}</td><td className="num">{r.dpo.toFixed(0)}</td><td className="num"><b>{r.ccc.toFixed(0)}</b></td></tr>)}</tbody></table></div></Card>
      {last && prev && <Callout tone={last.ccc > prev.ccc ? 'warn' : 'info'} title={`Cash cycle ${last.ccc > prev.ccc ? 'lengthened' : 'shortened'} by ${Math.abs(last.ccc - prev.ccc).toFixed(0)} days`}>A longer cycle means more cash is tied up and funding needs rise.</Callout>}
    </div>
  );
}

function Fraud() {
  const [a, setA] = usePersisted<boolean[]>('lab.fraud', FRAUD_QUESTIONS.map(() => false));
  const r = fraudScore(a);
  return (
    <div className="stack">
      <Card title="Fraud-risk check" subtitle="Tick each statement that is true for your business">
        {FRAUD_QUESTIONS.map((q, i) => <label key={q.q} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0' }}><input type="checkbox" checked={!!a[i]} onChange={(e) => setA(FRAUD_QUESTIONS.map((_, j) => (j === i ? e.target.checked : !!a[j])))} /> {q.q}</label>)}
      </Card>
      <div className="grid cols-2"><Kpi label="Exposure" value={r.level} /><Kpi label="Risk points" value={`${r.got} of ${r.total}`} /></div>
      <Field label="What to do"><span className="faint">Each ticked line is a gap to close. Splitting who handles cash, who records it and who approves payments fixes most of them.</span></Field>
    </div>
  );
}
