import { FileSpreadsheet } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { loanOfferWorkbook } from '../lib/excelBooks';
import { fmtMoney, fmtNum } from '../lib/format';
import { decodeLoan, feeDrag, SCAM_FLAGS, tooGoodToBeTrue, type Per } from '../lib/money';
import { TAB_HELP } from '../lib/sectionHelp';
import { useSettings } from '../lib/settings';
import { loadRaw, save } from '../lib/storage';
import { usePersisted } from '../lib/usePersisted';
import { downloadXlsx } from '../lib/xlsx';

type Tab = 'scam' | 'fees' | 'loan';
const TABS: { value: Tab; label: string }[] = [
  { value: 'scam', label: 'Too good to be true?' }, { value: 'fees', label: 'Hidden fees' }, { value: 'loan', label: 'Loan offer decoder' },
];
const n = (v: number | null) => v ?? 0;

/** Tools that protect money: check a promised return, see what fees really cost, and find a loan's true rate. */
export function Protect() {
  const [tab, setTab] = useState<Tab>(() => loadRaw<Tab>('fis.protect.tab', 'scam'));
  return (
    <div className="page">
      <PageHeader title="Protect My Money" badge={<Badge tone="accent">Before you sign</Badge>}
        subtitle="Check an offer before you put money in: what a promised return really means, what fees cost over the years, and what a loan truly charges." />
      <Tabs label="Protect" help={TAB_HELP.protect} value={tab} onChange={(t) => { setTab(t); save('fis.protect.tab', t); }} options={TABS} />
      <div className="mt">
        {tab === 'scam' && <ScamTool />}
        {tab === 'fees' && <FeesTool />}
        {tab === 'loan' && <LoanDecoder />}
      </div>
    </div>
  );
}

const PER_LABEL: Record<Per, string> = { day: 'a day', week: 'a week', month: 'a month', year: 'a year' };

function ScamTool() {
  const [pct, setPct] = usePersisted<number | null>('protect.scam.pct', 3);
  const [per, setPer] = usePersisted<Per>('protect.scam.per', 'month');
  const [safe, setSafe] = usePersisted<number | null>('protect.scam.safe', 7);
  const [flags, setFlags] = usePersisted<string[]>('protect.scam.flags', ['guaranteed']);
  const r = tooGoodToBeTrue(n(pct), per, n(safe), flags);
  const tone = r.level === 'danger' ? 'error' : r.level === 'caution' ? 'warn' : 'success';
  return (
    <div className="stack">
      <Card title="Is this offer too good to be true?" subtitle="Type what you were promised. Small returns quoted per day, week or month hide how large they really are.">
        <div className="grid cols-3">
          <NumberField label="Promised return (%)" value={pct} onChange={setPct} min={0} />
          <Field label="…every">
            <select className="input" value={per} onChange={(e) => setPer(e.target.value as Per)}>{(Object.keys(PER_LABEL) as Per[]).map((k) => <option key={k} value={k}>{PER_LABEL[k].replace('a ', '')}</option>)}</select>
          </Field>
          <NumberField label="A safe rate you trust (%)" value={safe} onChange={setSafe} min={0} hint="For example your bank’s fixed deposit rate." />
        </div>
        <fieldset className="flag-list">
          <legend>Tick anything that is true about the offer</legend>
          {SCAM_FLAGS.map((f) => (
            <label key={f.id} className="row" style={{ gap: 8, fontSize: 14 }}>
              <input type="checkbox" checked={flags.includes(f.id)} onChange={(e) => setFlags(e.target.checked ? [...flags, f.id] : flags.filter((x) => x !== f.id))} />{f.text}
            </label>
          ))}
        </fieldset>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Same as a yearly return of" value={`${fmtNum(r.yearlyPct, 1)}%`} how={<>(1 + {n(pct)}%) multiplied {per === 'year' ? 'once' : `for every ${per} in a year`}, minus 1.</>} />
        <Kpi label="Times the safe rate" value={Number.isFinite(r.times) ? `${fmtNum(r.times, 1)}×` : '—'} />
        <Kpi label="Money would double in" value={Number.isFinite(r.doubleYears) ? `${fmtNum(r.doubleYears, 1)} years` : '—'} />
      </div>
      <Callout tone={tone} title={r.level === 'danger' ? 'Warning signs of a scam' : r.level === 'caution' ? 'Be careful' : 'Nothing obviously wrong'}>
        {r.level === 'danger' && 'Returns this high, especially with the warning signs you ticked, are how Ponzi and pyramid schemes attract money: early investors are paid with later investors’ money until it collapses. Do not invest until you have checked the firm with the regulator, and never pay a fee to withdraw.'}
        {r.level === 'caution' && 'The return is well above safe rates or there are warning signs. Ask how the money is earned, check the firm is registered with the regulator, and start small if at all.'}
        {r.level === 'plausible' && 'The return is within a normal range and you ticked no warning signs. Still check the firm is registered and read the terms.'}
      </Callout>
    </div>
  );
}

function FeesTool() {
  const cur = useSettings().settings.currency;
  const [lump, setLump] = usePersisted<number | null>('protect.fees.lump', 500_000);
  const [monthly, setMonthly] = usePersisted<number | null>('protect.fees.monthly', 10_000);
  const [years, setYears] = usePersisted<number | null>('protect.fees.years', 20);
  const [gross, setGross] = usePersisted<number | null>('protect.fees.gross', 11);
  const [fee, setFee] = usePersisted<number | null>('protect.fees.fee', 1.8);
  const [cheap, setCheap] = usePersisted<number | null>('protect.fees.cheap', 0.5);
  const f = feeDrag(n(lump), n(monthly), Math.max(0, n(years)), n(gross), n(fee), n(cheap));
  return (
    <div className="stack">
      <Card title="What fees really cost" subtitle="A yearly fee of 1 or 2% sounds small, but it is taken every year from everything you have built up.">
        <div className="grid cols-3">
          <NumberField label="Invested now" value={lump} onChange={setLump} min={0} />
          <NumberField label="Added every month" value={monthly} onChange={setMonthly} min={0} />
          <NumberField label="Years" value={years} onChange={setYears} min={1} max={60} />
          <NumberField label="Return before fees (%)" value={gross} onChange={setGross} min={0} max={30} />
          <NumberField label="Yearly fee you pay now (%)" value={fee} onChange={setFee} min={0} max={10} hint="Expense ratio, advisory or wrap fee, policy charges." />
          <NumberField label="Yearly fee of a cheaper option (%)" value={cheap} onChange={setCheap} min={0} max={10} hint="An index fund or direct plan, say." />
        </div>
      </Card>
      <div className="grid cols-4">
        <Kpi label="Value with your fee" value={fmtMoney(f.withFee, cur)} />
        <Kpi label="Value with the cheaper fee" value={fmtMoney(f.cheaper, cur)} />
        <Kpi label="Lost to fees in total" value={fmtMoney(f.lostToFees, cur)} delta={`${fmtNum(f.shareLost, 0)}% of what you could have had`} deltaTone="neg"
          how={<>Value with no fee minus value with your fee. Fees come out of each year’s return, so they compound too.</>} />
        <Kpi label="Gained by switching" value={fmtMoney(f.savedBySwitching, cur)} deltaTone="pos" delta="before any exit charges or tax" />
      </div>
      <Callout tone="info">Before switching, check exit loads, tax on gains and whether the cheaper option really invests the same way. A higher fee is only worth it if it buys something you value.</Callout>
    </div>
  );
}

function LoanDecoder() {
  const cur = useSettings().settings.currency;
  const [amount, setAmount] = usePersisted<number | null>('protect.loan.amount', 300_000);
  const [rate, setRate] = usePersisted<number | null>('protect.loan.rate', 10);
  const [type, setType] = usePersisted<'flat' | 'reducing'>('protect.loan.type', 'flat');
  const [years, setYears] = usePersisted<number | null>('protect.loan.years', 3);
  const [feePct, setFeePct] = usePersisted<number | null>('protect.loan.fee', 2);
  const [other, setOther] = usePersisted<number | null>('protect.loan.other', 0);
  const ok = n(amount) > 0 && n(years) > 0;
  const d = ok ? decodeLoan({ amount: n(amount), ratePct: n(rate), rateType: type, years: n(years), feePct: n(feePct), otherFees: n(other) }) : null;
  return (
    <div className="stack">
      <Card title="Loan offer decoder" subtitle="Copy the figures from the offer letter. Find out what the loan truly costs a year once fees and the way interest is charged are counted."
        actions={d ? <button type="button" className="btn sm" onClick={() => downloadXlsx('finlight-loan-offer.xlsx', loanOfferWorkbook(n(amount), n(rate), type === 'flat', n(years), n(feePct), n(other)))}><FileSpreadsheet size={14} />Excel with formulas</button> : undefined}>
        <div className="grid cols-3">
          <NumberField label="Loan amount" value={amount} onChange={setAmount} min={0} />
          <NumberField label="Rate quoted a year (%)" value={rate} onChange={setRate} min={0} max={60} />
          <Field label="How interest is charged">
            <select className="input" value={type} onChange={(e) => setType(e.target.value as 'flat' | 'reducing')}>
              <option value="flat">Flat (on the full amount, all the time)</option><option value="reducing">Reducing balance (on what is still owed)</option>
            </select>
          </Field>
          <NumberField label="Term (years)" value={years} onChange={setYears} min={0.25} max={40} />
          <NumberField label="Processing fee (%)" value={feePct} onChange={setFeePct} min={0} max={20} />
          <NumberField label="Other charges taken at the start" value={other} onChange={setOther} min={0} hint="Insurance bundled in, documentation, stamp duty." />
        </div>
      </Card>
      {d && Number.isFinite(d.trueRatePct) && <>
        <div className="grid cols-4">
          <Kpi label="True rate a year" value={`${fmtNum(d.trueRatePct, 2)}%`} delta={`quoted ${fmtNum(d.advertisedPct, 2)}%`} deltaTone={d.trueRatePct > d.advertisedPct + 0.25 ? 'neg' : 'muted'}
            how={<>The monthly rate at which the {fmtMoney(d.received, cur)} you receive equals {d.months} instalments of {fmtMoney(d.emi, cur)}, times 12. Same as Excel’s RATE.</>} />
          <Kpi label="Monthly instalment" value={fmtMoney(d.emi, cur)} />
          <Kpi label="You actually receive" value={fmtMoney(d.received, cur)} delta={d.fees > 0 ? `${fmtMoney(d.fees, cur)} kept as fees` : undefined} deltaTone="neg" />
          <Kpi label="Total cost of borrowing" value={fmtMoney(d.totalCost, cur)} how={<>All instalments {fmtMoney(d.totalPaid, cur)} minus the money received.</>} />
        </div>
        <Callout tone={d.trueRatePct > d.advertisedPct + 1 ? 'warn' : 'info'} title={d.trueRatePct > d.advertisedPct + 1 ? `This loan really costs ${fmtNum(d.trueRatePct, 1)}% a year, not ${fmtNum(d.advertisedPct, 1)}%` : 'The quoted rate is close to the true cost'}>
          {type === 'flat' ? 'A flat rate charges interest on the full amount for the whole term even though you repay some every month, so the true rate is close to double the quoted one. ' : ''}
          Compare offers by the true rate, not the quoted one. Lenders in many countries must state an annual percentage rate (APR) or similar; ask for it in writing.
        </Callout>
      </>}
    </div>
  );
}
