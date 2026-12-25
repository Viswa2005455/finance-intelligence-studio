import { ImageDown } from 'lucide-react';
import { useMemo, useRef, useState, type RefObject } from 'react';
import { chartToPng } from '../components/ChartActions';
import { Badge, Callout, Card, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney } from '../lib/format';
import { calendarMonths, incomeFlows, linearForecast, parseChangeLines, profitWaterfall, spendByDay, topChanges, unusualSpending } from '../lib/insights';
import { parseStatement } from '../lib/money';
import { useSettings } from '../lib/settings';
import { useToast } from '../lib/toast';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'heat' | 'flow' | 'unusual' | 'waterfall' | 'trend' | 'changes';
const TABS: { value: Tab; label: string }[] = [
  { value: 'heat', label: 'Spending calendar' }, { value: 'flow', label: 'Where income goes' }, { value: 'unusual', label: 'Unusual spending' },
  { value: 'waterfall', label: 'Profit waterfall' }, { value: 'trend', label: 'Trend and forecast' }, { value: 'changes', label: 'Biggest changes' },
];
const n = (v: number | null) => v ?? 0;
const EXAMPLE = `2026-01-01, SALARY, 120000
2026-01-03, GROCERY MART, -4200
2026-01-07, HOME LOAN EMI, -30000
2026-01-12, ELECTRICITY BILL, -2400
2026-01-18, RESTAURANT, -1800
2026-02-01, SALARY, 120000
2026-02-04, GROCERY MART, -4500
2026-02-07, HOME LOAN EMI, -30000
2026-02-14, RESTAURANT, -2200
2026-03-01, SALARY, 120000
2026-03-03, GROCERY MART, -4100
2026-03-07, HOME LOAN EMI, -30000
2026-03-10, ELECTRICITY BILL, -2500
2026-03-22, RESTAURANT, -9800
2026-04-01, SALARY, 120000
2026-04-03, GROCERY MART, -4300
2026-04-07, HOME LOAN EMI, -30000`;

/** Charts and plain-language insights. Every chart can be saved as a picture. Everything is drawn on this device. */
export function Insights() {
  const [tab, setTab] = usePersisted<Tab>('insights.tab', 'heat');
  return (
    <div className="page">
      <PageHeader title="Charts and insights" badge={<Badge tone="accent">See it</Badge>}
        subtitle="A spending calendar, where your income goes, unusual spending, a profit waterfall, a simple forecast and your biggest changes. Tap a bar or day for the detail, and save any chart as a picture." />
      <Tabs label="Chart" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'heat' && <Statement>{(t) => <HeatTool txns={t} />}</Statement>}
        {tab === 'flow' && <Statement>{(t) => <FlowTool txns={t} />}</Statement>}
        {tab === 'unusual' && <Statement>{(t) => <UnusualTool txns={t} />}</Statement>}
        {tab === 'waterfall' && <WaterfallTool />}
        {tab === 'trend' && <TrendTool />}
        {tab === 'changes' && <ChangesTool />}
      </div>
    </div>
  );
}

function SaveButton({ target, name }: { target: RefObject<SVGSVGElement | null>; name: string }) {
  const toast = useToast();
  return (
    <button className="btn sm" onClick={() => { if (target.current) chartToPng(target.current, name).catch((e: Error) => toast(e.message, 'error')); }}>
      <ImageDown size={14} aria-hidden="true" /> Save as picture
    </button>
  );
}

/** Statement lines shared with the My Money page, so you paste them once. */
function Statement({ children }: { children: (t: ReturnType<typeof parseStatement>['txns']) => React.ReactNode }) {
  const [text, setText] = usePersisted<string>('mm.stmt', '');
  const { txns, skipped } = useMemo(() => parseStatement(text), [text]);
  return (
    <div className="stack">
      <Card title="Statement lines" subtitle="Date, description, amount (spending negative). A balance column is fine. Shared with the My Money page; nothing leaves this device."
        actions={<button className="btn sm" onClick={() => setText(EXAMPLE)}>Use an example</button>}>
        <textarea className="input" rows={5} aria-label="Statement lines" value={text} onChange={(e) => setText(e.target.value)} placeholder="2026-01-03, GROCERY MART, -4200" />
        {text.trim() && <p className="faint" style={{ fontSize: 12.5, margin: '6px 0 0' }}>{txns.length} lines read{skipped.length ? `, ${skipped.length} skipped` : ''}.</p>}
      </Card>
      {txns.length ? children(txns) : <Callout tone="info">Paste some statement lines above, or tap “Use an example”, to see the chart.</Callout>}
    </div>
  );
}

function HeatTool({ txns }: { txns: ReturnType<typeof parseStatement>['txns'] }) {
  const cur = useSettings().settings.currency;
  const ref = useRef<SVGSVGElement>(null);
  const months = useMemo(() => calendarMonths(spendByDay(txns)), [txns]);
  const [pick, setPick] = useState<{ date: string; total: number } | null>(null);
  const CELL = 34, GAP = 4, HEAD = 40, PAD = 8, COLS = typeof window !== 'undefined' && window.innerWidth < 700 ? 1 : 3;
  const MW = 7 * (CELL + GAP) + PAD;
  const mh = (m: (typeof months)[number]) => HEAD + m.weeks.length * (CELL + GAP) + 18;
  const perRow = Math.min(COLS, Math.max(1, months.length));
  const rowsN = Math.ceil(months.length / perRow);
  const rowH = Math.max(0, ...months.map(mh));
  const W = perRow * MW, H = rowsN * rowH;
  const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <Card title="Spending calendar" subtitle="Darker means more spent that day" actions={<SaveButton target={ref} name="spending-calendar" />}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Calendar heatmap of daily spending" style={{ width: '100%', maxWidth: 560 * perRow / 1.4, height: 'auto' }}>
        {months.map((m, mi) => {
          const ox = (mi % perRow) * MW, oy = Math.floor(mi / perRow) * rowH;
          return (
            <g key={m.label} transform={`translate(${ox},${oy})`}>
              <text x={PAD / 2} y={14} fontSize={13} fill="currentColor" fontWeight={600}>{m.label}</text>
              {DAYS.map((d, di) => <text key={di} x={di * (CELL + GAP) + CELL / 2 + PAD / 2} y={32} fontSize={10} textAnchor="middle" fill="currentColor" fillOpacity={0.6}>{d}</text>)}
              {m.weeks.map((w, wi) => w.map((c, di) => c && (
                <g key={c.date} tabIndex={0} role="button" aria-label={`${c.date}: ${fmtMoney(c.total, cur)}`} style={{ cursor: 'pointer' }}
                  onClick={() => setPick({ date: c.date, total: c.total })} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPick({ date: c.date, total: c.total }); }}>
                  <rect x={di * (CELL + GAP) + PAD / 2} y={HEAD + wi * (CELL + GAP)} width={CELL} height={CELL} rx={5}
                    fill={c.level ? 'var(--accent, #4f46e5)' : 'currentColor'} fillOpacity={c.level ? 0.2 + c.level * 0.2 : 0.07}
                    stroke={pick?.date === c.date ? 'currentColor' : 'none'} strokeWidth={2} />
                  <text x={di * (CELL + GAP) + CELL / 2 + PAD / 2} y={HEAD + wi * (CELL + GAP) + CELL / 2 + 4} fontSize={10} textAnchor="middle"
                    fill={c.level >= 3 ? '#fff' : 'currentColor'} fillOpacity={c.level ? 1 : 0.5}>{Number(c.date.slice(8))}</text>
                </g>
              )))}
            </g>
          );
        })}
      </svg>
      <p className="faint" style={{ margin: '8px 0 0' }} aria-live="polite">{pick ? `${pick.date}: ${pick.total ? `${fmtMoney(pick.total, cur)} spent` : 'nothing spent'}` : 'Tap a day to see what was spent.'}</p>
    </Card>
  );
}

function FlowTool({ txns }: { txns: ReturnType<typeof parseStatement>['txns'] }) {
  const cur = useSettings().settings.currency;
  const ref = useRef<SVGSVGElement>(null);
  const f = useMemo(() => incomeFlows(txns), [txns]);
  const [pick, setPick] = useState<string | null>(null);
  if (f.income <= 0) return <Callout tone="info">No money in was found, so there is nothing to split. Add your income lines (positive amounts).</Callout>;
  const items = [...f.items, ...(f.saved > 0 ? [{ name: 'Left over', amount: f.saved }] : [])];
  const total = Math.max(f.income, f.spent);
  const W = 700, H = 340, top = 10, bottom = 10, barW = 16, gap = 16, RX = 230;
  const scale = (H - top - bottom - gap * (items.length - 1)) / total;
  let y = top;
  const rows = items.map((it) => { const h = it.amount * scale; const r = { ...it, y, h }; y += h + gap; return r; });
  let sy = top;
  return (
    <Card title="Where your income goes" subtitle={`Money in ${fmtMoney(f.income, cur)}, spent ${fmtMoney(f.spent, cur)}`} actions={<SaveButton target={ref} name="where-income-goes" />}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Flow chart from income to spending categories" style={{ width: '100%', height: 'auto' }}>
        <rect x={0} y={top} width={barW} height={f.income * scale} fill="var(--accent, #4f46e5)" rx={3} />
        {rows.map((r, i) => {
          const sh = r.amount * scale;
          const d = `M${barW},${sy} C${W / 2},${sy} ${W / 2},${r.y} ${W - RX},${r.y} L${W - RX},${r.y + r.h} C${W / 2},${r.y + r.h} ${W / 2},${sy + sh} ${barW},${sy + sh} Z`;
          sy += sh;
          const left = r.name === 'Left over';
          return (
            <g key={r.name} tabIndex={0} role="button" aria-label={`${r.name}: ${fmtMoney(r.amount, cur)}`} onClick={() => setPick(r.name)} onKeyDown={(e) => { if (e.key === 'Enter') setPick(r.name); }}>
              <path d={d} fill={left ? 'var(--positive, #16a34a)' : 'var(--accent, #4f46e5)'} fillOpacity={pick === r.name ? 0.55 : 0.25 + (i % 3) * 0.05} />
              <rect x={W - RX} y={r.y} width={barW} height={Math.max(1, r.h)} fill={left ? 'var(--positive, #16a34a)' : 'var(--accent, #4f46e5)'} rx={3} />
              <text x={W - RX + barW + 6} y={r.y + Math.max(r.h, 12) / 2 + 4} fontSize={12} fill="currentColor">{r.name} {(r.amount / f.income * 100).toFixed(0)}%</text>
            </g>
          );
        })}
      </svg>
      <p className="faint" style={{ margin: '8px 0 0' }} aria-live="polite">{pick ? `${pick}: ${fmtMoney(items.find((i) => i.name === pick)?.amount ?? 0, cur)}` : 'Tap a band for the amount.'}</p>
      {f.saved < 0 && <Callout tone="warn">You spent {fmtMoney(-f.saved, cur)} more than came in.</Callout>}
    </Card>
  );
}

function UnusualTool({ txns }: { txns: ReturnType<typeof parseStatement>['txns'] }) {
  const cur = useSettings().settings.currency;
  const list = useMemo(() => unusualSpending(txns), [txns]);
  if (!list.length) return <Callout tone="success" title="Nothing stands out">No month or payment is far above its usual level. This needs three or more months in a category to compare.</Callout>;
  return (
    <Card title="Unusual spending" flush>
      <div className="table-wrap"><table className="table"><thead><tr><th>What</th><th>Category</th><th className="num">Amount</th><th className="num">Usual</th><th className="num">Times usual</th></tr></thead>
        <tbody>{list.map((u, i) => <tr key={i}><td>{u.kind === 'month' ? `Month ${u.label}` : u.label}</td><td>{u.category}</td><td className="num">{fmtMoney(u.amount, cur)}</td><td className="num">{fmtMoney(u.usual, cur)}</td><td className="num">{u.times.toFixed(1)}×</td></tr>)}</tbody></table></div>
    </Card>
  );
}

function WaterfallTool() {
  const cur = useSettings().settings.currency;
  const ref = useRef<SVGSVGElement>(null);
  const [v, setV] = usePersisted<Record<'revenue' | 'cogs' | 'opex' | 'interest' | 'tax', number | null>>('insights.wf', { revenue: 5_000_000, cogs: 3_000_000, opex: 1_000_000, interest: 150_000, tax: 200_000 });
  const steps = profitWaterfall({ revenue: n(v.revenue), cogs: n(v.cogs), opex: n(v.opex), interest: n(v.interest), tax: n(v.tax) });
  const [pick, setPick] = useState<string | null>(null);
  const W = 680, H = 280, P = 28, bw = (W - 2 * P) / steps.length;
  const hi = Math.max(1, ...steps.map((s) => Math.max(s.start, s.end))), lo = Math.min(0, ...steps.map((s) => Math.min(s.start, s.end)));
  const y = (val: number) => H - 50 - ((val - lo) / (hi - lo)) * (H - 80);
  const field = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} onChange={(x) => setV({ ...v, [k]: x })} min={0} />;
  return (
    <div className="stack">
      <Card title="Profit waterfall" subtitle="From sales down to what you keep"><div className="grid cols-3">
        {field('revenue', 'Revenue')}{field('cogs', 'Cost of sales')}{field('opex', 'Running costs')}{field('interest', 'Interest')}{field('tax', 'Tax')}
      </div></Card>
      <Card title="Waterfall" actions={<SaveButton target={ref} name="profit-waterfall" />}>
        <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Waterfall chart from revenue to profit after tax" style={{ width: '100%', height: 'auto' }}>
          <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity={0.3} />
          {steps.map((s, i) => {
            const top = Math.min(y(s.start), y(s.end)), h = Math.max(2, Math.abs(y(s.start) - y(s.end)));
            const fill = s.kind === 'total' ? 'var(--accent, #4f46e5)' : s.kind === 'up' ? 'var(--positive, #16a34a)' : 'var(--negative, #dc2626)';
            return (
              <g key={s.label} tabIndex={0} role="button" aria-label={`${s.label}: ${fmtMoney(s.value, cur)}`} onClick={() => setPick(s.label)} onKeyDown={(e) => { if (e.key === 'Enter') setPick(s.label); }}>
                <rect x={P + i * bw + 6} y={top} width={bw - 12} height={h} rx={3} fill={fill} fillOpacity={pick === s.label ? 1 : 0.8} />
                <text x={P + i * bw + bw / 2} y={H - 28} fontSize={10} textAnchor="middle" fill="currentColor">{s.label}</text>
                <text x={P + i * bw + bw / 2} y={H - 14} fontSize={10} textAnchor="middle" fill="currentColor" fillOpacity={0.7}>{fmtMoney(s.value, cur)}</text>
              </g>
            );
          })}
        </svg>
        <p className="faint" style={{ margin: '8px 0 0' }} aria-live="polite">{pick ? `${pick}: ${fmtMoney(steps.find((s) => s.label === pick)?.value ?? 0, cur)}` : 'Tap a bar for the amount.'}</p>
      </Card>
    </div>
  );
}

function TrendTool() {
  const cur = useSettings().settings.currency;
  const ref = useRef<SVGSVGElement>(null);
  const [text, setText] = usePersisted('insights.trend', '100, 108, 115, 121, 130, 138');
  const [ahead, setAhead] = usePersisted<number | null>('insights.ahead', 3);
  const values = text.split(/[\s,;]+/).filter(Boolean).map(Number).filter(Number.isFinite);
  const f = values.length >= 2 ? linearForecast(values, Math.max(1, Math.min(12, Math.round(n(ahead))))) : null;
  const W = 640, H = 240, P = 36;
  const all = f ? [...values, ...f.next, ...f.next.map((x) => x + f.band), ...f.next.map((x) => x - f.band)] : values;
  const hi = Math.max(1, ...all), lo = Math.min(0, ...all);
  const count = f ? values.length + f.next.length : values.length;
  const x = (i: number) => P + (i / Math.max(1, count - 1)) * (W - 2 * P);
  const y = (v: number) => H - P - ((v - lo) / (hi - lo || 1)) * (H - 2 * P);
  return (
    <div className="stack">
      <Card title="Trend and forecast" subtitle="Type your figures for each period, oldest first. A straight line through them is extended forward.">
        <div className="grid cols-2"><div className="field"><label className="field-label" htmlFor="trend-values">Figures (separated by commas)</label><input id="trend-values" className="input" value={text} onChange={(e) => setText(e.target.value)} /></div>
          <NumberField label="Periods to forecast" value={ahead} onChange={setAhead} min={1} max={12} /></div>
      </Card>
      {f ? <>
        <div className="grid cols-3">
          <Kpi label="Change per period" value={fmtMoney(f.slope, cur)} />
          <Kpi label="Next period" value={fmtMoney(f.next[0], cur)} />
          <Kpi label="Forecast range (rough)" value={`± ${fmtMoney(f.band, cur)}`} hint="About 95% of past points fit" />
        </div>
        <Card title="Chart" actions={<SaveButton target={ref} name="trend-forecast" />}>
          <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Line chart of figures with a forecast" style={{ width: '100%', height: 'auto' }}>
            <polygon fill="var(--accent, #4f46e5)" fillOpacity={0.12} points={[...f.next.map((v, k) => `${x(values.length + k)},${y(v + f.band)}`), ...[...f.next].reverse().map((v, k) => `${x(count - 1 - k)},${y(v - f.band)}`)].join(' ')} />
            <polyline fill="none" stroke="var(--accent, #4f46e5)" strokeWidth={2.5} points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
            <polyline fill="none" stroke="var(--accent, #4f46e5)" strokeWidth={2} strokeDasharray="6 4" points={[values.length - 1, ...f.next.map((_, k) => values.length + k)].map((i) => `${x(i)},${y(i < values.length ? values[i] : f.next[i - values.length])}`).join(' ')} />
            {values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={3.5} fill="var(--accent, #4f46e5)"><title>{`Period ${i + 1}: ${fmtMoney(v, cur)}`}</title></circle>)}
          </svg>
        </Card>
        <p className="faint" style={{ fontSize: 12.5 }}>A straight-line guide only. It cannot know about seasons, price changes or one-off events.</p>
      </> : <Callout tone="info">Type at least two figures, separated by commas.</Callout>}
    </div>
  );
}

function ChangesTool() {
  const cur = useSettings().settings.currency;
  const [text, setText] = usePersisted('insights.changes', 'Rent, 30000, 30000\nFood, 8000, 9500\nFuel, 3000, 5200\nSubscriptions, 900, 1500\nTravel, 0, 7000\nPhone, 800, 600');
  const rows = useMemo(() => topChanges(parseChangeLines(text), 10), [text]);
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.change)));
  return (
    <div className="stack">
      <Card title="Biggest changes" subtitle="Lines of: name, before, after. For example last month and this month, or last year and this year.">
        <textarea className="input" rows={6} aria-label="Before and after lines" value={text} onChange={(e) => setText(e.target.value)} />
      </Card>
      {rows.length ? <Card title="Top changes" flush><div className="table-wrap"><table className="table"><thead><tr><th>Item</th><th className="num">Before</th><th className="num">After</th><th className="num">Change</th><th className="num">%</th><th aria-hidden="true" /></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.name}><td>{r.name}</td><td className="num">{fmtMoney(r.before, cur)}</td><td className="num">{fmtMoney(r.after, cur)}</td>
            <td className="num" style={{ color: r.change > 0 ? 'var(--negative, #dc2626)' : 'var(--positive, #16a34a)' }}>{r.change > 0 ? '+' : ''}{fmtMoney(r.change, cur)}</td>
            <td className="num">{r.pct === null ? 'new' : `${r.pct > 0 ? '+' : ''}${r.pct.toFixed(0)}%`}</td>
            <td style={{ width: 120 }}><div style={{ height: 8, borderRadius: 4, width: `${Math.abs(r.change) / max * 100}%`, background: r.change > 0 ? 'var(--negative, #dc2626)' : 'var(--positive, #16a34a)' }} /></td></tr>))}</tbody></table></div></Card>
        : <Callout tone="info">Add lines like “Food, 8000, 9500”.</Callout>}
    </div>
  );
}
