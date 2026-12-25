import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney, fmtNum } from '../lib/format';
import { cashFlowStatement, costVariances, inventoryValuation, journal, materiality, sampleSize } from '../lib/moreTools';
import { ageReceivables, BUCKETS } from '../lib/quickCalcs';
import { TAB_HELP } from '../lib/sectionHelp';
import { useSettings } from '../lib/settings';
import { loadRaw, save } from '../lib/storage';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

type Tab = 'cfs' | 'journal' | 'payables' | 'inventory' | 'sample' | 'materiality' | 'variance';
const TABS: { value: Tab; label: string }[] = [
  { value: 'cfs', label: 'Cash flow statement' }, { value: 'journal', label: 'Journal & trial balance' }, { value: 'payables', label: 'Payables ageing' },
  { value: 'inventory', label: 'Inventory: FIFO & average' }, { value: 'sample', label: 'Audit sample size' }, { value: 'materiality', label: 'Materiality' }, { value: 'variance', label: 'Cost variances' },
];
const n = (v: number | null) => v ?? 0;
const signed = (v: number) => `${v >= 0 ? '' : '−'}${fmtNum(Math.abs(v), 0)}`;

/** Everyday accounting and audit tasks: cash flow statements, journals, ageing, stock valuation, sampling, materiality and costing variances. */
export function AccountantToolkit() {
  const [tab, setTab] = useState<Tab>(() => loadRaw<Tab>('fis.acct.tab', 'cfs'));
  return (
    <div className="page">
      <PageHeader title="Accountant's Toolkit" badge={<Badge tone="accent">Accounts & audit</Badge>}
        subtitle="Cash flow statement, journal and trial balance, payables ageing, inventory valuation, audit sample size, materiality and standard costing variances." />
      <Tabs label="Tool" help={TAB_HELP.accountant} value={tab} onChange={(t) => { setTab(t); save('fis.acct.tab', t); }} options={TABS} />
      <div className="mt">
        {tab === 'cfs' && <CfsTool />}
        {tab === 'journal' && <JournalTool />}
        {tab === 'payables' && <PayablesTool />}
        {tab === 'inventory' && <InventoryTool />}
        {tab === 'sample' && <SampleTool />}
        {tab === 'materiality' && <MaterialityTool />}
        {tab === 'variance' && <VarianceTool />}
      </div>
    </div>
  );
}

function CfsTool() {
  const cur = useSettings().settings.currency;
  const keys = [
    ['profitAfterTax', 'Profit after tax', 1_200_000], ['depreciation', 'Depreciation', 300_000],
    ['openingReceivables', 'Receivables: opening', 800_000], ['closingReceivables', 'Receivables: closing', 950_000],
    ['openingInventory', 'Inventory: opening', 600_000], ['closingInventory', 'Inventory: closing', 550_000],
    ['openingPayables', 'Payables: opening', 500_000], ['closingPayables', 'Payables: closing', 620_000],
    ['capex', 'Spent on fixed assets', 700_000], ['assetSales', 'Received from asset sales', 50_000],
    ['openingDebt', 'Borrowings: opening', 2_000_000], ['closingDebt', 'Borrowings: closing', 1_700_000],
    ['equityRaised', 'New equity raised', 0], ['dividendsPaid', 'Dividends paid', 200_000],
    ['openingCash', 'Cash: opening', 400_000], ['closingCash', 'Cash: closing', 770_000],
  ] as const;
  const [v, setV] = usePersisted<Record<string, number>>('acct.cfs', Object.fromEntries(keys.map(([k, , d]) => [k, d])));
  const r = cashFlowStatement(Object.fromEntries(keys.map(([k]) => [k, v[k] ?? 0])) as unknown as Parameters<typeof cashFlowStatement>[0]);
  const tied = Math.abs(r.difference) < 0.5;
  return (
    <div className="stack">
      <Card title="Cash flow statement (indirect method)" subtitle="From the profit, depreciation and the change in each balance-sheet line">
        <div className="grid cols-4">{keys.map(([k, label]) => <NumberField key={k} label={label} value={v[k] ?? 0} onChange={(x) => setV({ ...v, [k]: n(x) })} />)}</div>
      </Card>
      <Card title="Statement" flush>
        <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
          <table className="data"><tbody>
            <tr><td>Profit after tax</td><td className="r">{signed(v.profitAfterTax ?? 0)}</td></tr>
            <tr><td>+ Depreciation</td><td className="r">{signed(v.depreciation ?? 0)}</td></tr>
            <tr><td>± Change in working capital</td><td className="r">{signed(r.workingCapitalChange)}</td></tr>
            <tr style={{ fontWeight: 650 }}><td>Cash from operations</td><td className="r">{signed(r.operating)}</td></tr>
            <tr style={{ fontWeight: 650 }}><td>Cash from investing</td><td className="r">{signed(r.investing)}</td></tr>
            <tr style={{ fontWeight: 650 }}><td>Cash from financing</td><td className="r">{signed(r.financing)}</td></tr>
            <tr style={{ fontWeight: 650 }}><td>Net change in cash</td><td className="r">{signed(r.net)}</td></tr>
            <tr><td>Opening cash + net change</td><td className="r">{signed(r.expectedClosing)}</td></tr>
          </tbody></table>
        </div>
      </Card>
      {tied ? <Callout tone="success" title="It ties">Opening cash plus the net change equals the closing cash you entered.</Callout>
        : <Callout tone="warn" title={`Out by ${fmtMoney(r.difference, cur)}`}>The statement does not reach your closing cash. Look for a line not listed here: other current assets or liabilities, provisions, interest or tax paid separately, or a non-cash item in profit.</Callout>}
    </div>
  );
}

const SAMPLE_JOURNAL = 'Cash, 500000, 0\nShare capital, 0, 500000\n\nPurchases, 120000, 0\nCreditors, 0, 120000\n\nDebtors, 180000, 0\nSales, 0, 180000\n\nRent, 25000, 0\nCash, 0, 25000';

function JournalTool() {
  const [text, setText] = usePersisted<string>('acct.journal', SAMPLE_JOURNAL);
  const j = journal(text);
  return (
    <div className="stack">
      <Card title="Journal entries" subtitle="One line per account: account, debit, credit. Leave a blank line between entries.">
        <Field label="Entries"><textarea className="input" rows={12} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
      </Card>
      {j.entries.some((e) => !e.balanced) && <Callout tone="warn" title="Some entries do not balance">{j.entries.map((e, i) => (e.balanced ? null : <div key={i}>Entry {i + 1}: debits {fmtNum(e.dr, 2)}, credits {fmtNum(e.cr, 2)}</div>))}</Callout>}
      <Card title="Trial balance" subtitle={Math.abs(j.totalDebit - j.totalCredit) < 0.005 ? 'Debits equal credits' : `Out by ${fmtNum(j.totalDebit - j.totalCredit, 2)}`} flush>
        <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
          <table className="data"><thead><tr><th>Account</th><th className="r">Debit</th><th className="r">Credit</th></tr></thead>
            <tbody>
              {j.trial.map((t) => <tr key={t.account}><td>{t.account}</td><td className="r">{t.debit ? fmtNum(t.debit, 2) : ''}</td><td className="r">{t.credit ? fmtNum(t.credit, 2) : ''}</td></tr>)}
              <tr style={{ fontWeight: 650 }}><td>Total</td><td className="r">{fmtNum(j.totalDebit, 2)}</td><td className="r">{fmtNum(j.totalCredit, 2)}</td></tr>
            </tbody></table>
        </div>
      </Card>
      {j.skipped.length > 0 && <Callout tone="warn" title={`${j.skipped.length} line(s) could not be read`}>Use the form: Cash, 500000, 0</Callout>}
    </div>
  );
}

const SAMPLE_PAYABLES = 'Steel Suppliers, 2026-11-10, 85,000\nPackaging Co, 2026-09-20, 40,000\nPower utility, 2026-08-15, 12,000';

function PayablesTool() {
  const cur = useSettings().settings.currency;
  const [text, setText] = usePersisted<string>('acct.payables', SAMPLE_PAYABLES);
  const [asOf, setAsOf] = useState(() => localToday());
  const a = ageReceivables(text, new Date(`${asOf}T00:00:00`));
  return (
    <div className="stack">
      <Card title="Payables ageing" subtitle="One line per unpaid bill: supplier, bill date, amount. Days are counted from the bill date.">
        <div className="grid cols-2">
          <Field label="Unpaid bills"><textarea className="input" rows={7} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
          <Field label="As of"><input className="input" type="date" value={asOf} onChange={(e) => e.target.value && setAsOf(e.target.value)} /></Field>
        </div>
      </Card>
      <div className="grid cols-4">{BUCKETS.map((b, i) => <Kpi key={b} label={b} value={fmtMoney(a.totals[i], cur)} deltaTone={i >= 2 ? 'neg' : 'muted'} />)}</div>
      <Card title="Pay in this order" subtitle="Oldest bill first, so no supplier is left waiting too long" flush>
        <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
          <table className="data"><thead><tr><th>Supplier</th><th className="r">Owed</th><th className="r">Oldest bill (days)</th></tr></thead>
            <tbody>{a.byWho.map((w) => <tr key={w.who}><td>{w.who}</td><td className="r">{fmtNum(w.total, 0)}</td><td className="r">{w.oldest}</td></tr>)}</tbody></table>
        </div>
      </Card>
      <Callout tone="info">Payments to registered micro and small enterprises have legal time limits. Check the terms that apply to each supplier.</Callout>
    </div>
  );
}

const SAMPLE_STOCK = 'buy, 100, 50\nbuy, 200, 55\nsell, 180\nbuy, 100, 60\nsell, 120';

function InventoryTool() {
  const cur = useSettings().settings.currency;
  const [text, setText] = usePersisted<string>('acct.inventory', SAMPLE_STOCK);
  const v = inventoryValuation(text);
  return (
    <div className="stack">
      <Card title="Inventory valuation" subtitle="In order of date, one line per movement: buy, quantity, unit cost  or  sell, quantity">
        <Field label="Movements"><textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
      </Card>
      <div className="grid cols-4">
        <Kpi label="Cost of goods sold: FIFO" value={fmtMoney(v.fifoCogs, cur)} />
        <Kpi label="Closing stock: FIFO" value={fmtMoney(v.fifoClosing, cur)} />
        <Kpi label="Cost of goods sold: weighted average" value={fmtMoney(v.avgCogs, cur)} />
        <Kpi label="Closing stock: weighted average" value={fmtMoney(v.avgClosing, cur)} delta={`${fmtNum(v.closingQty, 0)} units on hand`} />
      </div>
      {v.shortfall > 0 && <Callout tone="warn">Sales exceed stock bought by {fmtNum(v.shortfall, 0)} units. Check the order of the lines or a missing purchase.</Callout>}
      {v.skipped.length > 0 && <Callout tone="warn" title={`${v.skipped.length} line(s) could not be read`}>Use: buy, 100, 50 or sell, 30</Callout>}
    </div>
  );
}

function SampleTool() {
  const [c, setC] = usePersisted<number | null>('acct.sample.c', 95);
  const [t, setT] = usePersisted<number | null>('acct.sample.t', 5);
  const s = sampleSize(n(c), n(t));
  return (
    <div className="stack">
      <Card title="Audit sample size (tests of controls)" subtitle="Attribute sampling when no deviations are expected">
        <div className="grid cols-2">
          <NumberField label="Confidence you want (%)" value={c} onChange={setC} min={50} max={99.9} />
          <NumberField label="Tolerable deviation rate (%)" value={t} onChange={setT} min={0.1} max={50} />
        </div>
      </Card>
      <Kpi label="Items to test" value={s === null ? '—' : fmtNum(s, 0)} delta={s === null ? 'Confidence and tolerable rate must be between 0 and 100' : 'If any deviation is found, the control cannot be relied on at this level'} />
      <Callout tone="info">Formula: the smallest n where (1 − tolerable rate)ⁿ ≤ 1 − confidence. 95% confidence with a 5% tolerable rate gives 59, matching standard sampling tables. Your firm's methodology governs.</Callout>
    </div>
  );
}

function MaterialityTool() {
  const cur = useSettings().settings.currency;
  const [b, setB] = usePersisted<number | null>('acct.mat.b', 50_000_000);
  const [o, setO] = usePersisted<number | null>('acct.mat.o', 1);
  const [p, setP] = usePersisted<number | null>('acct.mat.p', 75);
  const [tr, setTr] = usePersisted<number | null>('acct.mat.t', 5);
  const m = materiality(n(b), n(o), n(p), n(tr));
  return (
    <div className="stack">
      <Card title="Materiality" subtitle="Choose the benchmark (revenue, profit before tax, total assets or equity) and the percentages your methodology uses">
        <div className="grid cols-4">
          <NumberField label="Benchmark amount" value={b} onChange={setB} min={0} />
          <NumberField label="Overall materiality (% of benchmark)" value={o} onChange={setO} min={0} max={20} />
          <NumberField label="Performance materiality (% of overall)" value={p} onChange={setP} min={0} max={100} />
          <NumberField label="Clearly trivial (% of overall)" value={tr} onChange={setTr} min={0} max={100} />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Overall materiality" value={fmtMoney(m.overall, cur)} />
        <Kpi label="Performance materiality" value={fmtMoney(m.performance, cur)} />
        <Kpi label="Clearly trivial threshold" value={fmtMoney(m.clearlyTrivial, cur)} />
      </div>
      <Callout tone="info">Percentages are a matter of professional judgement and firm policy. Document why the benchmark and percentages suit this entity.</Callout>
    </div>
  );
}

function VarianceTool() {
  const [sq, setSq] = usePersisted<number | null>('acct.var.sq', 1000);
  const [sp, setSp] = usePersisted<number | null>('acct.var.sp', 50);
  const [aq, setAq] = usePersisted<number | null>('acct.var.aq', 1080);
  const [ap, setAp] = usePersisted<number | null>('acct.var.ap', 48);
  const v = costVariances(n(sq), n(sp), n(aq), n(ap));
  const fav = (x: number) => (x >= 0 ? 'Favourable' : 'Adverse');
  return (
    <div className="stack">
      <Card title="Standard costing variances" subtitle="For materials (or labour: hours and rate per hour) on the actual output">
        <div className="grid cols-4">
          <NumberField label="Standard quantity for actual output" value={sq} onChange={setSq} min={0} />
          <NumberField label="Standard price per unit" value={sp} onChange={setSp} min={0} />
          <NumberField label="Actual quantity used" value={aq} onChange={setAq} min={0} />
          <NumberField label="Actual price per unit" value={ap} onChange={setAp} min={0} />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Price (or rate) variance" value={fmtNum(Math.abs(v.price), 2)} delta={fav(v.price)} deltaTone={v.price >= 0 ? 'pos' : 'neg'} />
        <Kpi label="Usage (or efficiency) variance" value={fmtNum(Math.abs(v.usage), 2)} delta={fav(v.usage)} deltaTone={v.usage >= 0 ? 'pos' : 'neg'} />
        <Kpi label="Total cost variance" value={fmtNum(Math.abs(v.total), 2)} delta={fav(v.total)} deltaTone={v.total >= 0 ? 'pos' : 'neg'} />
      </div>
      <Callout tone="info">Price variance = (standard price − actual price) × actual quantity. Usage variance = (standard quantity − actual quantity) × standard price. The two add up to the total.</Callout>
    </div>
  );
}
