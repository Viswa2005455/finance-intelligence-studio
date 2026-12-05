import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney, fmtNum } from '../lib/format';
import { bankReconciliation, berkus, capTable, dscrGrid, fxExposure, maxLoanForDscr, projectReport, scorecard, unitEconomics, vcMethod, workingCapitalLimit } from '../lib/proTools';
import { TAB_HELP } from '../lib/sectionHelp';
import { useSettings } from '../lib/settings';
import { loadRaw, save } from '../lib/storage';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'dpr' | 'wc' | 'valuation' | 'cap' | 'unit' | 'fx' | 'brs';
const TABS: { value: Tab; label: string }[] = [
  { value: 'dpr', label: 'Project report & DSCR' }, { value: 'wc', label: 'Working-capital limit' }, { value: 'valuation', label: 'Startup valuation' },
  { value: 'cap', label: 'Cap table' }, { value: 'unit', label: 'Unit economics' }, { value: 'fx', label: 'Currency exposure' }, { value: 'brs', label: 'Bank reconciliation' },
];
const n = (v: number | null) => v ?? 0;
const pct = (v: number | null | undefined, d = 1) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : `${fmtNum(v, d)}%`);

/** Tools accountants, lenders' advisers and founders reach for: loan project reports, working-capital limits, startup valuation and more. */
export function Advisory() {
  const [tab, setTab] = useState<Tab>(() => loadRaw<Tab>('fis.adv.tab', 'dpr'));
  return (
    <div className="page">
      <PageHeader title="Advisory Toolkit" badge={<Badge tone="accent">For professionals</Badge>}
        subtitle="Loan project reports, working-capital limits, startup valuation, cap tables, unit economics, currency exposure and bank reconciliation. Every rate is yours to set." />
      <Tabs label="Tool" help={TAB_HELP.advisory} value={tab} onChange={(t) => { setTab(t); save('fis.adv.tab', t); }} options={TABS} />
      <div className="mt">
        {tab === 'dpr' && <DprTool />}
        {tab === 'wc' && <WcTool />}
        {tab === 'valuation' && <ValuationTool />}
        {tab === 'cap' && <CapTool />}
        {tab === 'unit' && <UnitTool />}
        {tab === 'fx' && <FxTool />}
        {tab === 'brs' && <BrsTool />}
      </div>
    </div>
  );
}

function DprTool() {
  const cur = useSettings().settings.currency;
  const [rev, setRev] = usePersisted<number | null>('adv.dpr.rev', 10_000_000);
  const [g, setG] = usePersisted<number | null>('adv.dpr.g', 12);
  const [m, setM] = usePersisted<number | null>('adv.dpr.m', 18);
  const [dep, setDep] = usePersisted<number | null>('adv.dpr.dep', 400_000);
  const [tax, setTax] = usePersisted<number | null>('adv.dpr.tax', 25);
  const [loan, setLoan] = usePersisted<number | null>('adv.dpr.loan', 5_000_000);
  const [rate, setRate] = usePersisted<number | null>('adv.dpr.rate', 10.5);
  const [yrs, setYrs] = usePersisted<number | null>('adv.dpr.yrs', 5);
  const r = projectReport({ revenue1: n(rev), growthPct: n(g), ebitdaMarginPct: n(m), depreciation: n(dep), taxPct: n(tax), loan: n(loan), ratePct: n(rate), years: Math.max(1, Math.min(30, n(yrs))) });
  const ok = r.minimumDscr !== null && r.minimumDscr >= 1.25;
  return (
    <div className="stack">
      <Card title="Project report for a term loan" subtitle="Projected profit, loan repayment and debt service coverage (DSCR), year by year">
        <div className="grid cols-4">
          <NumberField label="Year 1 revenue" value={rev} onChange={setRev} min={0} />
          <NumberField label="Revenue growth a year (%)" value={g} onChange={setG} min={-50} max={200} />
          <NumberField label="Operating margin, EBITDA (%)" value={m} onChange={setM} min={-100} max={100} />
          <NumberField label="Depreciation each year" value={dep} onChange={setDep} min={0} />
          <NumberField label="Tax rate (%)" value={tax} onChange={setTax} min={0} max={60} />
          <NumberField label="Term loan" value={loan} onChange={setLoan} min={0} />
          <NumberField label="Interest a year (%)" value={rate} onChange={setRate} min={0} max={50} />
          <NumberField label="Repayment years" value={yrs} onChange={setYrs} min={1} max={30} />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Average DSCR" value={r.averageDscr === null ? '—' : `${fmtNum(r.averageDscr, 2)}x`} />
        <Kpi label="Lowest DSCR" value={r.minimumDscr === null ? '—' : `${fmtNum(r.minimumDscr, 2)}x`} deltaTone={ok ? 'pos' : 'neg'} delta={ok ? 'Comfortable for most lenders' : 'Below 1.25x: many lenders will push back'} />
        <Kpi label="Total interest" value={fmtMoney(r.rows.reduce((a, x) => a + x.interest, 0), cur)} />
      </div>
      <Card title="Year by year" flush>
        <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
          <table className="data"><thead><tr><th>Year</th><th className="r">Revenue</th><th className="r">EBITDA</th><th className="r">Interest</th><th className="r">Principal</th><th className="r">Profit after tax</th><th className="r">DSCR</th><th className="r">Loan left</th></tr></thead>
            <tbody>{r.rows.map((x) => <tr key={x.year}><td>{x.year}</td><td className="r">{fmtNum(x.revenue, 0)}</td><td className="r">{fmtNum(x.ebitda, 0)}</td><td className="r">{fmtNum(x.interest, 0)}</td><td className="r">{fmtNum(x.principal, 0)}</td><td className="r">{fmtNum(x.pat, 0)}</td><td className="r">{x.dscr === null ? '—' : fmtNum(x.dscr, 2)}</td><td className="r">{fmtNum(x.closingLoan, 0)}</td></tr>)}</tbody></table>
        </div>
      </Card>
      {(() => {
        const input = { revenue1: n(rev), growthPct: n(g), ebitdaMarginPct: n(m), depreciation: n(dep), taxPct: n(tax), loan: n(loan), ratePct: n(rate), years: Math.max(1, Math.min(30, n(yrs))) };
        const rates = [-2, -1, 0, 1, 2].map((d) => Math.max(0, n(rate) + d));
        const growths = [-5, 0, 5].map((d) => n(g) + d);
        const grid = dscrGrid(input, rates, growths);
        const maxLoan = maxLoanForDscr(input, 1.25);
        return (
          <>
            <Card title="Lowest DSCR if things change" subtitle="Rows: revenue growth a year. Columns: interest rate. Red cells fall below 1.25x. The weakest year is often year 1, before growth helps, so rows can show the same figure." flush>
              <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
                <table className="data"><thead><tr><th>Growth ↓ · Rate →</th>{rates.map((r) => <th key={r} className="r">{fmtNum(r, 1)}%</th>)}</tr></thead>
                  <tbody>{grid.map((row, i) => <tr key={growths[i]}><td>{fmtNum(growths[i], 1)}%</td>{row.map((v, j) => <td key={j} className={`r ${v !== null && v < 1.25 ? 'neg' : 'pos'}`}>{v === null ? '—' : `${fmtNum(v, 2)}x`}</td>)}</tr>)}</tbody></table>
              </div>
            </Card>
            <Kpi label="Largest loan this project can carry at 1.25x" value={maxLoan === null ? 'None' : fmtMoney(maxLoan, cur)} delta={maxLoan === null ? 'Even a very small loan misses 1.25x: profits are too thin' : 'Keeps every year at or above 1.25x on these assumptions'} deltaTone={maxLoan === null ? 'neg' : 'muted'} />
          </>
        );
      })()}
      <Callout tone="info">DSCR = (profit after tax + depreciation + interest) ÷ (interest + principal). Principal is repaid in equal yearly amounts. The 1.25x mark is a common rule of thumb, not a rule: check what your lender expects.</Callout>
    </div>
  );
}

function WcTool() {
  const cur = useSettings().settings.currency;
  const [t, setT] = usePersisted<number | null>('adv.wc.t', 40_000_000);
  const [ca, setCa] = usePersisted<number | null>('adv.wc.ca', 12_000_000);
  const [cl, setCl] = usePersisted<number | null>('adv.wc.cl', 4_000_000);
  const w = workingCapitalLimit(n(t), n(ca), n(cl));
  return (
    <div className="stack">
      <Card title="Working-capital limit" subtitle="Two methods banks in India have long used to size a cash credit limit">
        <div className="grid cols-3">
          <NumberField label="Projected yearly turnover" value={t} onChange={setT} min={0} />
          <NumberField label="Projected current assets" value={ca} onChange={setCa} min={0} />
          <NumberField label="Current liabilities, excluding bank borrowings" value={cl} onChange={setCl} min={0} />
        </div>
      </Card>
      <div className="grid cols-4">
        <Kpi label="Turnover method: requirement (25%)" value={fmtMoney(w.turnover.requirement, cur)} />
        <Kpi label="Your margin (5%)" value={fmtMoney(w.turnover.borrowerMargin, cur)} />
        <Kpi label="Bank finance (20%)" value={fmtMoney(w.turnover.bankFinance, cur)} />
        <Kpi label="Second method of lending" value={fmtMoney(w.secondMethod, cur)} delta="75% of current assets less other current liabilities" />
      </div>
      <Callout tone="info">The turnover method is generally used for smaller limits and the second method of lending for larger ones. Each bank applies its own policy, so treat these as a starting estimate.</Callout>
    </div>
  );
}

function ValuationTool() {
  const cur = useSettings().settings.currency;
  const [exit, setExit] = usePersisted<number | null>('adv.val.exit', 1_000_000_000);
  const [ret, setRet] = usePersisted<number | null>('adv.val.ret', 60);
  const [yrs, setYrs] = usePersisted<number | null>('adv.val.yrs', 5);
  const [inv, setInv] = usePersisted<number | null>('adv.val.inv', 15_000_000);
  const [avg, setAvg] = usePersisted<number | null>('adv.val.avg', 60_000_000);
  const [team, setTeam] = usePersisted<number | null>('adv.val.team', 1.25);
  const [market, setMarket] = usePersisted<number | null>('adv.val.market', 1.1);
  const [product, setProduct] = usePersisted<number | null>('adv.val.product', 1);
  const [comp, setComp] = usePersisted<number | null>('adv.val.comp', 0.9);
  const [other, setOther] = usePersisted<number | null>('adv.val.other', 1);
  const [cap, setCap] = usePersisted<number | null>('adv.val.cap', 5_000_000);
  const [b, setB] = usePersisted<number[]>('adv.val.berkus', [4_000_000, 3_000_000, 2_500_000, 1_000_000, 500_000]);
  const v = vcMethod(n(exit), n(ret), Math.max(1, n(yrs)), n(inv));
  const s = scorecard(n(avg), [{ weightPct: 30, comparedTo: n(team) }, { weightPct: 25, comparedTo: n(market) }, { weightPct: 15, comparedTo: n(product) }, { weightPct: 10, comparedTo: n(comp) }, { weightPct: 20, comparedTo: n(other) }]);
  const bk = berkus(b, n(cap));
  const BERKUS = ['Sound idea', 'Prototype', 'Quality of team', 'Strategic relationships', 'Product rollout or sales'];
  return (
    <div className="stack">
      <Card title="VC method" subtitle="Work back from the value at exit and the return an investor needs">
        <div className="grid cols-4">
          <NumberField label="Expected value at exit" value={exit} onChange={setExit} min={0} />
          <NumberField label="Investor's target return a year (%)" value={ret} onChange={setRet} min={0} max={500} />
          <NumberField label="Years to exit" value={yrs} onChange={setYrs} min={1} max={15} />
          <NumberField label="Amount being raised" value={inv} onChange={setInv} min={0} />
        </div>
        <div className="grid cols-3 mt">
          <Kpi label="Post-money value" value={fmtMoney(v.postMoney, cur)} />
          <Kpi label="Pre-money value" value={fmtMoney(v.preMoney, cur)} deltaTone={v.preMoney < 0 ? 'neg' : 'muted'} delta={v.preMoney < 0 ? 'The raise is bigger than the value' : undefined} />
          <Kpi label="Investor's share" value={pct(v.investorShare === null ? null : v.investorShare * 100)} />
        </div>
      </Card>
      <Card title="Scorecard method" subtitle="Average pre-money of similar funded startups, adjusted for how this one compares (1.00 = average)">
        <div className="grid cols-3">
          <NumberField label="Average pre-money of comparables" value={avg} onChange={setAvg} min={0} />
          <NumberField label="Team (weight 30%)" value={team} onChange={setTeam} min={0} max={3} />
          <NumberField label="Market size (25%)" value={market} onChange={setMarket} min={0} max={3} />
          <NumberField label="Product (15%)" value={product} onChange={setProduct} min={0} max={3} />
          <NumberField label="Competition (10%)" value={comp} onChange={setComp} min={0} max={3} />
          <NumberField label="Everything else (20%)" value={other} onChange={setOther} min={0} max={3} />
        </div>
        <div className="grid cols-2 mt"><Kpi label="Scorecard value" value={fmtMoney(s.value, cur)} /><Kpi label="Multiplier" value={`${fmtNum(s.multiplier, 3)}x`} /></div>
      </Card>
      <Card title="Berkus method" subtitle="For pre-revenue startups: each element earns value up to a cap you choose">
        <div className="grid cols-3">
          <NumberField label="Cap for each element" value={cap} onChange={setCap} min={0} />
          {BERKUS.map((label, i) => <NumberField key={label} label={label} value={b[i] ?? 0} onChange={(x) => setB(b.map((y, j) => (j === i ? n(x) : y)))} min={0} />)}
        </div>
        <div className="mt"><Kpi label="Berkus value" value={fmtMoney(bk.total, cur)} /></div>
      </Card>
      <Callout tone="info">These are the textbook early-stage methods. Weights, caps and the target return vary by investor and market; use them to anchor a conversation, not to settle one.</Callout>
    </div>
  );
}

function CapTool() {
  const [f, setF] = usePersisted<number | null>('adv.cap.f', 1_000_000);
  const [pool1, setPool1] = usePersisted<number | null>('adv.cap.p1', 100_000);
  const [pre1, setPre1] = usePersisted<number | null>('adv.cap.pre1', 40_000_000);
  const [inv1, setInv1] = usePersisted<number | null>('adv.cap.inv1', 10_000_000);
  const [pre2, setPre2] = usePersisted<number | null>('adv.cap.pre2', 150_000_000);
  const [inv2, setInv2] = usePersisted<number | null>('adv.cap.inv2', 50_000_000);
  const [pool2, setPool2] = usePersisted<number | null>('adv.cap.p2', 50_000);
  const rounds = [{ name: 'Seed', preMoney: n(pre1), investment: n(inv1), newPoolShares: n(pool1) }];
  if (n(inv2) > 0) rounds.push({ name: 'Series A', preMoney: n(pre2), investment: n(inv2), newPoolShares: n(pool2) });
  const steps = capTable([{ name: 'Founders', shares: n(f) }], rounds);
  const last = steps[steps.length - 1];
  return (
    <div className="stack">
      <Card title="Cap table and dilution" subtitle="Price per share = pre-money value ÷ fully diluted shares before the round, including any new option pool">
        <div className="grid cols-4">
          <NumberField label="Founder shares" value={f} onChange={setF} min={1} />
          <NumberField label="Seed: new option pool shares" value={pool1} onChange={setPool1} min={0} />
          <NumberField label="Seed: pre-money value" value={pre1} onChange={setPre1} min={0} />
          <NumberField label="Seed: amount raised" value={inv1} onChange={setInv1} min={0} />
          <NumberField label="Series A: new option pool shares" value={pool2} onChange={setPool2} min={0} />
          <NumberField label="Series A: pre-money value" value={pre2} onChange={setPre2} min={0} />
          <NumberField label="Series A: amount raised (0 to skip)" value={inv2} onChange={setInv2} min={0} />
        </div>
      </Card>
      {steps.map((st) => (
        <Card key={st.round} title={`After ${st.round}`} subtitle={`Price per share ${fmtNum(st.price, 2)} · post-money ${fmtNum(st.postMoney, 0)}`} flush>
          <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
            <table className="data"><thead><tr><th>Holder</th><th className="r">Shares</th><th className="r">Ownership</th></tr></thead>
              <tbody>{st.table.map((h) => <tr key={h.name}><td>{h.name}</td><td className="r">{fmtNum(h.shares, 0)}</td><td className="r">{pct(h.pct, 2)}</td></tr>)}</tbody></table>
          </div>
        </Card>
      ))}
      {last && <Callout tone="info">Founders end at {pct(last.table.find((h) => h.name === 'Founders')?.pct, 1)}. Real term sheets add details this leaves out, such as liquidation preferences, convertible notes and anti-dilution clauses.</Callout>}
    </div>
  );
}

function UnitTool() {
  const cur = useSettings().settings.currency;
  const [arpu, setArpu] = usePersisted<number | null>('adv.unit.arpu', 1500);
  const [gm, setGm] = usePersisted<number | null>('adv.unit.gm', 70);
  const [churn, setChurn] = usePersisted<number | null>('adv.unit.churn', 4);
  const [cac, setCac] = usePersisted<number | null>('adv.unit.cac', 9000);
  const u = unitEconomics(n(arpu), n(gm), n(churn), n(cac));
  const good = u.ltvToCac !== null && u.ltvToCac >= 3;
  return (
    <div className="stack">
      <Card title="Unit economics" subtitle="Is each customer worth more than it costs to win them?">
        <div className="grid cols-4">
          <NumberField label="Revenue per customer a month" value={arpu} onChange={setArpu} min={0} />
          <NumberField label="Gross margin (%)" value={gm} onChange={setGm} min={0} max={100} />
          <NumberField label="Customers lost a month (%)" value={churn} onChange={setChurn} min={0} max={100} />
          <NumberField label="Cost to win a customer" value={cac} onChange={setCac} min={0} />
        </div>
      </Card>
      <div className="grid cols-4">
        <Kpi label="Lifetime value" value={u.ltv === null ? '—' : fmtMoney(u.ltv, cur)} />
        <Kpi label="Lifetime value ÷ cost to win" value={u.ltvToCac === null ? '—' : `${fmtNum(u.ltvToCac, 2)}x`} deltaTone={good ? 'pos' : 'neg'} delta={good ? '3x or more is a common healthy mark' : 'Below the common 3x mark'} />
        <Kpi label="Months to earn back the cost" value={u.paybackMonths === null ? '—' : fmtNum(u.paybackMonths, 1)} />
        <Kpi label="Average customer life (months)" value={u.lifetimeMonths === null ? '—' : fmtNum(u.lifetimeMonths, 1)} />
      </div>
    </div>
  );
}

function FxTool() {
  const cur = useSettings().settings.currency;
  const [rec, setRec] = usePersisted<number | null>('adv.fx.rec', 100_000);
  const [pay, setPay] = usePersisted<number | null>('adv.fx.pay', 40_000);
  const [rate, setRate] = usePersisted<number | null>('adv.fx.rate', 85);
  const [shock, setShock] = usePersisted<number | null>('adv.fx.shock', 5);
  const f = fxExposure(n(rec), n(pay), n(rate), n(shock));
  return (
    <div className="stack">
      <Card title="Currency exposure" subtitle="What a move in the rupee does to money you are owed or owe in a foreign currency">
        <div className="grid cols-4">
          <NumberField label="Receivable in foreign currency" value={rec} onChange={setRec} min={0} />
          <NumberField label="Payable in foreign currency" value={pay} onChange={setPay} min={0} />
          <NumberField label="Rupees per unit today" value={rate} onChange={setRate} min={0} />
          <NumberField label="Move to test (%)" value={shock} onChange={setShock} min={0} max={50} />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Net exposure today" value={fmtMoney(f.valueNow, cur)} delta={`${fmtNum(f.net, 0)} in foreign currency`} />
        <Kpi label="If the rupee weakens" value={fmtMoney(f.rupeeWeakens, cur)} deltaTone={f.rupeeWeakens >= 0 ? 'pos' : 'neg'} />
        <Kpi label="If the rupee strengthens" value={fmtMoney(f.rupeeStrengthens, cur)} deltaTone={f.rupeeStrengthens >= 0 ? 'pos' : 'neg'} />
      </div>
    </div>
  );
}

const SAMPLE_BANK = '2026-11-01, NEFT from Asha Traders, 10000\n2026-11-03, Bank charges, -250\n2026-11-05, Cheque 1234, -5000';
const SAMPLE_BOOK = '2026-10-30, Receipt Asha Traders, 10000\n2026-11-04, Cheque 1234 to supplier, -5000\n2026-11-06, Deposit not yet credited, 2000';

function BrsTool() {
  const cur = useSettings().settings.currency;
  const [bank, setBank] = usePersisted<string>('adv.brs.bank', SAMPLE_BANK);
  const [book, setBook] = usePersisted<string>('adv.brs.book', SAMPLE_BOOK);
  const [days, setDays] = usePersisted<number | null>('adv.brs.days', 5);
  const r = bankReconciliation(bank, book, Math.max(0, n(days)));
  const List = ({ title, rows }: { title: string; rows: { date: string; text: string; amount: number }[] }) => (
    <Card title={title} subtitle={`${rows.length} item(s), total ${fmtNum(rows.reduce((a, e) => a + e.amount, 0), 2)}`} flush>
      <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
        <table className="data"><thead><tr><th>Date</th><th>Description</th><th className="r">Amount</th></tr></thead>
          <tbody>{rows.length ? rows.map((e, i) => <tr key={i}><td>{e.date}</td><td>{e.text}</td><td className="r">{fmtNum(e.amount, 2)}</td></tr>) : <tr><td colSpan={3} className="faint">None</td></tr>}</tbody></table>
      </div>
    </Card>
  );
  return (
    <div className="stack">
      <Card title="Bank reconciliation" subtitle="One line per entry: date, description, amount (money in positive, money out negative)">
        <div className="grid cols-2">
          <Field label="Bank statement"><textarea className="input" rows={7} value={bank} onChange={(e) => setBank(e.target.value)} spellCheck={false} /></Field>
          <Field label="Your books (cash book or ledger)"><textarea className="input" rows={7} value={book} onChange={(e) => setBook(e.target.value)} spellCheck={false} /></Field>
        </div>
        <div style={{ maxWidth: 260, marginTop: 12 }}><NumberField label="Match dates up to this many days apart" value={days} onChange={setDays} min={0} max={60} /></div>
      </Card>
      <div className="grid cols-4">
        <Kpi label="Matched" value={fmtNum(r.matched.length, 0)} />
        <Kpi label="Bank total" value={fmtMoney(r.bankTotal, cur)} />
        <Kpi label="Books total" value={fmtMoney(r.bookTotal, cur)} />
        <Kpi label="Difference to explain" value={fmtMoney(r.difference, cur)} deltaTone={Math.abs(r.difference) < 0.005 ? 'pos' : 'neg'} delta={Math.abs(r.difference) < 0.005 ? 'Fully reconciled' : 'Explained by the items below'} />
      </div>
      <div className="grid cols-2">
        <List title="In the bank, not in your books" rows={r.onlyBank} />
        <List title="In your books, not yet in the bank" rows={r.onlyBook} />
      </div>
      {r.skipped.length > 0 && <Callout tone="warn" title={`${r.skipped.length} line(s) could not be read`}><ul className="summary-list">{r.skipped.slice(0, 5).map((s) => <li key={s}><code>{s}</code></li>)}</ul>Use the form: 2026-11-01, description, 10000</Callout>}
    </div>
  );
}
