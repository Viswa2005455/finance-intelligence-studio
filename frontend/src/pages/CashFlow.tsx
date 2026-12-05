import { Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { C, ChartTooltip, Legend, axisProps, gridProps } from '../components/charts';
import { FromUpload } from '../components/FromUpload';
import { SaveLoad } from '../components/SaveLoad';
import { Badge, Callout, Card, ErrorBox, Formula, Kpi, LearnBox, NumberField, PageHeader, ReadingCard, Stable, Tabs, Warnings } from '../components/ui';
import { readCashBudget } from '../lib/readings';
import { api } from '../lib/api';
import { useCompanySources, type StatementData } from '../lib/company';
import { downloadFile, fmtCompact, fmtMoney, fmtNum, fmtPctPoints, isNum, toCSV } from '../lib/format';
import { useSettings } from '../lib/settings';
import { loadRaw, save } from '../lib/storage';
import { useAsync, useDebounced } from '../lib/useApi';
import { TAB_HELP } from '../lib/sectionHelp';

interface CashLine { name: string; values: (number | null)[] }
interface CBState { periods: string[]; opening: number | null; minimum: number | null; receipts: CashLine[]; payments: CashLine[]; rate?: number | null; repay?: boolean }
interface CBRes {
  periods: { period: string; opening: number; receipts: number; payments: number; net_flow: number; financing: number; closing: number; closing_without_financing: number; interest: number; repayment: number; loan_balance: number }[];
  total_interest: number; total_repayment: number; peak_loan: number; ending_loan: number;
  total_receipts: number; total_payments: number; total_financing: number; lowest_closing_without_financing: number; lowest_period: string;
  first_negative_period: string | null; receipts_by_line: Record<string, number>; payments_by_line: Record<string, number>; warnings: string[];
  runway: { average_net_burn: number; months: number | null; message: string } | null;
}

const MONTHS = ['Apr-26', 'May-26', 'Jun-26', 'Jul-26', 'Aug-26', 'Sep-26', 'Oct-26', 'Nov-26', 'Dec-26', 'Jan-27', 'Feb-27', 'Mar-27'];
const EXAMPLE: CBState = {
  periods: MONTHS, opening: 250000, minimum: 100000,
  receipts: [
    { name: 'Cash sales', values: [120000, 110000, 95000, 90000, 100000, 130000, 160000, 170000, 150000, 115000, 120000, 140000] },
    { name: 'Collections from debtors', values: [180000, 175000, 160000, 150000, 150000, 175000, 210000, 240000, 230000, 200000, 185000, 195000] },
  ],
  payments: [
    { name: 'Suppliers', values: [160000, 170000, 175000, 180000, 185000, 175000, 160000, 150000, 140000, 150000, 155000, 160000] },
    { name: 'Salaries', values: [95000, 95000, 95000, 95000, 95000, 95000, 95000, 95000, 95000, 98000, 98000, 98000] },
    { name: 'Rent & utilities', values: [30000, 30000, 30000, 30000, 30000, 30000, 30000, 30000, 30000, 30000, 30000, 30000] },
    { name: 'Equipment purchase', values: [0, 0, 120000, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { name: 'Tax instalments', values: [0, 0, 25000, 0, 0, 25000, 0, 0, 25000, 0, 0, 25000] },
  ],
};

export function CashFlow() {
  const [tab, setTab] = useState<'cfs' | 'budget' | 'wc'>('cfs');
  return (
    <div className="page">
      <PageHeader title="Cash Flow & Working Capital"
        subtitle="Analyse the cash flow statement in a file you uploaded, plan cash month by month, and measure how much cash is tied up in working capital."
        actions={<Tabs label="View" help={TAB_HELP.cashflow} value={tab} onChange={setTab} options={[{ value: 'cfs', label: 'Cash flow statement' }, { value: 'budget', label: 'Cash budget & runway' }, { value: 'wc', label: 'Working capital' }]} />} />
      {tab === 'cfs' ? <CashFlowStatement /> : tab === 'budget' ? <CashBudget /> : <WorkingCapital />}
      <div className="mt">
        <LearnBox title="Cash budgets, runway and the cash conversion cycle">
          <div className="stack" style={{ fontSize: 13 }}>
            <p>A <b>cash budget</b> tracks actual receipts and payments, not revenue and expenses. A profitable company can still run out of cash if customers pay slowly or large purchases fall in the same month.</p>
            <Formula>{`Closing cash = Opening cash + Receipts − Payments + Financing
Runway (months) = Cash / Average monthly net burn
CCC = DIO + DSO − DPO
Cash released = (Receivables now − target) + (Inventory now − target) + (Payables target − now)`}</Formula>
            <p><b>Common mistake:</b> including non-cash items such as depreciation in a cash budget, or recording sales when invoiced rather than when collected.</p>
          </div>
        </LearnBox>
      </div>
    </div>
  );
}

/** Monthly input grid. Memoised (with memoised rows) so typing in one cell redraws only that row. */
const LinesEditor = memo(function LinesEditor({ title, lines, periods, onChange }: { title: string; lines: CashLine[]; periods: string[]; onChange: (l: CashLine[]) => void }) {
  const latest = useRef({ lines, onChange });
  latest.current = { lines, onChange };
  const setRow = useCallback((i: number, row: CashLine | null) => {
    const { lines: cur, onChange: emit } = latest.current;
    emit(row ? cur.map((x, j) => (j === i ? row : x)) : cur.filter((_, j) => j !== i));
  }, []);
  return (
    <Card title={title} flush actions={<button className="btn sm" onClick={() => onChange([...lines, { name: 'New line', values: Array(periods.length).fill(0) }])}><Plus size={14} />Line</button>}>
      <div className="table-wrap" tabIndex={0} style={{ border: 0, borderRadius: 0 }}>
        <table className="data">
          <thead><tr><th>Line</th>{periods.map((p) => <th key={p} className="r">{p}</th>)}<th className="r">Total</th><th /></tr></thead>
          <tbody>
            {lines.map((l, i) => <LineRow key={i} index={i} line={l} periods={periods} setRow={setRow} />)}
          </tbody>
        </table>
      </div>
    </Card>
  );
});

const LineRow = memo(function LineRow({ index: i, line: l, periods, setRow }: { index: number; line: CashLine; periods: string[]; setRow: (i: number, row: CashLine | null) => void }) {
  return (
    <tr>
      <td style={{ minWidth: 170 }}><input className="input compact" aria-label="Line name" value={l.name} onChange={(e) => setRow(i, { ...l, name: e.target.value })} /></td>
      {l.values.map((v, k) => (
        <td key={k} style={{ minWidth: 118 }}>
          <NumberField compact ariaLabel={`${l.name} ${periods[k]}`} value={v} min={0} required
            onChange={(nv) => setRow(i, { ...l, values: l.values.map((y, m) => (m === k ? nv : y)) })} />
        </td>
      ))}
      <td className="r">{fmtNum(l.values.reduce<number>((a, b) => a + (b ?? 0), 0), 0)}</td>
      <td><button className="btn icon sm ghost" aria-label={`Remove ${l.name}`} onClick={() => setRow(i, null)}><Trash2 size={14} /></button></td>
    </tr>
  );
});

function CashBudget() {
  const { settings } = useSettings();
  const cur = settings.currency;
  const [s, setS] = useState<{ data: CBState; isExample: boolean }>(() => loadRaw('fis.cashbudget', { data: EXAMPLE, isExample: true }));
  const set = (d: CBState, example = false) => { const n = { data: d, isExample: example }; setS(n); save('fis.cashbudget', n); };
  const d = s.data;
  const latest = useRef(d);
  latest.current = d;
  const setReceipts = useCallback((l: CashLine[]) => set({ ...latest.current, receipts: l }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const setPayments = useCallback((l: CashLine[]) => set({ ...latest.current, payments: l }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const incomplete = d.opening === null || [...d.receipts, ...d.payments].some((l) => l.values.some((v) => v === null) || !l.name.trim());
  const body = useMemo(() => (incomplete ? null : { periods: d.periods, opening_cash: d.opening, minimum_cash: d.minimum ?? 0, interest_rate_pct: d.rate ?? 0, repay: !!d.repay, receipts: d.receipts, payments: d.payments }), [d, incomplete]);
  const req = useDebounced(body, 150);
  const res = useAsync((signal) => api.post<CBRes>('/api/finance/cash-budget', req, { signal }), [JSON.stringify(req)], !!req);
  const r = res.data;

  const exportCsv = () => {
    if (!r) return;
    const rows: unknown[][] = [['Cash budget', s.isExample ? 'EXAMPLE DATA' : 'User data'], ['Minimum cash', d.minimum ?? 0], [],
      ['Line', ...d.periods, 'Total'], ...d.receipts.map((l) => [`Receipt: ${l.name}`, ...l.values, l.values.reduce<number>((a, b) => a + (b ?? 0), 0)]),
      ...d.payments.map((l) => [`Payment: ${l.name}`, ...l.values, l.values.reduce<number>((a, b) => a + (b ?? 0), 0)]), [],
      ['Opening', ...r.periods.map((p) => p.opening)], ['Net flow', ...r.periods.map((p) => p.net_flow)], ['Financing', ...r.periods.map((p) => p.financing)],
      ['Closing', ...r.periods.map((p) => p.closing)], ['Closing without financing', ...r.periods.map((p) => p.closing_without_financing)], ['Generated', new Date().toISOString()]];
    downloadFile('cash-budget.csv', toCSV(rows));
  };

  return (
    <div className="stack">
      <div className="row between">
        <div className="row">{s.isExample && <Badge tone="sample">Example data</Badge>}</div>
        <div className="row">
          <SaveLoad kind="cash_budget" label="cash budget" getData={() => d} onLoad={(x: CBState) => set(x)} />
          <button className="btn" onClick={() => set(EXAMPLE, true)}><RotateCcw size={15} />Example</button>
          <button className="btn" onClick={exportCsv} disabled={!r}><Download size={15} />Export CSV</button>
        </div>
      </div>
      {r && <div style={{ marginBottom: 16 }}><ReadingCard reading={readCashBudget(r, d.minimum, cur)} /></div>}
      <div className="grid cols-4">
        <Card><NumberField label="Opening cash" value={d.opening} onChange={(v) => set({ ...d, opening: v })} required /></Card>
        <Card><NumberField label="Minimum cash balance" value={d.minimum} onChange={(v) => set({ ...d, minimum: v })} min={0} hint="Shortfalls below this are financed" /></Card>
        <Kpi label="Peak financing needed" value={r ? fmtMoney(r.total_financing, cur) : '—'} deltaTone={r && r.total_financing > 0 ? 'neg' : 'pos'} delta={r ? (r.total_financing > 0 ? 'Arrange a facility in advance' : 'No financing needed') : undefined} />
        <Kpi label="Cash runway (without financing)"
          value={r ? (r.first_negative_period ? `Runs out ${r.first_negative_period}` : r.runway && isNum(r.runway.months) ? `${fmtNum(r.runway.months, 1)} months` : 'Not burning cash') : '—'}
          deltaTone={r?.first_negative_period ? 'neg' : 'muted'}
          delta={r ? `Lowest unfinanced cash ${fmtMoney(r.lowest_closing_without_financing, cur)} (${r.lowest_period})` : undefined} />
      </div>
      <div className="grid cols-4">
        <Card><NumberField label="Interest on financing (% a year)" value={d.rate ?? null} onChange={(v) => set({ ...d, rate: v })} min={0} hint="Charged each month on the balance owed. Leave blank for none." /></Card>
        <Card><label className="row" style={{ fontSize: 13.5 }}><input type="checkbox" checked={!!d.repay} onChange={(e) => set({ ...d, repay: e.target.checked })} />Repay financing from spare cash</label><p className="faint" style={{ fontSize: 12, margin: '6px 0 0' }}>Cash above the minimum balance is used to pay the loan back.</p></Card>
        {r && (r.total_interest > 0 || r.total_repayment > 0 || r.ending_loan > 0) && <Kpi label="Interest paid" value={fmtMoney(r.total_interest, cur)} delta={r.ending_loan > 0 ? `${fmtMoney(r.ending_loan, cur)} still owed at the end` : 'Loan fully repaid'} deltaTone={r.ending_loan > 0 ? 'neg' : 'pos'} />}
        {r && r.peak_loan > 0 && <Kpi label="Highest loan balance" value={fmtMoney(r.peak_loan, cur)} />}
      </div>
      {res.error && <ErrorBox error={res.error} />}
      {incomplete && <Callout tone="warn">Fill in every cell (use 0 where there is no flow) and the opening cash. Blanks are not treated as zero.</Callout>}
      {r && <Warnings items={r.warnings} />}
      <Stable deps={[r, cur, req?.minimum_cash]} render={() => r && (
        <div className="grid cols-2">
          <Card title="Cash balance" subtitle="Closing cash with and without financing, against the minimum balance">
            <div className="chart">
              <ResponsiveContainer>
                <ComposedChart data={r.periods} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="period" {...axisProps} />
                  <YAxis {...axisProps} width={56} tickFormatter={(v) => fmtCompact(v, cur)} />
                  <Tooltip content={<ChartTooltip format={(v) => fmtMoney(v, cur)} />} />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  {isNum(req?.minimum_cash) && req.minimum_cash > 0 && <ReferenceLine y={req.minimum_cash} stroke={C.c4} strokeDasharray="5 4" />}
                  <Bar dataKey="financing" name="Financing drawn" fill={C.c3} radius={[4, 4, 0, 0]} maxBarSize={22} />
                  <Line dataKey="closing" name="Closing (with financing)" stroke={C.c1} strokeWidth={2.4} dot={{ r: 2.5 }} />
                  <Line dataKey="closing_without_financing" name="Closing (no financing)" stroke={C.neg} strokeWidth={1.8} strokeDasharray="5 4" dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <Legend items={[{ label: 'Closing with financing', color: 'var(--chart-1)' }, { label: 'Without financing', color: 'var(--negative)', dashed: true },
              { label: 'Minimum balance', color: 'var(--chart-4)', dashed: true }, { label: 'Financing drawn', color: 'var(--chart-3)' }]} />
          </Card>
          <Card title="Receipts vs payments" subtitle="Monthly inflows and outflows">
            <div className="chart">
              <ResponsiveContainer>
                <BarChart data={r.periods} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="period" {...axisProps} />
                  <YAxis {...axisProps} width={56} tickFormatter={(v) => fmtCompact(v, cur)} />
                  <Tooltip cursor={{ fill: 'var(--bg-hover)' }} content={<ChartTooltip format={(v) => fmtMoney(v, cur)} />} />
                  <Bar dataKey="receipts" name="Receipts" fill={C.c1} radius={[4, 4, 0, 0]} maxBarSize={16} />
                  <Bar dataKey="payments" name="Payments" fill={C.neg} radius={[4, 4, 0, 0]} maxBarSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Legend items={[{ label: 'Receipts', color: 'var(--chart-1)' }, { label: 'Payments', color: 'var(--negative)' }]} />
          </Card>
        </div>
      )} />
      <Stable deps={[r]} render={() => r && (
        <Card title="Cash budget" flush>
          <div className="table-wrap" tabIndex={0} style={{ border: 0, borderRadius: 0 }}>
            <table className="data">
              <thead><tr><th />{r.periods.map((p) => <th key={p.period} className="r">{p.period}</th>)}</tr></thead>
              <tbody>
                {([['Opening cash', 'opening'], ['+ Receipts', 'receipts'], ['− Payments', 'payments'], ['= Net cash flow', 'net_flow'], ['+ Financing', 'financing'], ...(r.total_interest > 0 ? [['− Interest paid', 'interest'] as const] : []), ...(r.total_repayment > 0 ? [['− Loan repaid', 'repayment'] as const] : []), ['Closing cash', 'closing']] as readonly (readonly [string, 'opening' | 'receipts' | 'payments' | 'net_flow' | 'financing' | 'interest' | 'repayment' | 'closing'])[]).map(([label, k]) => (
                  <tr key={k} style={k === 'closing' || k === 'net_flow' ? { fontWeight: 650 } : undefined}>
                    <td>{label}</td>{r.periods.map((p) => <td key={p.period} className={`r ${k === 'net_flow' ? (p.net_flow >= 0 ? 'pos' : 'neg') : ''}`}>{fmtNum(p[k], 0)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )} />
      <LinesEditor title="Receipts (cash in)" lines={d.receipts} periods={d.periods} onChange={setReceipts} />
      <LinesEditor title="Payments (cash out)" lines={d.payments} periods={d.periods} onChange={setPayments} />
      <Callout tone="info">Financing is drawn to restore the minimum balance in any month it is breached. Add an interest rate to charge interest on the balance owed, and tick the repayment box to pay it back from any cash above the minimum.</Callout>
    </div>
  );
}


interface StmtReport {
  periods: string[];
  lines: { label: string; statement: string; key: string | null; values: (number | null)[]; changes: ({ absolute: number | null; pct: number | null; note: string | null } | null)[] }[];
  metrics: Record<string, (number | null)[]>;
  checks: { name: string; period: string; status: 'pass' | 'fail' | 'insufficient'; difference: number | null; detail: string }[];
  notes: string[];
}

const CASH_METRICS: [string, string, 'pct' | 'num' | 'x'][] = [
  ['free_cash_flow', 'Free cash flow (operating cash flow − capital expenditure)', 'num'], ['fcf_margin_pct', 'Free cash flow margin', 'pct'],
  ['cash_conversion', 'Cash conversion (operating cash flow / net income)', 'x'], ['accruals_ratio_pct', 'Accruals ratio ((net income − operating cash flow) / average assets)', 'pct'],
  ['capex_to_da', 'Capital expenditure / depreciation & amortisation', 'x'],
];

/** The cash flow statement of an uploaded file (or saved company): every line, the three sections, cash metrics and the engine's reconciliation checks. */
function CashFlowStatement() {
  const { sources } = useCompanySources();
  const real = sources?.filter((x) => !x.isExample) ?? [];
  const [id, setId] = useState('');
  const [data, setData] = useState<StatementData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  useEffect(() => { if (!id && real.length) setId(real[0].id); }, [real.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const src = real.find((x) => x.id === id);
    if (!src) return;
    setData(null); setLoadError(null);
    src.load().then(setData).catch((e) => setLoadError((e as Error).message));
  }, [id, real.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = useMemo(() => (data ? { periods: data.periods, lines: data.lines.map((l) => ({ label: l.label.slice(0, 160), statement: l.statement, key: l.key, values: l.values, source: l.source?.slice(0, 400) ?? null })) } : null), [data]);
  const res = useAsync((signal) => api.post<StmtReport>('/api/finance/statements', body, { signal }), [JSON.stringify(body)], !!body);
  const r = res.data;
  const cf = r?.lines.filter((l) => l.statement === 'cashflow') ?? [];
  const at = (k: string, i: number) => cf.find((l) => l.key === k)?.values[i] ?? null;
  const n = r ? r.periods.length - 1 : 0;
  const unitNote = data?.units === '' ? 'amounts as written in the file' : [data?.currency, data?.units ? `in ${data.units}` : ''].filter(Boolean).join(' ');
  const num = (v: number | null | undefined) => (isNum(v) ? fmtNum(v, Math.abs(v) >= 1000 || Number.isInteger(v) ? 0 : 2) : '—');
  const metric = (key: string, kind: string, i: number) => { const v = r?.metrics[key]?.[i]; return !isNum(v) ? '—' : kind === 'pct' ? fmtPctPoints(v, 1) : kind === 'x' ? `${fmtNum(v, 2)}×` : num(v); };
  const sectionChart = r ? r.periods.map((p, i) => ({ name: p, Operating: at('operating_cash_flow', i), Investing: at('investing_cash_flow', i), Financing: at('financing_cash_flow', i) })) : [];
  const cashChecks = r?.checks.filter((c) => /cash/i.test(c.name) && c.status !== 'insufficient') ?? [];

  return (
    <div className="stack">
      <Card title="Source" subtitle="The file or saved company whose cash flow statement is analysed">
        {!sources ? <p className="faint" style={{ margin: 0 }}>Looking for your files…</p>
          : !real.length ? <p className="muted" style={{ margin: 0 }}>No statement file yet. <Link to="/upload">Upload a statement</Link> (Excel, CSV or PDF) that includes a cash flow statement, or use the other two views for example data.</p>
            : (
              <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <select className="input" aria-label="File or company" value={id} onChange={(e) => setId(e.target.value)} style={{ maxWidth: 520 }}>
                  {real.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
                {data && <span className="faint" style={{ fontSize: 12.5 }}>{data.periods.join(' · ')}{unitNote ? ` · ${unitNote}` : ''}</span>}
              </div>
            )}
        {loadError && <div className="mt-sm"><ErrorBox error={loadError} /></div>}
      </Card>

      {data && res.error && <ErrorBox error={res.error} />}
      {data && r && !cf.length && (
        <Callout tone="warn" title="No cash flow statement in this file">
          The file's statements were read, but none is a cash flow statement (operating, investing and financing activities). Upload the file that includes it, or open
          {' '}<Link to="/statements">Financial Statements</Link> to check what was read.
        </Callout>
      )}

      {r && cf.length > 0 && (
        <>
          <div className="grid cols-4">
            <Kpi label={`Operating cash flow (${r.periods[n]})`} value={num(at('operating_cash_flow', n))} delta={n > 0 ? `${r.periods[n - 1]}: ${num(at('operating_cash_flow', n - 1))}` : undefined} />
            <Kpi label="Free cash flow" value={metric('free_cash_flow', 'num', n)} delta={n > 0 ? `${r.periods[n - 1]}: ${metric('free_cash_flow', 'num', n - 1)}` : undefined} />
            <Kpi label="Cash conversion (OCF / net income)" value={metric('cash_conversion', 'x', n)} delta={n > 0 ? `${r.periods[n - 1]}: ${metric('cash_conversion', 'x', n - 1)}` : undefined} />
            <Kpi label="Net change in cash" value={num(at('net_change_in_cash', n))} delta={`Ending cash ${num(at('ending_cash', n))}`} />
          </div>

          {sectionChart.some((d) => d.Operating !== null || d.Investing !== null || d.Financing !== null) && (
            <Card title="Where the cash came from and went" subtitle="Operating, investing and financing cash flows by period">
              <div className="chart">
                <ResponsiveContainer>
                  <BarChart data={sectionChart} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="name" {...axisProps} />
                    <YAxis {...axisProps} width={56} tickFormatter={(x) => fmtCompact(x)} />
                    <ReferenceLine y={0} stroke="var(--border-strong)" />
                    <Tooltip cursor={{ fill: 'var(--bg-hover)' }} content={<ChartTooltip format={(x) => num(x)} />} />
                    <Bar dataKey="Operating" fill={C.c1} radius={[4, 4, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="Investing" fill={C.c2} radius={[4, 4, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="Financing" fill={C.c3} radius={[4, 4, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <Legend items={[{ label: 'Operating', color: 'var(--chart-1)' }, { label: 'Investing', color: 'var(--chart-2)' }, { label: 'Financing', color: 'var(--chart-3)' }]} />
            </Card>
          )}

          <Card title="Cash flow statement" subtitle={`Every line as read from the file${unitNote ? `, ${unitNote}` : ''}. Lines that match a standard item are in bold.`} flush>
            <div className="table-wrap" tabIndex={0} style={{ border: 0, borderRadius: 0 }}>
              <table className="data">
                <thead><tr><th>Line</th>{r.periods.map((p) => <th key={p} className="r">{p}</th>)}{n > 0 && <th className="r">Change</th>}</tr></thead>
                <tbody>{cf.map((l, i) => {
                  const ch = n > 0 ? l.changes[n] : null;
                  return (
                    <tr key={`${l.label}-${i}`}>
                      <td style={{ whiteSpace: 'normal', fontWeight: l.key ? 600 : 400 }}>{l.label}</td>
                      {l.values.map((v, j) => <td key={j} className="r num">{num(v)}</td>)}
                      {n > 0 && <td className="r num">{ch && isNum(ch.pct) ? fmtPctPoints(ch.pct, 1) : '—'}</td>}
                    </tr>
                  );
                })}</tbody>
              </table>
            </div>
          </Card>

          <div className="grid cols-2">
            <Card title="Cash metrics" subtitle="From the statements engine; each uses the lines above and the income statement and balance sheet in the same file">
              <div className="table-wrap" tabIndex={0}>
                <table className="data">
                  <thead><tr><th>Metric</th>{r.periods.map((p) => <th key={p} className="r">{p}</th>)}</tr></thead>
                  <tbody>{CASH_METRICS.map(([k, label, kind]) => <tr key={k}><td style={{ whiteSpace: 'normal' }}>{label}</td>{r.periods.map((_, i) => <td key={i} className="r num">{metric(k, kind, i)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <p className="faint mt-sm" style={{ fontSize: 12 }}>A metric shows a dash when a line it needs is not in the file; nothing is estimated.</p>
            </Card>
            <Card title="Reconciliation checks" subtitle="Do the cash flow lines add up?">
              {cashChecks.length ? cashChecks.map((c, i) => (
                <div key={i} className="metric-row" style={{ alignItems: 'flex-start' }}>
                  <span style={{ whiteSpace: 'normal' }}>{c.name} <span className="faint">({c.period})</span><div className="faint" style={{ fontSize: 11.5 }}>{c.detail}</div></span>
                  <Badge tone={c.status === 'pass' ? 'accent' : 'neg'}>{c.status === 'pass' ? 'Pass' : `Fails by ${num(c.difference)}`}</Badge>
                </div>
              )) : <p className="faint" style={{ margin: 0 }}>No cash check could be run: the file lacks the opening cash, net change or ending cash lines.</p>}
            </Card>
          </div>
          <Callout tone="info">Figures read from a PDF can be misaligned. Confirm the key numbers against the source page before relying on them.</Callout>
        </>
      )}
    </div>
  );
}

interface WCRes {
  dso: number; dio: number; dpo: number; ccc: number; target_dso: number; target_dio: number; target_dpo: number; target_ccc: number;
  receivables: number; inventory: number; payables: number; target_receivables: number; target_inventory: number; target_payables: number;
  nwc: number; target_nwc: number; cash_released: number; breakdown: Record<string, number>;
}

function WorkingCapital() {
  const { settings } = useSettings();
  const cur = settings.currency;
  const [v, setV] = useState<Record<string, number | null>>({ revenue: 5000, cogs: 3100, receivables: 720, inventory: 610, payables: 430, target_dso: 45, target_dio: 60, target_dpo: 55, days: 365 });
  const [fromFile, setFromFile] = useState<string | null>(null);
  const ok = Object.values(v).every(isNum);
  const req = useDebounced(ok ? v : null, 150);
  const res = useAsync((signal) => api.post<WCRes>('/api/finance/working-capital', req, { signal }), [JSON.stringify(req)], !!req);
  const r = res.data;
  const f = (k: string, label: string, hint?: string) => <NumberField label={label} value={v[k]} onChange={(n) => setV({ ...v, [k]: n })} required min={0} hint={hint} />;
  const daysChart = r ? [
    { name: 'DSO', current: r.dso, target: r.target_dso }, { name: 'DIO', current: r.dio, target: r.target_dio },
    { name: 'DPO', current: r.dpo, target: r.target_dpo }, { name: 'CCC', current: r.ccc, target: r.target_ccc },
  ] : [];
  return (
    <div className="grid cols-3">
      <div className="stack">
        <FromUpload title="Use figures from a file" keys={['revenue', 'cogs', 'receivables', 'inventory', 'accounts_payable']}
          labels={{ revenue: 'Revenue', cogs: 'Cost of goods sold', receivables: 'Receivables', inventory: 'Inventory', accounts_payable: 'Payables' }}
          onApply={(f) => { setFromFile(`${f.name}, ${f.period}`); setV((x) => ({ ...x, revenue: f.value('revenue'), cogs: f.value('cogs'), receivables: f.value('receivables'), inventory: f.value('inventory'), payables: f.value('accounts_payable') })); }} />
        <Card title="Current position" subtitle={fromFile ? `From ${fromFile}: annual flows and closing balances. Days in period assumes a full year; change it for a quarter.` : 'Example inputs — annual flows and closing balances'}>
          <div className="form-grid">{f('revenue', 'Revenue')}{f('cogs', 'COGS')}{f('receivables', 'Receivables')}{f('inventory', 'Inventory')}{f('payables', 'Payables')}{f('days', 'Days in period')}</div>
        </Card>
        <Card title="Targets">
          <div className="form-grid">{f('target_dso', 'Target DSO', 'days')}{f('target_dio', 'Target DIO', 'days')}{f('target_dpo', 'Target DPO', 'days')}</div>
        </Card>
      </div>
      <div className="span-2 stack">
        {res.error && <ErrorBox error={res.error} />}
        <div className="grid cols-4">
          <Kpi label="Cash conversion cycle" value={r ? `${fmtNum(r.ccc, 1)} days` : '—'} delta={r ? `Target ${fmtNum(r.target_ccc, 1)} days` : undefined} />
          <Kpi label="Net working capital" value={r ? fmtMoney(r.nwc, cur) : '—'} delta={r ? `Target ${fmtMoney(r.target_nwc, cur)}` : undefined} />
          <Kpi label="Cash released at target" value={r ? fmtMoney(r.cash_released, cur) : '—'} deltaTone={r && r.cash_released >= 0 ? 'pos' : 'neg'} delta={r ? (r.cash_released >= 0 ? 'One-off cash inflow' : 'Additional cash tied up') : undefined} />
          <Kpi label="Cash per day of CCC" value={r ? fmtMoney((v.revenue ?? 0) / (v.days || 365), cur) : '—'} delta="≈ revenue per day" />
        </div>
        {r && (
          <div className="grid cols-2">
            <Card title="Days: current vs target">
              <div className="chart">
                <ResponsiveContainer>
                  <BarChart data={daysChart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="name" {...axisProps} />
                    <YAxis {...axisProps} width={44} />
                    <Tooltip cursor={{ fill: 'var(--bg-hover)' }} content={<ChartTooltip format={(x) => `${fmtNum(x, 1)} days`} />} />
                    <Bar dataKey="current" name="Current" fill={C.c2} radius={[4, 4, 0, 0]} maxBarSize={30} />
                    <Bar dataKey="target" name="Target" fill={C.c1} radius={[4, 4, 0, 0]} maxBarSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <Legend items={[{ label: 'Current', color: 'var(--chart-2)' }, { label: 'Target', color: 'var(--chart-1)' }]} />
            </Card>
            <Card title="Where the cash comes from">
              {Object.entries(r.breakdown).map(([k, x]) => (
                <div key={k} className="metric-row"><span style={{ textTransform: 'capitalize' }}>{k}</span><span className={`v ${x >= 0 ? 'pos' : 'neg'}`}>{x >= 0 ? '+' : ''}{fmtMoney(x, cur)}</span></div>
              ))}
              <div className="metric-row"><span><b>Total cash released</b></span><span className="v">{fmtMoney(r.cash_released, cur)}</span></div>
              <div className="mt"><Formula>{`Receivables: ${r.target_dso} × revenue / days = ${fmtNum(r.target_receivables, 1)}
Inventory:   ${r.target_dio} × COGS / days = ${fmtNum(r.target_inventory, 1)}
Payables:    ${r.target_dpo} × COGS / days = ${fmtNum(r.target_payables, 1)}`}</Formula></div>
              <p className="faint mt-sm" style={{ fontSize: 12.5 }}>Longer supplier terms release cash but may cost early-payment discounts or supplier goodwill.</p>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
