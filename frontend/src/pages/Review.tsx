/** Reports from the Money log: year in review, 12-month trends, comparisons, any date range, and simple forecasts. Charts come with tables and save as pictures. */
import { Copy, ImageDown, Printer } from 'lucide-react';
import { useRef, useState } from 'react';
import { chartToPng } from '../components/ChartActions';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import type { Bill } from '../lib/bills';
import { fmtMoney } from '../lib/format';
import type { Txn } from '../lib/ledger';
import {
  avgDailyByMonth, biggestChanges, cashForecast, categoryTrend, compare, forecastNext, rangeReport, rangeText, savingsRateTrend, shiftYm, weekendVsWeekday, yearInReview,
} from '../lib/logReports';
import { useSettings } from '../lib/settings';
import { useToast } from '../lib/toast';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

type Tab = 'year' | 'trends' | 'compare' | 'range' | 'ahead';
const TABS: { value: Tab; label: string }[] = [{ value: 'year', label: 'Year in review' }, { value: 'trends', label: '12-month trends' }, { value: 'compare', label: 'Compare' }, { value: 'range', label: 'Any dates' }, { value: 'ahead', label: 'Looking ahead' }];
const COLORS = ['#4f6bed', '#16a34a', '#d97706', '#0891b2', '#9333ea'];
const today = () => localToday();
type Fmt = (n: number) => string;

function SaveSvg({ target, name }: { target: React.RefObject<SVGSVGElement | null>; name: string }) {
  const toast = useToast();
  return <button className="btn sm" onClick={() => { if (target.current) chartToPng(target.current, name).catch((e: Error) => toast(e.message, 'error')); }}><ImageDown size={14} aria-hidden="true" /> Save as picture</button>;
}

/** Simple line chart for a few series, with a data table under it for screen readers and checking. */
function Lines({ title, labels, series, fmt, name }: { title: string; labels: string[]; series: { name: string; values: (number | null)[] }[]; fmt: Fmt; name: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const W = 600, H = 200, P = 30;
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const hi = Math.max(1, ...all), lo = Math.min(0, ...all);
  const x = (i: number) => P + (labels.length < 2 ? (W - 2 * P) / 2 : (i * (W - 2 * P)) / (labels.length - 1));
  const y = (v: number) => 10 + (1 - (v - lo) / (hi - lo || 1)) * (H - 40);
  return (
    <Card title={title} actions={<SaveSvg target={ref} name={name} />}>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} style={{ width: '100%', maxWidth: W, background: 'var(--surface, #fff)' }}>
        <line x1={P} x2={W - P} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity={0.2} />
        {series.map((s, k) => <polyline key={s.name} fill="none" stroke={COLORS[k % COLORS.length]} strokeWidth={2} points={s.values.map((v, i) => (v === null ? '' : `${x(i)},${y(v)}`)).filter(Boolean).join(' ')} />)}
        {labels.map((l, i) => (i % Math.ceil(labels.length / 6) === 0 || i === labels.length - 1) && <text key={l} x={x(i)} y={H - 8} fontSize={10} textAnchor="middle" fill="currentColor">{l}</text>)}
      </svg>
      <div className="row" style={{ gap: 12, flexWrap: 'wrap', fontSize: 13 }}>{series.map((s, k) => <span key={s.name}><span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, background: COLORS[k % COLORS.length], marginRight: 4, borderRadius: 2 }} />{s.name}</span>)}</div>
      <details style={{ fontSize: 13, marginTop: 6 }}><summary>Show as a table</summary>
        <div className="table-wrap"><table className="table"><thead><tr><th>Month</th>{series.map((s) => <th key={s.name} className="num">{s.name}</th>)}</tr></thead>
          <tbody>{labels.map((l, i) => <tr key={l}><td>{l}</td>{series.map((s) => <td key={s.name} className="num">{s.values[i] === null ? '—' : name.includes('rate') ? `${s.values[i]}%` : fmt(s.values[i]!)}</td>)}</tr>)}</tbody></table></div>
      </details>
    </Card>
  );
}

export function Review() {
  const cur = useSettings().settings.currency;
  const fmt: Fmt = (n) => fmtMoney(n, cur, 0);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [tab, setTab] = usePersisted<Tab>('review.tab', 'year');
  const t = today(), ym = t.slice(0, 7);
  return (
    <div className="page">
      <PageHeader title="Reports from your Money log" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Your year in review, trends over 12 months, side-by-side comparisons, any date range and a look ahead. Built only from what you log." />
      {txns.length === 0 && <Callout tone="info">Add some entries in the Money log (or try sample data on the Today page) to fill these reports.</Callout>}
      <Tabs label="Reports" value={tab} onChange={setTab} options={TABS} />
      {tab === 'year' && <Year txns={txns} fmt={fmt} t={t} />}
      {tab === 'trends' && <Trends txns={txns} fmt={fmt} ym={ym} t={t} />}
      {tab === 'compare' && <Compare txns={txns} fmt={fmt} ym={ym} />}
      {tab === 'range' && <Range txns={txns} fmt={fmt} t={t} />}
      {tab === 'ahead' && <Ahead txns={txns} fmt={fmt} t={t} ym={ym} />}
    </div>
  );
}

function Year({ txns, fmt, t }: { txns: Txn[]; fmt: Fmt; t: string }) {
  const years = [...new Set(txns.map((x) => x.date.slice(0, 4)))].sort().reverse();
  const [year, setYear] = useState(years[0] ?? t.slice(0, 4));
  const y = yearInReview(txns, year);
  const lines = y ? [
    `${y.entries} entries logged in ${y.year}.`,
    `Money in ${fmt(y.income)}, out ${fmt(y.spending)}${y.ratePct !== null ? ` — you kept ${y.ratePct}%` : ''}.`,
    y.topCategory && `Most went on ${y.topCategory.name}: ${fmt(y.topCategory.total)}.`,
    y.topMerchant && `Your favourite place was “${y.topMerchant.name}”: ${fmt(y.topMerchant.total)}.`,
    y.biggestMonth && `Biggest month: ${y.biggestMonth.ym} (${fmt(y.biggestMonth.spent)}). Quietest: ${y.quietestMonth!.ym} (${fmt(y.quietestMonth!.spent)}).`,
    y.busiestWeekday && `You spent most on ${y.busiestWeekday}s.`,
    y.biggestSpend && `Largest single spend: ${y.biggestSpend.note || 'an entry'} on ${y.biggestSpend.date}, ${fmt(y.biggestSpend.amount)}.`,
    `${y.noSpendDays} days with no spending at all.`,
  ].filter(Boolean) as string[] : [];
  return (
    <>
      <Field label="Year"><select className="input" aria-label="Review year" value={year} onChange={(e) => setYear(e.target.value)} style={{ maxWidth: 140 }}>{(years.length ? years : [year]).map((x) => <option key={x}>{x}</option>)}</select></Field>
      {!y ? <p className="faint">Nothing logged in {year}.</p> : <>
        <div className="grid cols-4 mt"><Kpi label="Came in" value={fmt(y.income)} /><Kpi label="Went out" value={fmt(y.spending)} /><Kpi label="Kept" value={fmt(y.saved)} /><Kpi label="Savings rate" value={y.ratePct === null ? '—' : `${y.ratePct}%`} /></div>
        <Card title={`${year} in review`} actions={<button className="btn sm" onClick={() => void navigator.clipboard?.writeText(lines.join('\n'))}><Copy size={14} aria-hidden="true" /> Copy</button>}>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 15, lineHeight: 1.7 }}>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
        </Card></>}
    </>
  );
}

function Trends({ txns, fmt, ym, t }: { txns: Txn[]; fmt: Fmt; ym: string; t: string }) {
  const ct = categoryTrend(txns, ym, 12), sr = savingsRateTrend(txns, ym, 12), ad = avgDailyByMonth(txns, ym, 12);
  const from = `${shiftYm(ym, -2)}-01`, ww = weekendVsWeekday(txns, from, t);
  const changes = biggestChanges(txns, ym);
  return (
    <>
      {changes.length > 0 && <Callout tone="info" title="Biggest changes this month">{changes.slice(0, 4).map((c) => `${c.name} ${c.change > 0 ? 'up' : 'down'} ${fmt(Math.abs(c.change))}${c.pct !== null ? ` (${c.pct > 0 ? '+' : ''}${c.pct}%)` : ''} against the 3-month average`).join('; ')}.</Callout>}
      <Lines title="Top categories by month" labels={ct.months} series={ct.series} fmt={fmt} name="category-trend" />
      <div className="grid cols-2">
        <Lines title="Savings rate by month" labels={sr.map((s) => s.ym)} series={[{ name: 'Savings rate %', values: sr.map((s) => s.ratePct) }]} fmt={fmt} name="savings-rate" />
        <Lines title="Average spend a day" labels={ad.map((s) => s.ym)} series={[{ name: 'A day', values: ad.map((s) => s.perDay) }]} fmt={fmt} name="daily-spend" />
      </div>
      <Card title="Weekends and weekdays" subtitle="Last 3 months, average spend a day.">
        <div className="grid cols-2"><Kpi label="On a weekend day" value={fmt(ww.weekendPerDay)} /><Kpi label="On a weekday" value={fmt(ww.weekdayPerDay)} /></div>
      </Card>
    </>
  );
}

function Compare({ txns, fmt, ym }: { txns: Txn[]; fmt: Fmt; ym: string }) {
  const [mode, setMode] = useState<'month' | 'year'>('month');
  const [a, setA] = useState(shiftYm(ym, -1)), [b, setB] = useState(ym);
  const [ya, setYa] = useState(String(+ym.slice(0, 4) - 1)), [yb, setYb] = useState(ym.slice(0, 4));
  const c = mode === 'month' ? compare(txns, a, b) : compare(txns, ya, yb);
  const la = mode === 'month' ? a : ya, lb = mode === 'month' ? b : yb;
  return (
    <>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="Compare"><select className="input" aria-label="Compare months or years" value={mode} onChange={(e) => setMode(e.target.value as 'month' | 'year')}><option value="month">Two months</option><option value="year">Two years</option></select></Field>
        {mode === 'month' ? <>
          <Field label="First"><input className="input" type="month" aria-label="First month" value={a} onChange={(e) => setA(e.target.value)} /></Field>
          <Field label="Second"><input className="input" type="month" aria-label="Second month" value={b} onChange={(e) => setB(e.target.value)} /></Field>
        </> : <>
          <Field label="First"><input className="input" inputMode="numeric" aria-label="First year" value={ya} onChange={(e) => setYa(e.target.value.replace(/\D/g, '').slice(0, 4))} /></Field>
          <Field label="Second"><input className="input" inputMode="numeric" aria-label="Second year" value={yb} onChange={(e) => setYb(e.target.value.replace(/\D/g, '').slice(0, 4))} /></Field>
        </>}
      </div>
      <div className="grid cols-3 mt">
        <Kpi label={`Spent ${la}`} value={fmt(c.a.spending)} /><Kpi label={`Spent ${lb}`} value={fmt(c.b.spending)} delta={c.a.spending ? `${c.b.spending >= c.a.spending ? '+' : ''}${Math.round(((c.b.spending - c.a.spending) / c.a.spending) * 100)}%` : undefined} deltaTone={c.b.spending > c.a.spending ? 'neg' : 'pos'} />
        <Kpi label={`Saved ${la} → ${lb}`} value={`${fmt(c.a.saved)} → ${fmt(c.b.saved)}`} />
      </div>
      <Card title="By category" flush>
        {c.rows.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Nothing to compare.</p> : (
          <div className="table-wrap"><table className="table" aria-label="Comparison by category"><thead><tr><th>Category</th><th className="num">{la}</th><th className="num">{lb}</th><th className="num">Change</th></tr></thead>
            <tbody>{c.rows.map((r) => <tr key={r.name}><td>{r.name}</td><td className="num">{fmt(r.a)}</td><td className="num">{fmt(r.b)}</td><td className="num">{r.change > 0 ? '+' : ''}{fmt(r.change)}{r.pct !== null ? ` (${r.pct > 0 ? '+' : ''}${r.pct}%)` : ''}</td></tr>)}</tbody></table></div>)}
      </Card>
    </>
  );
}

function Range({ txns, fmt, t }: { txns: Txn[]; fmt: Fmt; t: string }) {
  const [from, setFrom] = useState(`${t.slice(0, 4)}-01-01`), [to, setTo] = useState(t);
  const [detailed, setDetailed] = useState(false);
  const [view, setView] = useState<'categories' | 'sources' | 'tags' | 'merchants'>('categories');
  const r = rangeReport(txns, from, to);
  const text = rangeText(r, `${from} to ${to}`, fmt, detailed);
  const rows = r[view];
  const print = () => { const w = window.open('', '_blank'); if (!w) return; const pre = w.document.createElement('pre'); pre.textContent = text; pre.style.cssText = 'font:14px/1.6 sans-serif;white-space:pre-wrap;padding:24px'; w.document.body.appendChild(pre); w.print(); };
  return (
    <>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <Field label="From"><input className="input" type="date" aria-label="Report from" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input className="input" type="date" aria-label="Report to" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        <label className="row" style={{ gap: 6, fontSize: 14 }}><input type="checkbox" checked={detailed} onChange={(e) => setDetailed(e.target.checked)} /> Detailed report</label>
      </div>
      <div className="grid cols-4 mt"><Kpi label="In" value={fmt(r.income)} /><Kpi label="Out" value={fmt(r.spending)} /><Kpi label="Saved" value={fmt(r.saved)} /><Kpi label="A day" value={fmt(r.perDay)} /></div>
      <Card title="Breakdown" flush actions={
        <select className="input" aria-label="Breakdown by" value={view} onChange={(e) => setView(e.target.value as typeof view)} style={{ maxWidth: 170 }}>
          <option value="categories">Spending by category</option><option value="sources">Income sources</option><option value="tags">By #tag or person</option><option value="merchants">By shop or payee</option>
        </select>}>
        {rows.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Nothing here for these dates.</p> : (
          <div className="table-wrap"><table className="table" aria-label="Breakdown"><thead><tr><th>Name</th><th className="num">Total</th>{view === 'categories' && <th className="num">Of income</th>}</tr></thead>
            <tbody>{rows.slice(0, 30).map((x) => <tr key={x.name}><td>{view === 'tags' ? `#${x.name}` : x.name}</td><td className="num">{fmt(x.total)}</td>{view === 'categories' && <td className="num">{'pctOfIncome' in x && x.pctOfIncome !== null ? `${x.pctOfIncome}%` : '—'}</td>}</tr>)}</tbody></table></div>)}
      </Card>
      <Card title="Report to share or print" actions={<div className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => void navigator.clipboard?.writeText(text)}><Copy size={14} aria-hidden="true" /> Copy</button><button className="btn sm" onClick={print}><Printer size={14} aria-hidden="true" /> Print</button></div>}>
        <textarea className="input" aria-label="Range report" rows={detailed ? 16 : 10} readOnly value={text} style={{ width: '100%' }} />
      </Card>
    </>
  );
}

function Ahead({ txns, fmt, t, ym }: { txns: Txn[]; fmt: Fmt; t: string; ym: string }) {
  const [bills] = usePersisted<Bill[]>('bills.list', []);
  const [cf, setCf] = usePersisted<{ start: number | null; incomeDay: number | null; income: number | null }>('review.cash', { start: null, incomeDay: 1, income: null });
  const fc = forecastNext(txns, shiftYm(ym, -1), 6);
  const perDay = fc ? fc.total / 30 : 0;
  const ref = useRef<SVGSVGElement>(null);
  const f = cf.start !== null ? cashForecast({ start: cf.start, todayISO: t, days: 60, incomeDay: cf.incomeDay, income: cf.income ?? 0, perDay: Math.round(perDay), bills: bills.flatMap((b) => [{ due: b.due, amount: b.amount }]) }) : null;
  const W = 600, H = 160;
  const vals = f?.points.map((p) => p.balance) ?? [0], hi = Math.max(1, ...vals), lo = Math.min(0, ...vals);
  const y = (v: number) => 8 + (1 - (v - lo) / (hi - lo || 1)) * (H - 24);
  return (
    <>
      <Card title="Next month's spending, roughly" subtitle={fc ? `The average of the last ${fc.months} month${fc.months === 1 ? '' : 's'} with spending.` : 'Needs at least one past month of spending.'}>
        {fc && <><p style={{ fontSize: 15, margin: '0 0 6px' }}>About <strong>{fmt(fc.total)}</strong> next month.</p>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{fc.categories.slice(0, 6).map((c) => <li key={c.name}>{c.name}: {fmt(c.total)}</li>)}</ul></>}
      </Card>
      <Card title="Cash over the next 60 days" subtitle="From today's balance, your pay day, bills on the Bills page and the usual daily spending. Shows the lowest day." actions={f ? <SaveSvg target={ref} name="cash-forecast" /> : undefined}>
        <div className="grid cols-3">
          <NumberField label="Money in the bank today" value={cf.start} onChange={(v) => setCf({ ...cf, start: v })} />
          <NumberField label="Pay day (day of month)" value={cf.incomeDay} min={1} onChange={(v) => setCf({ ...cf, incomeDay: v })} />
          <NumberField label="Pay each month" value={cf.income} min={0} onChange={(v) => setCf({ ...cf, income: v })} />
        </div>
        {f && <>
          <p style={{ fontSize: 14 }}>Lowest point: <strong>{fmt(f.lowest.balance)}</strong> on {f.lowest.date}. {f.goesNegative ? 'You would run short; move a bill or set money aside.' : 'You stay above zero.'} Daily spending assumed: {fmt(perDay)}.</p>
          <svg ref={ref} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cash forecast for 60 days" style={{ width: '100%', maxWidth: W, background: 'var(--surface, #fff)' }}>
            <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="#dc2626" strokeOpacity={0.4} strokeDasharray="4 4" />
            <polyline fill="none" stroke="#4f6bed" strokeWidth={2} points={f.points.map((p, i) => `${(i * W) / (f.points.length - 1)},${y(p.balance)}`).join(' ')} />
          </svg>
        </>}
      </Card>
    </>
  );
}
