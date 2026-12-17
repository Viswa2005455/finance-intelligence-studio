import { Plus, Trash2 } from 'lucide-react';
import { LendingTools } from '../components/LendingTools';
import { Badge, Callout, Card, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { balanceTransfer, consolidation, eligibility, fixedVsFloating, loanTrueCost, overdraftCost, payLater, type LoanOffer } from '../lib/borrowing';
import { fmtMoney } from '../lib/format';
import type { Debt } from '../lib/planner';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'cost' | 'eligible' | 'fixed' | 'transfer' | 'merge' | 'later' | 'overdraft' | 'lent';
const TABS: { value: Tab; label: string }[] = [
  { value: 'cost', label: 'True cost of a loan' }, { value: 'eligible', label: 'How much can I borrow?' }, { value: 'fixed', label: 'Fixed or floating' },
  { value: 'transfer', label: 'Card balance transfer' }, { value: 'merge', label: 'Merge my debts' }, { value: 'later', label: 'Buy now, pay later' }, { value: 'overdraft', label: 'Overdraft cost' }, { value: 'lent', label: 'Lent money, gold loan and more' },
];
const n = (v: number | null) => v ?? 0;
const useCur = () => useSettings().settings.currency;

/** Borrowing tools: what a loan really costs and which offer, rate or plan is cheaper. Every rate is typed by you. */
export function Borrowing() {
  const [tab, setTab] = usePersisted<Tab>('borrow.tab', 'cost');
  return (
    <div className="page">
      <PageHeader title="Borrowing tools" badge={<Badge tone="accent">Loans and credit</Badge>}
        subtitle="See what a loan really costs with fees included, how much you could borrow, whether to fix the rate, and if moving or merging debts is worth it. Everything stays on this device." />
      <Tabs label="Borrowing tool" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'cost' && <CostTool />}{tab === 'eligible' && <EligibleTool />}{tab === 'fixed' && <FixedTool />}{tab === 'transfer' && <TransferTool />}
        {tab === 'merge' && <MergeTool />}{tab === 'later' && <LaterTool />}{tab === 'overdraft' && <OverdraftTool />}{tab === 'lent' && <LendingTools />}
      </div>
    </div>
  );
}

function OfferForm({ title, o, set }: { title: string; o: LoanOffer; set: (o: LoanOffer) => void }) {
  const c = loanTrueCost(o);
  const currency = useCur();
  return (
    <Card title={title}>
      <div className="grid cols-2">
        <NumberField label="Amount" value={o.principal} min={0} onChange={(v) => set({ ...o, principal: n(v) })} />
        <NumberField label="Interest a year (%)" value={o.ratePct} min={0} max={100} onChange={(v) => set({ ...o, ratePct: n(v) })} />
        <NumberField label="Years" value={o.years} min={1} max={40} onChange={(v) => set({ ...o, years: n(v) })} />
        <NumberField label="Fee paid up front" value={o.upfrontFee} min={0} onChange={(v) => set({ ...o, upfrontFee: n(v) })} />
        <NumberField label="Fee every year" value={o.yearlyFee} min={0} onChange={(v) => set({ ...o, yearlyFee: n(v) })} />
      </div>
      <div className="grid cols-2 mt">
        <Kpi label="Monthly payment" value={fmtMoney(c.payment, currency)} />
        <Kpi label="Real yearly cost" value={`${c.effectiveAprPct.toFixed(2)}%`} hint="Fees included" />
        <Kpi label="Fees in total" value={fmtMoney(c.totalFees, currency)} />
        <Kpi label="Cost of borrowing" value={fmtMoney(c.costOfBorrowing, currency)} />
      </div>
    </Card>
  );
}

function CostTool() {
  const [a, setA] = usePersisted<LoanOffer>('borrow.offerA', { principal: 1_000_000, ratePct: 10, years: 5, upfrontFee: 0, yearlyFee: 0 });
  const [b, setB] = usePersisted<LoanOffer>('borrow.offerB', { principal: 1_000_000, ratePct: 9.5, years: 5, upfrontFee: 20000, yearlyFee: 1000 });
  const ca = loanTrueCost(a), cb = loanTrueCost(b);
  const cheaper = ca.costOfBorrowing <= cb.costOfBorrowing ? 'Offer A' : 'Offer B';
  return (
    <div className="stack">
      <div className="grid cols-2"><OfferForm title="Offer A" o={a} set={setA} /><OfferForm title="Offer B" o={b} set={setB} /></div>
      <Callout tone="info" title={`${cheaper} costs less overall`}>
        The lower stated rate is not always the cheaper loan. Fees and the length of the loan change the real cost, so compare the “real yearly cost” and the total cost of borrowing.
      </Callout>
    </div>
  );
}

function EligibleTool() {
  const currency = useCur();
  const [inc, setInc] = usePersisted<number | null>('borrow.el.inc', 100000);
  const [emis, setEmis] = usePersisted<number | null>('borrow.el.emis', 10000);
  const [share, setShare] = usePersisted<number | null>('borrow.el.share', 50);
  const [rate, setRate] = usePersisted<number | null>('borrow.el.rate', 9);
  const [years, setYears] = usePersisted<number | null>('borrow.el.years', 20);
  const r = eligibility({ monthlyIncome: n(inc), existingEmis: n(emis), maxShareOfIncomePct: n(share), ratePct: n(rate), years: n(years) });
  return (
    <div className="stack">
      <Card title="How much could I borrow?" subtitle="Lenders usually cap total loan payments as a share of income">
        <div className="grid cols-3">
          <NumberField label="Income a month" value={inc} onChange={setInc} min={0} />
          <NumberField label="Loan payments you already make" value={emis} onChange={setEmis} min={0} />
          <NumberField label="Most a lender allows (% of income)" value={share} onChange={setShare} min={0} max={100} hint="Often 40 to 55. Ask your lender." />
          <NumberField label="Interest a year (%)" value={rate} onChange={setRate} min={0} max={100} />
          <NumberField label="Years" value={years} onChange={setYears} min={1} max={40} />
        </div>
      </Card>
      <div className="grid cols-2"><Kpi label="Room for a new payment" value={fmtMoney(r.room, currency)} /><Kpi label="Largest loan that fits" value={fmtMoney(r.maxLoan, currency)} /></div>
      <p className="faint" style={{ fontSize: 12.5 }}>A rough guide. A lender also looks at your credit record, job and the property or asset.</p>
    </div>
  );
}

function FixedTool() {
  const currency = useCur();
  const [v, setV] = usePersisted<{ principal: number; years: number; fixedPct: number | null; floatStartPct: number | null; changePerYear: number | null }>('borrow.fx', { principal: 5_000_000, years: 20, fixedPct: 9, floatStartPct: 8, changePerYear: 0.25 });
  const r = fixedVsFloating({ principal: v.principal, years: v.years, fixedPct: n(v.fixedPct), floatStartPct: n(v.floatStartPct), changePerYear: n(v.changePerYear) });
  return (
    <div className="stack">
      <Card title="Fixed or floating?" subtitle="Try what happens if the floating rate drifts up or down every year">
        <div className="grid cols-3">
          <NumberField label="Loan amount" value={v.principal} onChange={(x) => setV({ ...v, principal: n(x) })} min={0} />
          <NumberField label="Years" value={v.years} onChange={(x) => setV({ ...v, years: n(x) })} min={1} max={40} />
          <NumberField label="Fixed rate (%)" value={v.fixedPct} onChange={(x) => setV({ ...v, fixedPct: x })} min={0} />
          <NumberField label="Floating rate to start (%)" value={v.floatStartPct} onChange={(x) => setV({ ...v, floatStartPct: x })} min={0} />
          <NumberField label="Floating rate moves each year (points)" value={v.changePerYear} onChange={(x) => setV({ ...v, changePerYear: x })} hint="0.25 means up a quarter point every year; use a minus sign for falls." />
        </div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Interest if fixed" value={fmtMoney(r.fixedInterest, currency)} />
        <Kpi label="Interest if floating" value={fmtMoney(r.floatInterest, currency)} />
        <Kpi label={`${r.cheaper === 'fixed' ? 'Fixed' : 'Floating'} saves`} value={fmtMoney(r.difference, currency)} />
      </div>
      <p className="faint" style={{ fontSize: 12.5 }}>A what-if with the rate path you chose, not a forecast of rates. Floating in the last year would be {r.path.at(-1)?.ratePct.toFixed(2)}%.</p>
    </div>
  );
}

type Transfer = { balance: number; currentApr: number; promoApr: number; promoMonths: number; feePct: number; afterPromoApr: number; monthlyPay: number };
function TransferTool() {
  const currency = useCur();
  const [v, setV] = usePersisted<Transfer>('borrow.bt', { balance: 100000, currentApr: 36, promoApr: 0, promoMonths: 6, feePct: 2, afterPromoApr: 36, monthlyPay: 10000 });
  const r = balanceTransfer(v);
  const f = (k: keyof Transfer, label: string, max?: number) => <NumberField label={label} value={v[k]} min={0} max={max} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Card balance transfer" subtitle="Is moving the balance to a cheaper offer worth the fee?">
        <div className="grid cols-4">
          {f('balance', 'Balance')}{f('currentApr', 'Your card rate (% a year)', 100)}{f('promoApr', 'Offer rate (% a year)', 100)}
          {f('promoMonths', 'Offer lasts (months)')}{f('feePct', 'Transfer fee (%)', 100)}{f('afterPromoApr', 'Rate after the offer (%)', 100)}{f('monthlyPay', 'You pay each month')}
        </div>
      </Card>
      {r.saving === null ? <Callout tone="warn">At this monthly payment one of the options never clears the balance. Raise the payment.</Callout> : (
        <div className="grid cols-3">
          <Kpi label="Interest if you stay" value={fmtMoney(r.stay.interest, currency)} hint={`${r.stay.months} months`} />
          <Kpi label="Interest + fee if you move" value={fmtMoney(r.move.interest + r.fee, currency)} hint={`${r.move.months} months`} />
          <Kpi label={r.saving >= 0 ? 'You save' : 'You lose'} value={fmtMoney(Math.abs(r.saving), currency)} />
        </div>
      )}
    </div>
  );
}

function MergeTool() {
  const currency = useCur();
  const [debts, setDebts] = usePersisted<Debt[]>('borrow.merge.debts', [
    { name: 'Credit card', balance: 100000, aprPct: 36, minPayment: 5000 }, { name: 'Personal loan', balance: 150000, aprPct: 18, minPayment: 6000 },
  ]);
  const [rate, setRate] = usePersisted<number | null>('borrow.merge.rate', 14);
  const [years, setYears] = usePersisted<number | null>('borrow.merge.years', 3);
  const [fee, setFee] = usePersisted<number | null>('borrow.merge.fee', 1);
  const r = consolidation(debts, n(rate), n(years), n(fee));
  const set = (i: number, p: Partial<Debt>) => setDebts(debts.map((d, j) => (j === i ? { ...d, ...p } : d)));
  return (
    <div className="stack">
      <Card title="Your debts now">
        <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th className="num">Balance</th><th className="num">Interest (%)</th><th className="num">Minimum a month</th><th /></tr></thead>
          <tbody>{debts.map((d, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Debt ${i + 1} name`} value={d.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${d.name} balance`} value={d.balance} min={0} onChange={(x) => set(i, { balance: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${d.name} interest`} value={d.aprPct} min={0} max={100} onChange={(x) => set(i, { aprPct: n(x) })} /></td>
              <td><NumberField compact ariaLabel={`${d.name} minimum`} value={d.minPayment} min={0} onChange={(x) => set(i, { minPayment: n(x) })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${d.name}`} onClick={() => setDebts(debts.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setDebts([...debts, { name: `Debt ${debts.length + 1}`, balance: 0, aprPct: 0, minPayment: 0 }])}><Plus size={14} aria-hidden="true" /> Add a debt</button>
      </Card>
      <Card title="The merged loan"><div className="grid cols-3">
        <NumberField label="New interest rate (%)" value={rate} onChange={setRate} min={0} max={100} />
        <NumberField label="Years" value={years} onChange={setYears} min={1} max={30} />
        <NumberField label="Fee (% of the loan)" value={fee} onChange={setFee} min={0} max={20} />
      </div></Card>
      <div className="grid cols-4">
        <Kpi label="Pay now each month" value={fmtMoney(r.nowMonthly, currency)} />
        <Kpi label="One payment would be" value={fmtMoney(r.emi, currency)} />
        <Kpi label="Interest as you are" value={r.nowFinished ? fmtMoney(r.nowInterest, currency) : '—'} />
        <Kpi label="Interest if merged" value={fmtMoney(r.newInterest, currency)} />
      </div>
      {r.saves !== null && <Callout tone={r.saves >= 0 ? 'success' : 'warn'} title={r.saves >= 0 ? `Merging saves about ${fmtMoney(r.saves, currency)} in interest` : `Merging costs about ${fmtMoney(-r.saves, currency)} more in interest`}>
        A longer term can lower the monthly payment but raise total interest. Compare the interest figures, not only the payment.
      </Callout>}
    </div>
  );
}

type Later = { price: number; upfrontPct: number; instalments: number; feePerInstalment: number; monthsBetween: number };
function LaterTool() {
  const currency = useCur();
  const [v, setV] = usePersisted<Later>('borrow.bnpl', { price: 12000, upfrontPct: 25, instalments: 3, feePerInstalment: 100, monthsBetween: 1 });
  const r = payLater(v);
  const f = (k: keyof Later, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Buy now, pay later" subtitle="“Interest-free” plans often charge fees. This shows the real yearly rate.">
        <div className="grid cols-3">{f('price', 'Price')}{f('upfrontPct', 'Paid up front (%)')}{f('instalments', 'Number of instalments')}{f('feePerInstalment', 'Fee on each instalment')}{f('monthsBetween', 'Months between instalments')}</div>
      </Card>
      <div className="grid cols-4">
        <Kpi label="Each instalment" value={fmtMoney(r.each, currency)} /><Kpi label="You pay in total" value={fmtMoney(r.total, currency)} />
        <Kpi label="Extra over the price" value={fmtMoney(r.extra, currency)} /><Kpi label="Real yearly rate" value={`${r.aprPct.toFixed(0)}%`} />
      </div>
    </div>
  );
}

type Overdraft = { averageUsed: number; ratePct: number; daysUsed: number; monthlyFee: number; months: number };
function OverdraftTool() {
  const currency = useCur();
  const [v, setV] = usePersisted<Overdraft>('borrow.od', { averageUsed: 50000, ratePct: 18, daysUsed: 20, monthlyFee: 150, months: 12 });
  const r = overdraftCost(v);
  const f = (k: keyof Overdraft, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Overdraft cost" subtitle="Interest on the days you are overdrawn, plus any fees">
        <div className="grid cols-3">{f('averageUsed', 'Average amount overdrawn')}{f('ratePct', 'Interest a year (%)')}{f('daysUsed', 'Days overdrawn in the period')}{f('monthlyFee', 'Fee each month')}{f('months', 'Months counted')}</div>
      </Card>
      <div className="grid cols-3"><Kpi label="Interest" value={fmtMoney(r.interest, currency)} /><Kpi label="Fees" value={fmtMoney(r.fees, currency)} /><Kpi label="Total cost" value={fmtMoney(r.total, currency)} /></div>
      <p className="faint" style={{ fontSize: 12.5 }}>If you are overdrawn most months, a small personal loan at a lower rate is usually cheaper. Check it with the True cost of a loan tab.</p>
    </div>
  );
}
