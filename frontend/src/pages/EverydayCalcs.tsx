/** Everyday calculators and "what if" planning: growth, deposits, shopping, bill splitting, runway and safe-to-spend. Estimates only. */
import { Callout, Card, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { useSettings } from '../lib/settings';
import { fmtMoney } from '../lib/format';
import { cashCalendar, dailyAllowance, discountedPrice, fiftyThirtyTwenty, rollover, zeroBased, doubling, fdMaturity, fuelCost, gratuity, habitCost, lumpSum, markup, monthEndSpend, monthsToGoal, percentChange, rdMaturity, realValue, runwayMonths, safeToSpend, sinkingPlan, sipStepUp, splitBill, unitPrice, whatIf } from '../lib/calcMore';
import { rupeesInWords } from '../lib/entryTools';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'grow' | 'shop' | 'plan' | 'budget';
const TABS: { value: Tab; label: string }[] = [{ value: 'grow', label: 'Growth and deposits' }, { value: 'shop', label: 'Shopping and splitting' }, { value: 'plan', label: 'Plan and what if' }, { value: 'budget', label: 'Budget methods' }];

export function EverydayCalcs() {
  const { settings } = useSettings();
  const cur = settings.currency;
  const m = (v: number) => fmtMoney(v, cur, 2);
  const [tab, setTab] = usePersisted<Tab>('calcs.tab', 'grow');
  const [v, setV] = usePersisted<Record<string, number>>('calcs.values', { sip: 5000, ret: 10, yrs: 10, step: 5, lump: 100000, infl: 6, fd: 100000, fdRate: 7, fdYrs: 3, rd: 5000, rdRate: 6.5, rdMonths: 24, ten: 50000, svc: 5, last: 40000, price: 1000, disc: 15, cost: 80, margin: 20, b1p: 50, b1q: 250, b2p: 180, b2q: 1000, bill: 1200, ppl: 4, tip: 10, per: 20, km: 100, kmpl: 15, fuel: 100, save: 60000, mcost: 20000, bal: 12000, due: 4000, days: 10, spent: 9000, day: 12, dim: 30, inc: 50000, cst: 40000, sv: 0, chInc: 0, chCost: 5000, mo: 6, tgt: 100000, got: 20000, pm: 5000, yearly: 24000, passed: 4, pay: 50000, needs: 28000, wants: 14000, plan1: 30000, plan2: 15000, bud: 5000, sp: 3200, carry: 400, lim: 3000, spc: 1200, dl: 9 });
  const set = (k: string) => (x: number | null) => setV({ ...v, [k]: x ?? 0 });
  const f = (k: string, label: string, min = 0) => <NumberField label={label} value={v[k] ?? 0} onChange={set(k)} min={min} />;

  const sip = sipStepUp(v.sip, v.ret, v.yrs, v.step), lump = lumpSum(v.lump, v.ret, v.yrs), dbl = doubling(v.ret);
  const bills = unitPrice([{ name: 'Pack 1', price: v.b1p, qty: v.b1q }, { name: 'Pack 2', price: v.b2p, qty: v.b2q }]);
  const split = splitBill(v.bill, v.ppl, v.tip), habit = habitCost(v.per, 365, v.ret), safe = safeToSpend(v.bal, v.due, v.days);
  const wi = whatIf({ income: v.inc, costs: v.cst, savings: v.sv }, { income: v.chInc, costs: v.chCost }, v.mo), sink = sinkingPlan(v.yearly, v.passed);
  const cal = cashCalendar(v.bal, [{ day: 5, amount: -v.due, label: 'bills' }], 30);
  return (
    <div className="page">
      <PageHeader title="Everyday calculators" subtitle="Quick sums for growth, deposits, shopping, splitting a bill and planning. Numbers stay on this device. These are estimates, not advice." />
      <Callout tone="info">Returns here are the numbers you type, not promises. Real returns vary, and past results do not guarantee the future.</Callout>
      <Tabs label="Calculator groups" value={tab} onChange={setTab} options={TABS} />
      {tab === 'grow' && <>
        <Card title="Monthly saving (SIP) and a lump sum" subtitle="Yearly return and step-up are assumptions you choose.">
          <div className="grid cols-4">{f('sip', 'Monthly amount')}{f('ret', 'Yearly return %')}{f('yrs', 'Years')}{f('step', 'Raise each year %')}</div>
          <div className="grid cols-4 mt"><Kpi label="You put in" value={m(sip.invested)} /><Kpi label="Value after" value={m(sip.value)} hint={`Gain ${m(sip.gain)}`} /><Kpi label="Lump sum same years" value={m(lump)} hint={`Of ${m(v.lump)}`} /><Kpi label="Lump sum in today's money" value={m(realValue(lump, v.infl, v.yrs))} hint={`At ${v.infl}% inflation`} /></div>
          <div className="grid cols-4 mt">{f('lump', 'Lump sum')}{f('infl', 'Inflation %')}</div>
          {dbl && <p className="faint">At {v.ret}% a year, money doubles in about {dbl.exact} years (rule of 72 says {dbl.rule72}).</p>}
        </Card>
        <Card title="Fixed and recurring deposits" subtitle="Quarterly compounding, the usual bank method. Your bank's exact figure can differ slightly.">
          <div className="grid cols-4">{f('fd', 'FD amount')}{f('fdRate', 'FD rate %')}{f('fdYrs', 'FD years')}<Kpi label="FD maturity" value={m(fdMaturity(v.fd, v.fdRate, v.fdYrs))} /></div>
          <div className="grid cols-4 mt">{f('rd', 'RD monthly')}{f('rdRate', 'RD rate %')}{f('rdMonths', 'RD months')}<Kpi label="RD maturity" value={m(rdMaturity(v.rd, v.rdRate, v.rdMonths))} /></div>
        </Card>
        <Card title="Gratuity estimate" subtitle="For jobs under the Payment of Gratuity Act: last basic plus DA x 15/26 x completed years (more than six extra months counts as one), capped at ₹20 lakh. Usually needs five years of service.">
          <div className="grid cols-4">{f('last', 'Last basic + DA a month')}{f('svc', 'Years served')}<Kpi label="Estimate" value={m(gratuity(v.last, v.svc))} /></div>
        </Card>
      </>}
      {tab === 'shop' && <>
        <Card title="Price, discount and margin">
          <div className="grid cols-4">{f('price', 'Price')}{f('disc', 'Discount %')}<Kpi label="Pay" value={m(discountedPrice(v.price, v.disc))} />{f('cost', 'Your cost')}</div>
          <div className="grid cols-4 mt">{f('margin', 'Margin you want %')}<Kpi label="Selling price" value={markup(v.cost, v.margin) === null ? 'Not possible' : m(markup(v.cost, v.margin)!)} /><Kpi label="Change vs the first price" value={`${percentChange(v.price, discountedPrice(v.price, v.disc)) ?? 0}%`} /></div>
        </Card>
        <Card title="Which pack is cheaper?">
          <div className="grid cols-4">{f('b1p', 'Pack 1 price')}{f('b1q', 'Pack 1 quantity')}{f('b2p', 'Pack 2 price')}{f('b2q', 'Pack 2 quantity')}</div>
          <p className="mt">{bills.ranked.length > 1 ? <><strong>{bills.ranked[0].name}</strong> is cheaper by {bills.saving.toFixed(2)} per unit.</> : 'Enter a quantity for both packs.'}</p>
        </Card>
        <Card title="Split a bill">
          <div className="grid cols-4">{f('bill', 'Bill')}{f('ppl', 'People', 1)}{f('tip', 'Tip %')}</div>
          {split && <p className="mt">Each pays <strong>{m(split.each)}</strong>; the last person pays {m(split.last)}. Total {m(split.total)}. <span className="faint">In words: {rupeesInWords(split.total)}.</span></p>}
        </Card>
        <Card title="What a small habit costs" subtitle="Per day, over a year and ten years, with the yearly return above.">
          <div className="grid cols-4">{f('per', 'Per day')}<Kpi label="A year" value={m(habit.yearly)} /><Kpi label="Ten years" value={m(habit.tenYears)} /><Kpi label="Ten years if saved" value={m(habit.tenYearsInvested)} /></div>
        </Card>
        <Card title="Trip fuel cost">
          <div className="grid cols-4">{f('km', 'Distance km')}{f('kmpl', 'Km per litre')}{f('fuel', 'Price per litre')}<Kpi label="Fuel cost" value={fuelCost(v.km, v.kmpl, v.fuel) === null ? '-' : m(fuelCost(v.km, v.kmpl, v.fuel)!)} /></div>
        </Card>
      </>}
      {tab === 'budget' && <>
        <Card title="50 / 30 / 20 check" subtitle="A rough guide: about half for needs, 30% for wants, 20% for saving. Your life may need a different split.">
          <div className="grid cols-4">{f('pay', 'Take-home pay')}{f('needs', 'Needs (rent, food, bills)')}{f('wants', 'Wants')}</div>
          {(() => { const r = fiftyThirtyTwenty(v.pay, v.needs, v.wants); return r ? <div className="grid cols-3 mt"><Kpi label="Needs" value={`${r.pct.needs}%`} hint={`Guide 50% = ${m(r.target.needs)}`} /><Kpi label="Wants" value={`${r.pct.wants}%`} hint={`Guide 30% = ${m(r.target.wants)}`} /><Kpi label="Saving" value={`${r.pct.saving}%`} hint={`Guide 20% = ${m(r.target.saving)}`} /></div> : null; })()}
        </Card>
        <Card title="Zero-based plan" subtitle="Give every rupee of income a job.">
          <div className="grid cols-4">{f('plan1', 'Planned: needs')}{f('plan2', 'Planned: wants and saving')}<Kpi label={zeroBased(v.pay, [v.plan1, v.plan2]).status === 'balanced' ? 'Every rupee has a job' : zeroBased(v.pay, [v.plan1, v.plan2]).status === 'unassigned' ? 'Still to assign' : 'Planned more than income'} value={m(Math.abs(zeroBased(v.pay, [v.plan1, v.plan2]).left))} /></div>
        </Card>
        <Card title="Carry unspent budget to next month">
          <div className="grid cols-4">{f('bud', 'Budget')}{f('sp', 'Spent')}{f('carry', 'Carried in')}<Kpi label="Carry to next month" value={m(rollover(v.bud, v.sp, v.carry).nextCarry)} hint={`Left now ${m(rollover(v.bud, v.sp, v.carry).left)}`} /></div>
        </Card>
        <Card title="Daily allowance for one category">
          <div className="grid cols-4">{f('lim', 'Category limit')}{f('spc', 'Spent so far')}{f('dl', 'Days left', 1)}<Kpi label="Per day" value={m(dailyAllowance(v.lim, v.spc, v.dl))} /></div>
        </Card>
      </>}
      {tab === 'plan' && <>
        <Card title="How long can savings last?">
          <div className="grid cols-4">{f('save', 'Savings')}{f('mcost', 'Monthly costs')}<Kpi label="Runway" value={runwayMonths(v.save, v.mcost) === null ? '-' : `${runwayMonths(v.save, v.mcost)} months`} /></div>
        </Card>
        <Card title="Safe to spend today" subtitle="Balance after bills still to pay, spread over the days left.">
          <div className="grid cols-4">{f('bal', 'Balance now', -1e9)}{f('due', 'Bills still to pay')}{f('days', 'Days left', 1)}<Kpi label="Per day" value={m(safe.perDay)} delta={safe.short ? 'Bills are more than your balance' : undefined} deltaTone={safe.short ? 'neg' : 'muted'} /></div>
          <p className="faint mt">Cash calendar: your lowest balance in the next 30 days is {m(cal.lowest)}{cal.firstNegative ? `, going below zero on day ${cal.firstNegative}` : ''}.</p>
        </Card>
        <Card title="Where is the month heading?">
          <div className="grid cols-4">{f('spent', 'Spent so far')}{f('day', 'Day of month', 1)}{f('dim', 'Days in month', 1)}<Kpi label="Month-end guess" value={monthEndSpend(v.spent, v.day, v.dim) === null ? '-' : m(monthEndSpend(v.spent, v.day, v.dim)!)} /></div>
        </Card>
        <Card title="What if my income or costs change?" subtitle="Enter a change (use a negative number for a drop).">
          <div className="grid cols-4">{f('inc', 'Income a month')}{f('cst', 'Costs a month')}{f('sv', 'Savings now')}{f('mo', 'Months', 1)}</div>
          <div className="grid cols-4 mt">{f('chInc', 'Income change', -1e9)}{f('chCost', 'Cost change', -1e9)}<Kpi label="Savings, no change" value={m(wi.now)} /><Kpi label="Savings, with change" value={m(wi.then)} delta={wi.runsOut ? 'Runs out' : undefined} deltaTone={wi.runsOut ? 'neg' : 'muted'} /></div>
        </Card>
        <Card title="Goal and yearly cost">
          <div className="grid cols-4">{f('tgt', 'Goal')}{f('got', 'Saved so far')}{f('pm', 'Saving a month')}<Kpi label="Months to go" value={monthsToGoal(v.tgt, v.got, v.pm) === null ? '-' : String(monthsToGoal(v.tgt, v.got, v.pm))} /></div>
          <div className="grid cols-4 mt">{f('yearly', 'Yearly cost')}{f('passed', 'Months passed', 0)}<Kpi label="Set aside a month" value={m(sink.monthly)} /><Kpi label="Should have by now" value={m(sink.shouldHave)} /></div>
        </Card>
      </>}
    </div>
  );
}
