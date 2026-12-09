import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney, fmtNum } from '../lib/format';
import { bondPrice, comparables, dividendDiscount, insuranceNeed, parseFlows, realReturn, rentOrBuy, retirementPlan, xirr, yieldToMaturity } from '../lib/moreTools';
import { TAB_HELP } from '../lib/sectionHelp';
import { useSettings } from '../lib/settings';
import { loadRaw, save } from '../lib/storage';
import { usePersisted } from '../lib/usePersisted';
import { monteCarloRetirement } from '../lib/planTools';
import { AssumptionNotes, ExcelButton, UseProfileButton } from '../components/Trust';
import { retirementWorkbook } from '../lib/excelBooks';
import { downloadXlsx } from '../lib/xlsx';

type Tab = 'monte' | 'xirr' | 'retire' | 'rentbuy' | 'real' | 'insure' | 'bond' | 'ddm' | 'comps';
const TABS: { value: Tab; label: string }[] = [
  { value: 'xirr', label: 'XIRR (SIP returns)' }, { value: 'retire', label: 'Retirement' }, { value: 'monte', label: 'Will my money last?' }, { value: 'rentbuy', label: 'Rent or buy a home' }, { value: 'real', label: 'Real return' },
  { value: 'insure', label: 'Life cover needed' }, { value: 'bond', label: 'Bond price & yield' }, { value: 'ddm', label: 'Dividend discount' }, { value: 'comps', label: 'Comparable companies' },
];
const n = (v: number | null) => v ?? 0;
const pct = (v: number | null | undefined, d = 2) => (v === null || v === undefined || !Number.isFinite(v) ? '—' : `${fmtNum(v, d)}%`);

/** Everyday investing questions: true returns on SIPs, retirement, rent or buy, cover, bonds and simple valuation. */
export function Investing() {
  const [tab, setTab] = useState<Tab>(() => loadRaw<Tab>('fis.inv.tab', 'xirr'));
  return (
    <div className="page">
      <PageHeader title="Investing Tools" badge={<Badge tone="accent">Personal & market</Badge>}
        subtitle="True returns on SIPs and investments, retirement, rent or buy, life cover, bonds and simple valuation. These are calculations, not advice." />
      <Tabs label="Tool" help={TAB_HELP.investing} value={tab} onChange={(t) => { setTab(t); save('fis.inv.tab', t); }} options={TABS} />
      <div className="mt">
        {tab === 'xirr' && <XirrTool />}
        {tab === 'retire' && <RetireTool />}
        {tab === 'monte' && <MonteTool />}
        {tab === 'rentbuy' && <RentBuyTool />}
        {tab === 'real' && <RealTool />}
        {tab === 'insure' && <InsureTool />}
        {tab === 'bond' && <BondTool />}
        {tab === 'ddm' && <DdmTool />}
        {tab === 'comps' && <CompsTool />}
      </div>
      <div className="mt"><Callout tone="info">These tools do arithmetic on numbers you type. They are not investment advice, and past returns do not promise future ones.</Callout></div>
    </div>
  );
}

const SAMPLE_SIP = Array.from({ length: 12 }, (_, m) => `2025-${String(m + 1).padStart(2, '0')}-05, -5000`).join('\n') + '\n2026-01-05, 64000';

function XirrTool() {
  const [text, setText] = usePersisted<string>('inv.xirr', SAMPLE_SIP);
  const { flows, skipped } = parseFlows(text);
  const r = xirr(flows);
  const invested = -flows.filter((f) => f.amount < 0).reduce((a, f) => a + f.amount, 0);
  const got = flows.filter((f) => f.amount > 0).reduce((a, f) => a + f.amount, 0);
  return (
    <div className="stack">
      <Card title="XIRR: your true yearly return" subtitle="One line per transaction: date, amount. Money you put in is negative; money you take out (or today's value) is positive.">
        <Field label="Transactions"><textarea className="input" rows={9} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
      </Card>
      <div className="grid cols-3">
        <Kpi label="XIRR (a year)" value={r === null ? '—' : pct(r * 100)} delta={r === null ? 'Needs at least one payment in and one out' : undefined} deltaTone="muted" />
        <Kpi label="Total put in" value={fmtNum(invested, 0)} />
        <Kpi label="Total taken out or current value" value={fmtNum(got, 0)} />
      </div>
      {skipped.length > 0 && <Callout tone="warn" title={`${skipped.length} line(s) could not be read`}>Use the form: 2025-01-05, -5000</Callout>}
    </div>
  );
}

function RetireTool() {
  const cur = useSettings().settings.currency;
  const [exp, setExp] = usePersisted<number | null>('inv.ret.exp', 600_000);
  const [inf, setInf] = usePersisted<number | null>('inv.ret.inf', 6);
  const [yrs, setYrs] = usePersisted<number | null>('inv.ret.yrs', 25);
  const [life, setLife] = usePersisted<number | null>('inv.ret.life', 25);
  const [pre, setPre] = usePersisted<number | null>('inv.ret.pre', 11);
  const [post, setPost] = usePersisted<number | null>('inv.ret.post', 7);
  const [saved, setSaved] = usePersisted<number | null>('inv.ret.saved', 500_000);
  const p = retirementPlan(n(exp), n(inf), Math.max(0, n(yrs)), Math.max(1, n(life)), n(pre), n(post), n(saved));
  return (
    <div className="stack">
      <Card title="Retirement plan" subtitle="How big a fund you need, and what to save each month to get there" actions={<div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><UseProfileButton onUse={(q) => { setExp(q.expensesMonthly * 12); setInf(q.inflationPct); setYrs(Math.max(0, q.retireAge - q.age)); setPre(q.expectedReturnPct); setPost(Math.max(q.inflationPct, q.expectedReturnPct - 3)); setSaved(q.investments); }} /><ExcelButton onClick={() => downloadXlsx('finlight-retirement.xlsx', retirementWorkbook(n(exp), n(inf), Math.max(0, n(yrs)), Math.max(1, n(life)), n(pre), n(post), n(saved)))} /></div>}>
        <div className="grid cols-4">
          <NumberField label="Yearly expenses today" value={exp} onChange={setExp} min={0} />
          <NumberField label="Inflation a year (%)" value={inf} onChange={setInf} min={0} max={20} />
          <NumberField label="Years until retirement" value={yrs} onChange={setYrs} min={0} max={60} />
          <NumberField label="Years in retirement" value={life} onChange={setLife} min={1} max={60} />
          <NumberField label="Return until retirement (%)" value={pre} onChange={setPre} min={0} max={30} />
          <NumberField label="Return during retirement (%)" value={post} onChange={setPost} min={0} max={30} />
          <NumberField label="Already saved" value={saved} onChange={setSaved} min={0} />
        </div>
        <AssumptionNotes items={[['inflation', inf], ['return', pre], ['return', post]]} />
      </Card>
      <div className="grid cols-3">
        <Kpi label="Yearly expenses in the first retirement year" value={fmtMoney(p.firstYearExpenses, cur)} />
        <Kpi label="Fund needed at retirement" value={fmtMoney(p.corpus, cur)} />
        <Kpi label="Save each month" value={fmtMoney(p.monthlySaving, cur)} />
      </div>
    </div>
  );
}

function RentBuyTool() {
  const cur = useSettings().settings.currency;
  const [price, setPrice] = usePersisted<number | null>('inv.rb.price', 8_000_000);
  const [down, setDown] = usePersisted<number | null>('inv.rb.down', 1_600_000);
  const [rate, setRate] = usePersisted<number | null>('inv.rb.rate', 8.5);
  const [ly, setLy] = usePersisted<number | null>('inv.rb.ly', 20);
  const [maint, setMaint] = usePersisted<number | null>('inv.rb.maint', 60_000);
  const [hg, setHg] = usePersisted<number | null>('inv.rb.hg', 5);
  const [rent, setRent] = usePersisted<number | null>('inv.rb.rent', 25_000);
  const [rg, setRg] = usePersisted<number | null>('inv.rb.rg', 5);
  const [ret, setRet] = usePersisted<number | null>('inv.rb.ret', 10);
  const [h, setH] = usePersisted<number | null>('inv.rb.h', 15);
  const r = rentOrBuy({ price: n(price), downPayment: n(down), loanRatePct: n(rate), loanYears: Math.max(1, n(ly)), maintenancePerYear: n(maint), homeGrowthPct: n(hg), rentPerMonth: n(rent), rentGrowthPct: n(rg), investReturnPct: n(ret), horizonYears: Math.max(1, n(h)) });
  return (
    <div className="stack">
      <Card title="Rent or buy a home" subtitle="Compares what you own at the end: the home less the loan left, against investments built from the money a renter does not spend">
        <div className="grid cols-4">
          <NumberField label="Home price" value={price} onChange={setPrice} min={0} />
          <NumberField label="Down payment" value={down} onChange={setDown} min={0} />
          <NumberField label="Loan rate (%)" value={rate} onChange={setRate} min={0} max={30} />
          <NumberField label="Loan years" value={ly} onChange={setLy} min={1} max={40} />
          <NumberField label="Upkeep a year" value={maint} onChange={setMaint} min={0} />
          <NumberField label="Home price growth a year (%)" value={hg} onChange={setHg} min={-10} max={30} />
          <NumberField label="Rent a month" value={rent} onChange={setRent} min={0} />
          <NumberField label="Rent rise a year (%)" value={rg} onChange={setRg} min={0} max={30} />
          <NumberField label="Return on investments (%)" value={ret} onChange={setRet} min={0} max={30} />
          <NumberField label="Compare after (years)" value={h} onChange={setH} min={1} max={40} />
        </div>
        <AssumptionNotes items={[['loanRate', rate], ['return', ret]]} />
      </Card>
      <div className="grid cols-4">
        <Kpi label="Monthly loan instalment" value={fmtMoney(r.emi, cur)} />
        <Kpi label="Buyer owns" value={fmtMoney(r.buyerWorth, cur)} delta={`home ${fmtNum(r.homeValue, 0)} less loan ${fmtNum(r.loanLeft, 0)}`} />
        <Kpi label="Renter owns" value={fmtMoney(r.renterWorth, cur)} />
        <Kpi label="Ahead after these years" value={r.better === 'same' ? 'Equal' : r.better === 'buy' ? 'Buying' : 'Renting'} deltaTone="pos" delta={`by ${fmtMoney(Math.abs(r.buyerWorth - r.renterWorth), cur)}`} />
      </div>
      <Callout tone="info">Stamp duty, registration, tax benefits on home loans and the costs of moving are not included. They can change the answer.</Callout>
    </div>
  );
}

function RealTool() {
  const [nom, setNom] = usePersisted<number | null>('inv.real.nom', 7);
  const [inf, setInf] = usePersisted<number | null>('inv.real.inf', 5.5);
  const r = realReturn(n(nom), n(inf));
  return (
    <div className="stack">
      <Card title="Real return" subtitle="What an investment earns after inflation">
        <div className="grid cols-2">
          <NumberField label="Return a year (%)" value={nom} onChange={setNom} min={-50} max={100} />
          <NumberField label="Inflation a year (%)" value={inf} onChange={setInf} min={-10} max={50} />
        </div>
      </Card>
      <Kpi label="Real return a year" value={pct(r)} deltaTone={r >= 0 ? 'pos' : 'neg'} delta={r >= 0 ? 'Your money grows in buying power' : 'Your money loses buying power'} />
    </div>
  );
}

function InsureTool() {
  const cur = useSettings().settings.currency;
  const [need, setNeed] = usePersisted<number | null>('inv.ins.need', 600_000);
  const [yrs, setYrs] = usePersisted<number | null>('inv.ins.yrs', 20);
  const [rate, setRate] = usePersisted<number | null>('inv.ins.rate', 3);
  const [debts, setDebts] = usePersisted<number | null>('inv.ins.debts', 2_000_000);
  const [cover, setCover] = usePersisted<number | null>('inv.ins.cover', 2_500_000);
  const [sav, setSav] = usePersisted<number | null>('inv.ins.sav', 1_000_000);
  const r = insuranceNeed(n(need), Math.max(0, n(yrs)), n(rate), n(debts), n(cover), n(sav));
  return (
    <div className="stack">
      <Card title="Life cover needed" subtitle="Today's value of what your family would need, plus debts, less what you already have">
        <div className="grid cols-3">
          <NumberField label="Family's yearly needs" value={need} onChange={setNeed} min={0} />
          <NumberField label="For how many years" value={yrs} onChange={setYrs} min={0} max={60} />
          <NumberField label="Return after inflation (%)" value={rate} onChange={setRate} min={-5} max={15} hint="Return on the payout less inflation; 2-4% is a cautious choice." />
          <NumberField label="Loans to pay off" value={debts} onChange={setDebts} min={0} />
          <NumberField label="Cover you already have" value={cover} onChange={setCover} min={0} />
          <NumberField label="Savings and investments" value={sav} onChange={setSav} min={0} />
        </div>
      </Card>
      <div className="grid cols-2"><Kpi label="Today's value of the family's needs" value={fmtMoney(r.pvOfNeeds, cur)} /><Kpi label="Extra cover to consider" value={fmtMoney(r.need, cur)} /></div>
    </div>
  );
}

function BondTool() {
  const [face, setFace] = usePersisted<number | null>('inv.bond.face', 1000);
  const [cpn, setCpn] = usePersisted<number | null>('inv.bond.cpn', 7.5);
  const [yld, setYld] = usePersisted<number | null>('inv.bond.yld', 8);
  const [yrs, setYrs] = usePersisted<number | null>('inv.bond.yrs', 5);
  const [mkt, setMkt] = usePersisted<number | null>('inv.bond.mkt', 980);
  const b = bondPrice(n(face), n(cpn), n(yld), Math.max(0.5, n(yrs)));
  const ytm = yieldToMaturity(n(mkt), n(face), n(cpn), Math.max(0.5, n(yrs)));
  return (
    <div className="stack">
      <Card title="Bond price, yield and duration" subtitle="Coupons paid twice a year">
        <div className="grid cols-4">
          <NumberField label="Face value" value={face} onChange={setFace} min={1} />
          <NumberField label="Coupon a year (%)" value={cpn} onChange={setCpn} min={0} max={50} />
          <NumberField label="Yield you require (%)" value={yld} onChange={setYld} min={0} max={50} />
          <NumberField label="Years to maturity" value={yrs} onChange={setYrs} min={0.5} max={50} />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Fair price" value={fmtNum(b.price, 2)} />
        <Kpi label="Macaulay duration (years)" value={fmtNum(b.macaulay, 2)} />
        <Kpi label="Modified duration" value={fmtNum(b.modified, 2)} delta={`Price moves about ${fmtNum(b.modified, 2)}% for a 1-point yield change`} />
      </div>
      <Card title="Yield from a market price">
        <div style={{ maxWidth: 260 }}><NumberField label="Market price" value={mkt} onChange={setMkt} min={0} /></div>
        <div className="mt"><Kpi label="Yield to maturity" value={pct(ytm)} /></div>
      </Card>
    </div>
  );
}

function DdmTool() {
  const [d0, setD0] = usePersisted<number | null>('inv.ddm.d0', 12);
  const [g, setG] = usePersisted<number | null>('inv.ddm.g', 6);
  const [k, setK] = usePersisted<number | null>('inv.ddm.k', 12);
  const r = dividendDiscount(n(d0), n(g), n(k));
  return (
    <div className="stack">
      <Card title="Dividend discount model" subtitle="Value of a share = next year's dividend ÷ (required return − growth)">
        <div className="grid cols-3">
          <NumberField label="Last dividend per share" value={d0} onChange={setD0} min={0} />
          <NumberField label="Dividend growth a year (%)" value={g} onChange={setG} min={-20} max={30} />
          <NumberField label="Return you require (%)" value={k} onChange={setK} min={0} max={50} />
        </div>
      </Card>
      {r ? <div className="grid cols-2"><Kpi label="Next year's dividend" value={fmtNum(r.nextDividend, 2)} /><Kpi label="Value per share" value={fmtNum(r.value, 2)} /></div>
        : <Callout tone="warn">The required return must be higher than the growth rate, or the formula has no meaningful answer.</Callout>}
    </div>
  );
}

const SAMPLE_PEERS = 'Peer A, 9.5, 22\nPeer B, 11, 26\nPeer C, 8, 18\nPeer D, 14, 31';

function CompsTool() {
  const cur = useSettings().settings.currency;
  const [text, setText] = usePersisted<string>('inv.comps.text', SAMPLE_PEERS);
  const [eb, setEb] = usePersisted<number | null>('inv.comps.ebitda', 250_000_000);
  const [ni, setNi] = usePersisted<number | null>('inv.comps.ni', 120_000_000);
  const [nd, setNd] = usePersisted<number | null>('inv.comps.nd', 300_000_000);
  const c = comparables(text, n(eb), n(ni), n(nd));
  return (
    <div className="stack">
      <Card title="Comparable companies" subtitle="One line per peer: name, EV/EBITDA, P/E. The median multiple is used, so one odd peer cannot drag the answer.">
        <div className="grid cols-2">
          <Field label="Peers"><textarea className="input" rows={6} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
          <div className="stack">
            <NumberField label="Your company's EBITDA" value={eb} onChange={setEb} />
            <NumberField label="Your company's net profit" value={ni} onChange={setNi} />
            <NumberField label="Net debt (debt less cash)" value={nd} onChange={setNd} />
          </div>
        </div>
      </Card>
      <div className="grid cols-4">
        <Kpi label="Median EV/EBITDA" value={c.medianEvEbitda === null ? '—' : `${fmtNum(c.medianEvEbitda, 2)}x`} />
        <Kpi label="Equity value from EV/EBITDA" value={c.equityFromEv === null ? '—' : fmtMoney(c.equityFromEv, cur)} />
        <Kpi label="Median P/E" value={c.medianPe === null ? '—' : `${fmtNum(c.medianPe, 2)}x`} />
        <Kpi label="Equity value from P/E" value={c.equityFromPe === null ? '—' : fmtMoney(c.equityFromPe, cur)} />
      </div>
      {c.skipped.length > 0 && <Callout tone="warn" title={`${c.skipped.length} line(s) could not be read`}>Use the form: Peer A, 9.5, 22</Callout>}
    </div>
  );
}

// ---------------------------------------------------------------- Monte Carlo retirement test
function MonteTool() {
  const cur = useSettings().settings.currency;
  const [saved, setSaved] = usePersisted<number | null>('inv.mc.saved', 1_000_000);
  const [save_, setSave] = usePersisted<number | null>('inv.mc.save', 300_000);
  const [yrs, setYrs] = usePersisted<number | null>('inv.mc.yrs', 20);
  const [life, setLife] = usePersisted<number | null>('inv.mc.life', 25);
  const [exp, setExp] = usePersisted<number | null>('inv.mc.exp', 600_000);
  const [inf, setInf] = usePersisted<number | null>('inv.mc.inf', 6);
  const [ret, setRet] = usePersisted<number | null>('inv.mc.ret', 10);
  const [vol, setVol] = usePersisted<number | null>('inv.mc.vol', 15);
  const r = monteCarloRetirement({ savedNow: n(saved), savePerYear: n(save_), yearsToRetire: Math.max(0, n(yrs)), yearsInRetirement: Math.max(1, n(life)), expenseNowPerYear: n(exp), inflationPct: n(inf), meanReturnPct: n(ret), volatilityPct: Math.max(0, n(vol)), runs: 2000, seed: 2024 });
  const tone = r.successPct >= 85 ? 'success' : r.successPct >= 60 ? 'info' : 'warn';
  return (
    <div className="stack">
      <Card title="Will my money last? (2,000 random futures)" subtitle="Markets do not return the same every year. This runs your plan through 2,000 random sequences of returns and counts how often the money lasts." actions={<div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><UseProfileButton onUse={(q) => { setSaved(q.investments); setSave(q.monthlyInvesting * 12); setYrs(Math.max(0, q.retireAge - q.age)); setExp(q.expensesMonthly * 12); setInf(q.inflationPct); setRet(q.expectedReturnPct); }} /></div>}>
        <div className="grid cols-4">
          <NumberField label="Saved so far" value={saved} onChange={setSaved} min={0} />
          <NumberField label="Saving each year" value={save_} onChange={setSave} min={0} />
          <NumberField label="Years until retirement" value={yrs} onChange={setYrs} min={0} max={60} />
          <NumberField label="Years in retirement" value={life} onChange={setLife} min={1} max={60} />
          <NumberField label="Yearly expenses today" value={exp} onChange={setExp} min={0} />
          <NumberField label="Inflation a year (%)" value={inf} onChange={setInf} min={0} max={20} />
          <NumberField label="Average return a year (%)" value={ret} onChange={setRet} min={-10} max={30} />
          <NumberField label="Ups and downs (volatility, %)" value={vol} onChange={setVol} min={0} max={60} hint="About 15 to 20 for a share-heavy mix, 5 to 8 for mostly fixed income." />
        </div>
        <AssumptionNotes items={[['inflation', inf], ['return', ret]]} />
      </Card>
      <div className="grid cols-4">
        <Kpi label="Chance the money lasts" value={`${fmtNum(r.successPct, 0)}%`} />
        <Kpi label="Left at the end, bad case (1 in 10)" value={fmtMoney(r.p10, cur)} hint="In today's money" />
        <Kpi label="Left at the end, middle case" value={fmtMoney(r.p50, cur)} hint="In today's money" />
        <Kpi label="Left at the end, good case (1 in 10)" value={fmtMoney(r.p90, cur)} hint="In today's money" />
      </div>
      <Callout tone={tone} title={r.successPct >= 85 ? 'The plan holds up in most futures' : r.successPct >= 60 ? 'The plan works in many futures, but not all' : 'The plan runs short too often'}>
        {r.medianRunOutYear !== null ? `When the money does run out, it is typically in retirement year ${r.medianRunOutYear}. ` : ''}Saving more, retiring a little later or spending a little less all raise the chance. Returns are drawn from a normal curve with the average and volatility you set; real markets have fatter tails, so treat this as a guide, not a promise.
      </Callout>
    </div>
  );
}
