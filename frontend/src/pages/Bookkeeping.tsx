import { Plus, Trash2 } from 'lucide-react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { CHARTS, CLOSE_STEPS, MAX_ROWS, accrualEntries, chartCsv, depreciation, entryTotals, lease, payrollEntry, pettyCash, prepaymentSchedule, trialBalance, type DepMethod, type JEntry, type JLine } from '../lib/accounting';
import { downloadFile, fmtMoney, toCSV } from '../lib/format';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'journal' | 'dep' | 'prepaid' | 'petty' | 'lease' | 'payroll' | 'chart' | 'close';
const TABS: { value: Tab; label: string }[] = [
  { value: 'journal', label: 'Journal and trial balance' }, { value: 'dep', label: 'Depreciation' }, { value: 'prepaid', label: 'Prepaid and accrued' },
  { value: 'petty', label: 'Petty cash' }, { value: 'lease', label: 'Leases' }, { value: 'payroll', label: 'Payroll entry' },
  { value: 'chart', label: 'Chart of accounts' }, { value: 'close', label: 'Year-end checklist' },
];
const n = (v: number | null) => v ?? 0;
const blank = (): JLine[] => [{ account: '', debit: 0, credit: 0 }, { account: '', debit: 0, credit: 0 }];

/** Bookkeeping helpers for small businesses and students of accounting. Everything stays on this device. */
export function Bookkeeping() {
  const [tab, setTab] = usePersisted<Tab>('acct.tab', 'journal');
  return (
    <div className="page">
      <PageHeader title="Bookkeeping tools" badge={<Badge tone="accent">Books</Badge>}
        subtitle="Keep a simple journal with a trial balance, schedule depreciation, spread prepaid costs, book accruals, run a petty-cash book, account for a lease, post a payroll entry and work through a year-end checklist." />
      <Tabs label="Bookkeeping tool" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'journal' && <Journal />}{tab === 'dep' && <Dep />}{tab === 'prepaid' && <Prepaid />}{tab === 'petty' && <Petty />}
        {tab === 'lease' && <Lease />}{tab === 'payroll' && <Payroll />}{tab === 'chart' && <Chart />}{tab === 'close' && <Close />}
      </div>
    </div>
  );
}

function EntryTable({ e }: { e: JEntry }) {
  const cur = useSettings().settings.currency;
  return (
    <div className="table-wrap"><table className="table"><thead><tr><th>Account</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
      <tbody>{e.lines.map((l, i) => <tr key={i}><td style={{ paddingLeft: l.credit > 0 ? 24 : undefined }}>{l.account}</td><td className="num">{l.debit ? fmtMoney(l.debit, cur, 2) : ''}</td><td className="num">{l.credit ? fmtMoney(l.credit, cur, 2) : ''}</td></tr>)}</tbody></table></div>
  );
}

function Journal() {
  const cur = useSettings().settings.currency;
  const [entries, setEntries] = usePersisted<JEntry[]>('acct.entries', []);
  const [date, setDate] = usePersisted('acct.draft.date', '');
  const [memo, setMemo] = usePersisted('acct.draft.memo', '');
  const [lines, setLines] = usePersisted<JLine[]>('acct.draft.lines', blank());
  const t = entryTotals(lines);
  const tb = trialBalance(entries);
  const set = (i: number, p: Partial<JLine>) => setLines(lines.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const post = () => { setEntries([...entries, { date, memo, lines: lines.filter((l) => l.account.trim() && (l.debit || l.credit)) }]); setLines(blank()); setMemo(''); };
  const csv = toCSV([['Date', 'Memo', 'Account', 'Debit', 'Credit'], ...entries.flatMap((e) => e.lines.map((l) => [e.date, e.memo, l.account, l.debit, l.credit]))]);
  return (
    <div className="stack">
      <Card title="New journal entry" subtitle="Every entry must balance: total debits equal total credits">
        <div className="grid cols-2">
          <Field label="Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <Field label="What happened"><input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="e.g. Paid the rent" /></Field>
        </div>
        <div className="table-wrap mt"><table className="table"><thead><tr><th>Account</th><th className="num">Debit</th><th className="num">Credit</th><th /></tr></thead>
          <tbody>{lines.map((l, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Line ${i + 1} account`} value={l.account} onChange={(e) => set(i, { account: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`Line ${i + 1} debit`} value={l.debit} min={0} onChange={(v) => set(i, { debit: n(v) })} /></td>
              <td><NumberField compact ariaLabel={`Line ${i + 1} credit`} value={l.credit} min={0} onChange={(v) => set(i, { credit: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove line ${i + 1}`} onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <div className="row mt" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn sm" onClick={() => setLines([...lines, { account: '', debit: 0, credit: 0 }])}><Plus size={14} aria-hidden="true" /> Add a line</button>
          <button className="btn primary" disabled={!t.balanced} onClick={post}>Post entry</button>
          <span className="faint">Debits {fmtMoney(t.debit, cur, 2)} · Credits {fmtMoney(t.credit, cur, 2)} {t.balanced ? '· Balanced' : t.debit || t.credit ? `· Out by ${fmtMoney(Math.abs(t.debit - t.credit), cur, 2)}` : ''}</span>
        </div>
      </Card>
      <Card title="Trial balance" actions={entries.length ? <button className="btn sm" onClick={() => downloadFile('journal.csv', csv)}>CSV</button> : undefined} flush>
        {tb.rows.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Post an entry to see the trial balance.</p> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>Account</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
            <tbody>{tb.rows.map((r) => <tr key={r.account}><td>{r.account}</td><td className="num">{r.debit ? fmtMoney(r.debit, cur, 2) : ''}</td><td className="num">{r.credit ? fmtMoney(r.credit, cur, 2) : ''}</td></tr>)}
              <tr><td><b>Total</b></td><td className="num"><b>{fmtMoney(tb.debit, cur, 2)}</b></td><td className="num"><b>{fmtMoney(tb.credit, cur, 2)}</b></td></tr></tbody></table></div>)}
      </Card>
      {entries.length > 0 && <Card title={`Posted entries (${entries.length})`} actions={<button className="btn sm" onClick={() => { if (window.confirm('Delete all posted entries from this device?')) setEntries([]); }}>Clear all</button>}>
        {entries.map((e, i) => <div key={i} style={{ marginBottom: 12 }}><b>{e.date || 'No date'}</b> · {e.memo || 'No note'}<EntryTable e={e} /></div>)}
      </Card>}
    </div>
  );
}

function Dep() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('acct.dep', { cost: 100000, salvage: 10000, years: 5 });
  const [method, setMethod] = usePersisted<DepMethod>('acct.dep.method', 'straight');
  const rows = depreciation(v.cost, v.salvage, v.years, method);
  return (
    <div className="stack">
      <Card title="Depreciation schedule"><div className="grid cols-3">
        <NumberField label="Cost of the asset" value={v.cost} min={0} onChange={(x) => setV({ ...v, cost: n(x) })} />
        <NumberField label="Value left at the end (salvage)" value={v.salvage} min={0} onChange={(x) => setV({ ...v, salvage: n(x) })} />
        <NumberField label="Useful life (years)" value={v.years} min={1} max={50} onChange={(x) => setV({ ...v, years: n(x) })} />
      </div>
        <div className="mt"><Tabs label="Method" value={method} onChange={setMethod} options={[{ value: 'straight', label: 'Straight line' }, { value: 'declining', label: 'Double declining' }]} /></div>
      </Card>
      <Card title="Schedule" flush><div className="table-wrap"><table className="table"><thead><tr><th>Year</th><th className="num">Expense</th><th className="num">Accumulated</th><th className="num">Book value</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.year}><td>{r.year}</td><td className="num">{fmtMoney(r.expense, cur, 2)}</td><td className="num">{fmtMoney(r.accumulated, cur, 2)}</td><td className="num">{fmtMoney(r.bookValue, cur, 2)}</td></tr>)}</tbody></table></div></Card>
    </div>
  );
}

function Prepaid() {
  const cur = useSettings().settings.currency;
  const [total, setTotal] = usePersisted<number | null>('acct.pp.total', 12000);
  const [months, setMonths] = usePersisted<number | null>('acct.pp.months', 12);
  const [acc, setAcc] = usePersisted('acct.acc', { expense: 'Rent', liability: 'Accrued expenses', amount: 500 });
  const rows = prepaymentSchedule(n(total), n(months));
  const a = accrualEntries(acc.expense, acc.liability, acc.amount);
  return (
    <div className="stack">
      <Card title="Prepaid cost" subtitle="Paid now, used over several months, such as insurance or a yearly subscription"><div className="grid cols-2">
        <NumberField label="Amount paid" value={total} min={0} onChange={setTotal} /><NumberField label="Months it covers" value={months} min={1} max={120} onChange={setMonths} />
      </div></Card>
      <Callout tone="info">Each month: debit expense {fmtMoney(rows[0]?.expense ?? 0, cur, 2)}, credit prepaid asset the same amount.</Callout>
      <Card title="Release schedule" flush><div className="table-wrap"><table className="table"><thead><tr><th>Month</th><th className="num">Expense</th><th className="num">Prepaid left</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.month}><td>{r.month}</td><td className="num">{fmtMoney(r.expense, cur, 2)}</td><td className="num">{fmtMoney(r.remaining, cur, 2)}</td></tr>)}</tbody></table></div></Card>
      <Card title="Accrued cost" subtitle="Used this period but not yet billed or paid"><div className="grid cols-3">
        <Field label="Expense account"><input className="input" value={acc.expense} onChange={(e) => setAcc({ ...acc, expense: e.target.value })} /></Field>
        <Field label="Liability account"><input className="input" value={acc.liability} onChange={(e) => setAcc({ ...acc, liability: e.target.value })} /></Field>
        <NumberField label="Amount" value={acc.amount} min={0} onChange={(x) => setAcc({ ...acc, amount: n(x) })} />
      </div>
        <h4>At period end</h4><EntryTable e={a.accrue} /><h4>First day of next period (reversal)</h4><EntryTable e={a.reverse} /></Card>
    </div>
  );
}

function Petty() {
  const cur = useSettings().settings.currency;
  const [float, setFloat] = usePersisted<number | null>('acct.pc.float', 5000);
  const [vs, setVs] = usePersisted<{ what: string; amount: number }[]>('acct.pc.vouchers', [{ what: 'Tea and snacks', amount: 600 }]);
  const [counted, setCounted] = usePersisted<number | null>('acct.pc.counted', 4400);
  const r = pettyCash(n(float), vs.map((x) => x.amount), n(counted));
  const set = (i: number, p: Partial<{ what: string; amount: number }>) => setVs(vs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <div className="stack">
      <Card title="Petty cash book (imprest)" subtitle="A fixed float is topped up to the same amount whenever you reimburse the vouchers">
        <NumberField label="Float" value={float} min={0} onChange={setFloat} />
        <div className="table-wrap mt"><table className="table"><thead><tr><th>Voucher</th><th className="num">Amount</th><th /></tr></thead>
          <tbody>{vs.map((x, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Voucher ${i + 1}`} value={x.what} onChange={(e) => set(i, { what: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`Voucher ${i + 1} amount`} value={x.amount} min={0} onChange={(v) => set(i, { amount: n(v) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove voucher ${i + 1}`} onClick={() => setVs(vs.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setVs([...vs, { what: '', amount: 0 }])}><Plus size={14} aria-hidden="true" /> Add a voucher</button>
        <div className="mt"><NumberField label="Cash you counted in the box" value={counted} min={0} onChange={setCounted} /></div>
      </Card>
      <div className="grid cols-4"><Kpi label="Vouchers spent" value={fmtMoney(r.spent, cur, 2)} /><Kpi label="Cash should be" value={fmtMoney(r.expected, cur, 2)} /><Kpi label="Difference" value={fmtMoney(r.difference, cur, 2)} hint={r.difference === 0 ? 'Agrees' : r.difference < 0 ? 'Short' : 'Over'} /><Kpi label="Top up needed" value={fmtMoney(r.topUp, cur, 2)} /></div>
    </div>
  );
}

function Lease() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('acct.lease', { payment: 50000, annualRatePct: 9, years: 5, paymentsPerYear: 12, advance: false, initialCosts: 0 });
  const r = lease(v);
  const f = (k: 'payment' | 'annualRatePct' | 'years' | 'paymentsPerYear' | 'initialCosts', label: string) => <NumberField label={label} value={v[k]} min={k === 'paymentsPerYear' ? 1 : 0} max={k === 'paymentsPerYear' ? 366 : undefined} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Lease accounting" subtitle="A lease becomes a liability and a right-of-use asset, valued at the present value of the payments">
        <div className="grid cols-3">{f('payment', 'Payment each period')}{f('annualRatePct', 'Discount rate (% a year)')}{f('years', 'Lease term (years)')}{f('paymentsPerYear', 'Payments a year')}{f('initialCosts', 'Initial direct costs')}
          <Field label="When paid"><select className="input" value={v.advance ? 'a' : 'e'} onChange={(e) => setV({ ...v, advance: e.target.value === 'a' })}><option value="e">End of each period</option><option value="a">Start of each period</option></select></Field></div>
      </Card>
      {v.years * v.paymentsPerYear > MAX_ROWS && <Callout tone="warn">That is more than {MAX_ROWS} payments, so only the first {MAX_ROWS} are counted. Check the lease term and the payments a year.</Callout>}
      <div className="grid cols-3"><Kpi label="Lease liability" value={fmtMoney(r.liability, cur)} /><Kpi label="Right-of-use asset" value={fmtMoney(r.rightOfUse, cur)} /><Kpi label="Interest over the term" value={fmtMoney(r.totalInterest, cur)} /></div>
      <Card title="Liability schedule" flush><div className="table-wrap" style={{ maxHeight: 360, overflow: 'auto' }}><table className="table"><thead><tr><th>Period</th><th className="num">Payment</th><th className="num">Interest</th><th className="num">Principal</th><th className="num">Liability</th></tr></thead>
        <tbody>{r.rows.map((x) => <tr key={x.period}><td>{x.period}</td><td className="num">{fmtMoney(x.payment, cur, 2)}</td><td className="num">{fmtMoney(x.interest, cur, 2)}</td><td className="num">{fmtMoney(x.principal, cur, 2)}</td><td className="num">{fmtMoney(x.liability, cur, 2)}</td></tr>)}</tbody></table></div></Card>
    </div>
  );
}

function Payroll() {
  const [v, setV] = usePersisted('acct.pay', { gross: 100000, employeeTax: 10000, employeeDeductions: 5000, employerCost: 8000 });
  const e = payrollEntry(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Payroll journal entry" subtitle="One entry for a pay run"><div className="grid cols-2">{f('gross', 'Gross pay')}{f('employeeTax', 'Tax withheld')}{f('employeeDeductions', 'Other deductions (retirement fund, insurance)')}{f('employerCost', 'Employer contributions')}</div></Card>
      <Card title="Entry to post"><EntryTable e={e} /></Card>
      {v.employeeTax + v.employeeDeductions > v.gross && <Callout tone="warn">Deductions are more than gross pay.</Callout>}
    </div>
  );
}

function Chart() {
  const [kind, setKind] = usePersisted('acct.chart', 'Shop or retailer');
  const rows = CHARTS[kind].slice().sort((a, b) => a[0].localeCompare(b[0]));
  return (
    <div className="stack">
      <Card title="Chart of accounts starter" subtitle="A short list of accounts to begin with. Rename and extend it to suit you." actions={<button className="btn sm" onClick={() => downloadFile('chart-of-accounts.csv', chartCsv(kind))}>CSV</button>}>
        <Tabs label="Business type" value={kind} onChange={setKind} options={Object.keys(CHARTS).map((k) => ({ value: k, label: k }))} />
      </Card>
      <Card title={kind} flush><div className="table-wrap"><table className="table"><thead><tr><th>Code</th><th>Account</th></tr></thead><tbody>{rows.map(([c, name]) => <tr key={c}><td>{c}</td><td>{name}</td></tr>)}</tbody></table></div></Card>
    </div>
  );
}

function Close() {
  const [done, setDone] = usePersisted<Record<string, boolean>>('acct.close', {});
  const count = CLOSE_STEPS.filter((s) => done[s]).length;
  return (
    <Card title="Year-end checklist" subtitle={`${count} of ${CLOSE_STEPS.length} done`} actions={<button className="btn sm" onClick={() => setDone({})}>Reset</button>}>
      {CLOSE_STEPS.map((s) => <label key={s} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 0' }}><input type="checkbox" checked={!!done[s]} onChange={(e) => setDone({ ...done, [s]: e.target.checked })} /> {s}</label>)}
    </Card>
  );
}
