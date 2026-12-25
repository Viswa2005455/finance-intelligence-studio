/** Holdings and debts in one place: what you own at prices you type, plans and returns, and every loan, card and IOU. Stays on this device. */
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney } from '../lib/format';
import { monthsLeft } from '../lib/money';
import type { Txn } from '../lib/ledger';
import { monthSummary } from '../lib/ledger';
import {
  DEBT_KINDS, KINDS, LOAN_DOCS, allocation, cardInfo, cost, coverGap, debtFreeDate, dividendsByYear, emiCalendar, emiShare, fdMaturityValue, gainPct, ifInvested,
  interestThisYear, liquidSplit, maturing, monthsCovered, owedToMe, payoffCompare, prepay, rebalance, refinance, retirementNumber, sipValue, stalePrices, total, value, xirr, yearlyFees,
  type DebtItem, type DebtKind, type Dividend, type Holding, type Kind, type Lent,
} from '../lib/portfolio';
import { useSettings } from '../lib/settings';
import { InvestExtras } from '../components/TaxInvestExtras';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';
import { bringIntoView } from '../lib/bringIntoView';

type Tab = 'own' | 'plans' | 'owe' | 'iou';
const TABS: { value: Tab; label: string }[] = [{ value: 'own', label: 'What I own' }, { value: 'plans', label: 'Plans and returns' }, { value: 'owe', label: 'What I owe' }, { value: 'iou', label: 'Lent and borrowed' }];
const today = () => localToday();
const id = () => Math.random().toString(36).slice(2, 10);
const COLORS = ['#4f6bed', '#16a34a', '#d97706', '#0891b2', '#9333ea', '#dc2626', '#64748b', '#ca8a04', '#0d9488'];
type N = number | null;

export function Holdings() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 0);
  const [tab, setTab] = usePersisted<Tab>('holdings.tab', 'own');
  const [list, setList] = usePersisted<Holding[]>('holdings.list', []);
  const [debts, setDebts] = usePersisted<DebtItem[]>('holdings.debts', []);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const t = today();
  const prevYm = (() => { const [y, m] = t.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; })();
  const last = monthSummary(txns, prevYm);
  const debtTotal = debts.reduce((a, d) => a + d.balance, 0);
  const ls = liquidSplit(list);
  return (
    <div className="page">
      <PageHeader title="Holdings and debts" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="List what you own with prices you type, and what you owe. See your mix, returns, payoff plans and money lent to friends. Nothing is fetched." />
      <div className="grid cols-4">
        <Kpi label="Holdings" value={fmt(total(list))} /><Kpi label="Debts" value={fmt(debtTotal)} /><Kpi label="Net" value={fmt(total(list) - debtTotal)} />
        <Kpi label="Months of spending covered" value={(() => { const m = monthsCovered(ls.liquid, last.spending); return m === null ? '—' : `${m}`; })()} />
      </div>
      <Tabs label="Holdings and debts" value={tab} onChange={setTab} options={TABS} />
      {tab === 'own' && <Own list={list} setList={setList} fmt={fmt} t={t} />}
      {tab === 'plans' && <Plans list={list} fmt={fmt} t={t} spend={last.spending} income={last.income} debts={debtTotal} />}
      {tab === 'owe' && <Owe debts={debts} setDebts={setDebts} fmt={fmt} t={t} income={last.income} />}
      {tab === 'iou' && <Iou fmt={fmt} t={t} />}
      {tab === 'plans' && <InvestExtras />}
      <p className="faint" style={{ fontSize: 12.5 }}>Prices, rates and returns are what you type. Projections are illustrations, not advice. Never store account numbers here, only names.</p>
    </div>
  );
}

function Own({ list, setList, fmt, t }: { list: Holding[]; setList: (l: Holding[]) => void; fmt: (n: number) => string; t: string }) {
  const [f, setF] = useState({ name: '', kind: 'fund' as Kind, units: null as N, buyPrice: null as N, price: null as N, fx: null as N, maturity: '', ratePct: null as N, nominee: '', expenseRatio: null as N });
  const [target, setTarget] = usePersisted<Partial<Record<Kind, number>>>('holdings.target', {});
  const [goal, setGoal] = usePersisted<N>('holdings.goal', 1000000);
  const patch = (hid: string, p: Partial<Holding>) => setList(list.map((h) => (h.id === hid ? { ...h, ...p } : h)));
  const valid = f.name.trim() !== '' && (f.units ?? 0) > 0 && (f.price ?? -1) >= 0 && f.price !== null;
  const add = () => {
    if (!valid) return;
    setList([...list, { id: id(), name: f.name.trim(), kind: f.kind, units: f.units!, buyPrice: f.buyPrice ?? f.price!, price: f.price!, priceDate: t, ...(f.fx ? { fx: f.fx } : {}), ...(f.maturity ? { maturity: f.maturity } : {}), ...(f.ratePct ? { ratePct: f.ratePct } : {}), ...(f.nominee.trim() ? { nominee: f.nominee.trim() } : {}), ...(f.expenseRatio ? { expenseRatio: f.expenseRatio } : {}) }]);
    setF({ ...f, name: '', units: null, buyPrice: null, price: null, fx: null, maturity: '', ratePct: null, nominee: '', expenseRatio: null });
  };
  const al = allocation(list), reb = rebalance(list, target), stale = stalePrices(list, t), mat = maturing(list, t), ls = liquidSplit(list), fees = yearlyFees(list);
  const tot = total(list);
  let acc = 0;
  return (
    <>
      {stale.length > 0 && <Callout tone="info">Prices not updated for over 30 days: {stale.map((h) => h.name).join(', ')}.</Callout>}
      {mat.length > 0 && <Callout tone="warn">Maturing soon: {mat.map((h) => `${h.name} on ${h.maturity}`).join(', ')}.</Callout>}
      <Card title="Add a holding">
        <div className="grid cols-3">
          <Field label="Name"><input className="input" aria-label="Holding name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Kind"><select className="input" aria-label="Holding kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Kind })}>{(Object.keys(KINDS) as Kind[]).map((k) => <option key={k} value={k}>{KINDS[k].label}</option>)}</select></Field>
          <NumberField label={`How many (${KINDS[f.kind].unit})`} value={f.units} min={0} onChange={(v) => setF({ ...f, units: v })} />
          <NumberField label="Price paid each" value={f.buyPrice} min={0} onChange={(v) => setF({ ...f, buyPrice: v })} />
          <NumberField label="Price now each" value={f.price} min={0} onChange={(v) => setF({ ...f, price: v })} />
          {(f.kind === 'cash' || f.kind === 'crypto' || f.kind === 'shares') && <NumberField label="Exchange rate (if not in your currency)" value={f.fx} min={0} onChange={(v) => setF({ ...f, fx: v })} />}
          {f.kind === 'fd' && <><Field label="Matures on"><input className="input" type="date" aria-label="Matures on" value={f.maturity} onChange={(e) => setF({ ...f, maturity: e.target.value })} /></Field>
            <NumberField label="Interest a year, %" value={f.ratePct} min={0} onChange={(v) => setF({ ...f, ratePct: v })} /></>}
          {f.kind === 'fund' && <NumberField label="Expense ratio, %" value={f.expenseRatio} min={0} onChange={(v) => setF({ ...f, expenseRatio: v })} />}
          <Field label="Nominee (name only)"><input className="input" aria-label="Nominee" value={f.nominee} onChange={(e) => setF({ ...f, nominee: e.target.value })} /></Field>
        </div>
        <button className="btn primary mt" disabled={!valid} onClick={add}><Plus size={14} aria-hidden="true" /> Add holding</button>
      </Card>
      {list.length > 0 && <Card title="Holdings" flush>
        <div className="table-wrap"><table className="table"><thead><tr><th>Name</th><th className="num">Value</th><th className="num">Gain</th><th>Price now</th><th /></tr></thead>
          <tbody>{list.map((h) => { const g = gainPct(h); return (
            <tr key={h.id}><td>{h.name}<div className="faint" style={{ fontSize: 12 }}>{KINDS[h.kind].label} · {h.units} {KINDS[h.kind].unit}{h.nominee ? ` · nominee ${h.nominee}` : ''}{h.maturity ? ` · matures ${h.maturity}${h.ratePct ? `, worth about ${fmt(fdMaturityValue(cost(h), h.ratePct, t, h.maturity))}` : ''}` : ''}</div></td>
              <td className="num">{fmt(value(h))}</td><td className="num">{g === null ? '—' : <Badge tone={g >= 0 ? 'pos' : 'neg'}>{g >= 0 ? '+' : ''}{g}%</Badge>}</td>
              <td><NumberField label="" compact ariaLabel={`Price now for ${h.name}`} value={h.price} min={0} onChange={(v) => v !== null && patch(h.id, { price: v, priceDate: t })} /><div className="faint" style={{ fontSize: 11 }}>as of {h.priceDate}</div></td>
              <td><button className="btn sm ghost" aria-label={`Delete holding ${h.name}`} onClick={() => setList(list.filter((x) => x.id !== h.id))}><Trash2 size={14} aria-hidden="true" /></button></td></tr>); })}</tbody></table></div>
      </Card>}
      {list.length > 0 && <div className="grid cols-2">
        <Card title="Your mix" subtitle={`Liquid ${fmt(ls.liquid)} · locked ${fmt(ls.locked)}${fees > 0 ? ` · fund fees about ${fmt(fees)} a year` : ''}`}>
          <svg viewBox="0 0 120 120" width="140" height="140" role="img" aria-label="Asset mix">
            {al.map((a, k) => { const s = acc; acc += a.pct; const r = 50, c = 2 * Math.PI * r; return <circle key={a.kind} r={r} cx={60} cy={60} fill="none" stroke={COLORS[k % COLORS.length]} strokeWidth={20} strokeDasharray={`${(a.pct / 100) * c} ${c}`} strokeDashoffset={-(s / 100) * c} transform="rotate(-90 60 60)" />; })}
          </svg>
          <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', fontSize: 14 }}>{al.map((a, k) => <li key={a.kind}><span aria-hidden="true" style={{ display: 'inline-block', width: 10, height: 10, background: COLORS[k % COLORS.length], marginRight: 6, borderRadius: 2 }} />{KINDS[a.kind].label}: {fmt(a.value)} ({a.pct}%)</li>)}</ul>
          <NumberField label="Net worth goal" value={goal} min={0} onChange={setGoal} />
          {(goal ?? 0) > 0 && <div role="progressbar" aria-label="Progress to net worth goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round((tot / goal!) * 100))} style={{ height: 8, background: 'var(--border, #e5e7eb)', borderRadius: 4, marginTop: 6 }}><div style={{ width: `${Math.min(100, (tot / goal!) * 100)}%`, height: '100%', background: '#16a34a', borderRadius: 4 }} /></div>}
        </Card>
        <Card title="Target mix and rebalancing" subtitle="Type the share you want in each kind. Moves are in money; plus means put in.">
          <div className="grid cols-3">{(Object.keys(KINDS) as Kind[]).filter((k) => al.some((a) => a.kind === k) || target[k]).concat((Object.keys(KINDS) as Kind[]).filter((k) => !al.some((a) => a.kind === k) && !target[k]).slice(0, 1)).map((k) => (
            <NumberField key={k} label={`${KINDS[k].label} %`} value={target[k] ?? null} min={0} onChange={(v) => setTarget({ ...target, [k]: v ?? undefined })} />))}</div>
          {reb.length > 0 && <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 14 }}>{reb.map((r) => <li key={r.kind}>{KINDS[r.kind].label}: {r.move > 0 ? 'add' : 'take out'} {fmt(Math.abs(r.move))}</li>)}</ul>}
        </Card>
      </div>}
    </>
  );
}

function Plans({ list, fmt, t, spend, income, debts }: { list: Holding[]; fmt: (n: number) => string; t: string; spend: number; income: number; debts: number }) {
  const [sip, setSip] = usePersisted<{ monthly: N; years: N; rate: N }>('holdings.sip', { monthly: 5000, years: 10, rate: 10 });
  const [ret, setRet] = usePersisted<{ spend: N; years: N; infl: N; swr: N }>('holdings.retire', { spend: null, years: 25, infl: 6, swr: 4 });
  const [cover, setCover] = usePersisted<N>('holdings.cover', null);
  const [flows, setFlows] = usePersisted<{ date: string; amount: number }[]>('holdings.flows', []);
  const [nf, setNf] = useState({ date: t, amount: null as N, out: false });
  const [divs, setDivs] = usePersisted<Dividend[]>('holdings.dividends', []);
  const [nd, setNd] = useState({ from: '', amount: null as N });
  const [hyp, setHyp] = useState({ monthly: null as N, years: 10 as N });
  const x = xirr([...flows, ...(list.length ? [{ date: t, amount: total(list) }] : [])]);
  const r = (ret.spend ?? 0) > 0 ? retirementNumber(ret.spend!, ret.years ?? 0, ret.infl ?? 0, ret.swr ?? 4) : null;
  const cg = coverGap(income * 12, debts, cover ?? 0);
  return (
    <>
      <div className="grid cols-2">
        <Card title="SIP: what a monthly amount could grow to" subtitle="At a steady yearly return you assume. Real returns go up and down.">
          <div className="grid cols-3">
            <NumberField label="Each month" value={sip.monthly} min={0} onChange={(v) => setSip({ ...sip, monthly: v })} />
            <NumberField label="Years" value={sip.years} min={0} onChange={(v) => setSip({ ...sip, years: v })} />
            <NumberField label="Return a year, %" value={sip.rate} min={0} onChange={(v) => setSip({ ...sip, rate: v })} />
          </div>
          {(sip.monthly ?? 0) > 0 && (sip.years ?? 0) > 0 && <p style={{ fontSize: 14 }}>You put in {fmt((sip.monthly ?? 0) * 12 * (sip.years ?? 0))}; it could become about <strong>{fmt(sipValue(sip.monthly!, sip.years!, sip.rate ?? 0))}</strong>.</p>}
        </Card>
        <Card title="Your actual return (XIRR)" subtitle="Add each amount you put in or took out with its date. Today's holdings value is added as the final amount.">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input className="input" type="date" aria-label="Cash flow date" value={nf.date} onChange={(e) => setNf({ ...nf, date: e.target.value })} style={{ maxWidth: 160 }} />
            <NumberField label="" compact ariaLabel="Cash flow amount" value={nf.amount} min={0} onChange={(v) => setNf({ ...nf, amount: v })} />
            <label className="row" style={{ gap: 6, fontSize: 13 }}><input type="checkbox" checked={nf.out} onChange={(e) => setNf({ ...nf, out: e.target.checked })} /> Taken out</label>
            <button className="btn sm" disabled={!((nf.amount ?? 0) > 0)} onClick={() => { setFlows([...flows, { date: nf.date, amount: nf.out ? nf.amount! : -nf.amount! }]); setNf({ ...nf, amount: null }); }}>Add</button>
          </div>
          {flows.length > 0 && <p style={{ fontSize: 14 }}>{flows.length} entr{flows.length === 1 ? 'y' : 'ies'}. {x === null ? 'Not enough to work out a return yet.' : <>Return about <strong>{x}% a year</strong>.</>} <button className="btn sm ghost" onClick={() => setFlows([])}>Clear</button></p>}
        </Card>
      </div>
      <div className="grid cols-2">
        <Card title="Retirement number" subtitle="Assumptions shown. Change them to see the effect.">
          <div className="grid cols-2">
            <NumberField label="Spending a year today" value={ret.spend ?? (spend > 0 ? spend * 12 : null)} min={0} onChange={(v) => setRet({ ...ret, spend: v })} />
            <NumberField label="Years to retirement" value={ret.years} min={0} onChange={(v) => setRet({ ...ret, years: v })} />
            <NumberField label="Inflation a year, %" value={ret.infl} min={0} onChange={(v) => setRet({ ...ret, infl: v })} />
            <NumberField label="Safe withdrawal a year, %" value={ret.swr} min={0} onChange={(v) => setRet({ ...ret, swr: v })} />
          </div>
          {r && r.needed !== null && <p style={{ fontSize: 14 }}>Spending then: {fmt(r.spendThen)} a year. Money needed: <strong>{fmt(r.needed)}</strong>. You have {fmt(total(list))} now.</p>}
        </Card>
        <Card title="Life cover gap" subtitle="A common rule: about 10 times yearly income plus debts. Your needs may differ.">
          <NumberField label="Life cover you have now" value={cover} min={0} onChange={setCover} />
          {income > 0 ? <p style={{ fontSize: 14 }}>Suggested cover {fmt(cg.need)}. {cg.gap > 0 ? <>Gap: <strong>{fmt(cg.gap)}</strong>.</> : 'You look covered.'}</p> : <p className="faint" style={{ fontSize: 13 }}>Log income in the Money log to see this.</p>}
        </Card>
      </div>
      <div className="grid cols-2">
        <Card title="Dividend log">
          <div className="row" style={{ gap: 6 }}>
            <input className="input" aria-label="Dividend from" placeholder="From" value={nd.from} onChange={(e) => setNd({ ...nd, from: e.target.value })} />
            <NumberField label="" compact ariaLabel="Dividend amount" value={nd.amount} min={0} onChange={(v) => setNd({ ...nd, amount: v })} />
            <button className="btn sm" disabled={!nd.from.trim() || !((nd.amount ?? 0) > 0)} onClick={() => { setDivs([...divs, { id: id(), date: t, from: nd.from.trim(), amount: nd.amount! }]); setNd({ from: '', amount: null }); }}>Add</button>
          </div>
          {divs.length > 0 && <p style={{ fontSize: 14 }}>{dividendsByYear(divs).map((d) => `${d.year}: ${fmt(d.total)}`).join(' · ')}</p>}
        </Card>
        <Card title="If you had invested it instead" subtitle="Hypothetical only: a steady 10% a year, which real markets do not give.">
          <div className="grid cols-2">
            <NumberField label="Spending a month" value={hyp.monthly} min={0} onChange={(v) => setHyp({ ...hyp, monthly: v })} />
            <NumberField label="Years" value={hyp.years} min={0} onChange={(v) => setHyp({ ...hyp, years: v })} />
          </div>
          {(hyp.monthly ?? 0) > 0 && (hyp.years ?? 0) > 0 && <p style={{ fontSize: 14 }}>Could have been about {fmt(ifInvested(hyp.monthly!, hyp.years!, 10))}.</p>}
        </Card>
      </div>
    </>
  );
}

function Owe({ debts, setDebts, fmt, t, income }: { debts: DebtItem[]; setDebts: (d: DebtItem[]) => void; fmt: (n: number) => string; t: string; income: number }) {
  const [f, setF] = useState({ name: '', kind: 'loan' as DebtKind, balance: null as N, ratePct: null as N, emi: null as N, dueDay: null as N, limit: null as N, cycleDay: null as N });
  const [extra, setExtra] = usePersisted<N>('holdings.extra', 0);
  const [pp, setPp] = useState<{ id: string; lump: N; newRate: N; fee: N } | null>(null);
  const valid = f.name.trim() !== '' && (f.balance ?? 0) > 0 && f.ratePct !== null && (f.emi ?? 0) > 0;
  const cmp = debts.length ? payoffCompare(debts, extra ?? 0) : null;
  const share = emiShare(debts, income), cal = emiCalendar(debts);
  const patch = (did: string, p: Partial<DebtItem>) => setDebts(debts.map((d) => (d.id === did ? { ...d, ...p } : d)));
  return (
    <>
      {share !== null && share > 40 && <Callout tone="warn">Your EMIs take {share}% of last month's income. Many lenders and planners treat over 40% as stretched.</Callout>}
      <Card title="Add a debt">
        <div className="grid cols-3">
          <Field label="Name"><input className="input" aria-label="Debt name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Kind"><select className="input" aria-label="Debt kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as DebtKind })}>{(Object.keys(DEBT_KINDS) as DebtKind[]).map((k) => <option key={k} value={k}>{DEBT_KINDS[k]}</option>)}</select></Field>
          <NumberField label="Owed now" value={f.balance} min={0} onChange={(v) => setF({ ...f, balance: v })} />
          <NumberField label="Interest a year, %" value={f.ratePct} min={0} onChange={(v) => setF({ ...f, ratePct: v })} />
          <NumberField label="Monthly payment (EMI or minimum)" value={f.emi} min={0} onChange={(v) => setF({ ...f, emi: v })} />
          <NumberField label="Due day of the month" value={f.dueDay} min={1} onChange={(v) => setF({ ...f, dueDay: v })} />
          {f.kind === 'card' && <><NumberField label="Card limit" value={f.limit} min={0} onChange={(v) => setF({ ...f, limit: v })} />
            <NumberField label="Statement day" value={f.cycleDay} min={1} onChange={(v) => setF({ ...f, cycleDay: v })} /></>}
        </div>
        <button className="btn primary mt" disabled={!valid} onClick={() => { setDebts([...debts, { id: id(), name: f.name.trim(), kind: f.kind, balance: f.balance!, ratePct: f.ratePct!, emi: f.emi!, ...(f.dueDay ? { dueDay: Math.min(31, Math.round(f.dueDay)) } : {}), ...(f.limit ? { limit: f.limit } : {}), ...(f.cycleDay ? { cycleDay: Math.min(28, Math.round(f.cycleDay)) } : {}) }]); setF({ ...f, name: '', balance: null, ratePct: null, emi: null, dueDay: null, limit: null, cycleDay: null }); }}><Plus size={14} aria-hidden="true" /> Add debt</button>
      </Card>
      {debts.length > 0 && <Card title="Debts" flush subtitle={`About ${fmt(interestThisYear(debts))} interest a year at today's balances (an upper estimate).`}>
        <div className="table-wrap"><table className="table"><thead><tr><th>Debt</th><th className="num">Owed</th><th className="num">Rate</th><th className="num">Monthly</th><th /></tr></thead>
          <tbody>{debts.map((d) => { const ci = d.kind === 'card' && d.limit && d.cycleDay ? cardInfo(d.balance, d.limit, d.cycleDay, 20, t) : null; return (
            <tr key={d.id}><td>{d.name}<div className="faint" style={{ fontSize: 12 }}>{DEBT_KINDS[d.kind]}{d.dueDay ? ` · due on the ${d.dueDay}` : ''}{ci ? ` · ${ci.utilPct}% of limit used · buy today, pay by ${ci.due} (${ci.freeDays} days)` : ''}</div>
              <details style={{ fontSize: 12 }}><summary>Papers</summary>{LOAN_DOCS.map((doc) => <label key={doc} className="row" style={{ gap: 6 }}><input type="checkbox" checked={(d.docs ?? []).includes(doc)} onChange={(e) => patch(d.id, { docs: e.target.checked ? [...(d.docs ?? []), doc] : (d.docs ?? []).filter((x) => x !== doc) })} /> {doc}</label>)}</details></td>
              <td className="num"><NumberField label="" compact ariaLabel={`Owed now on ${d.name}`} value={d.balance} min={0} onChange={(v) => v !== null && patch(d.id, { balance: v })} /></td>
              <td className="num">{d.ratePct}%</td><td className="num">{fmt(d.emi)}</td>
              <td className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                <button className="btn sm" aria-label={`Prepay or refinance ${d.name}`} onClick={() => setPp({ id: d.id, lump: null, newRate: null, fee: 1 })}>What if</button>
                <button className="btn sm ghost" aria-label={`Delete debt ${d.name}`} onClick={() => setDebts(debts.filter((x) => x.id !== d.id))}><Trash2 size={14} aria-hidden="true" /></button></td></tr>); })}</tbody></table></div>
      </Card>}
      {pp && (() => { const d = debts.find((x) => x.id === pp.id); if (!d) return null; const p = (pp.lump ?? 0) > 0 ? prepay(d.balance, d.ratePct, d.emi, pp.lump!) : null; const left = monthsLeft(d.balance, d.ratePct, d.emi); const months = Number.isFinite(left) ? Math.max(1, left) : 0; const rf = months > 0 && (pp.newRate ?? -1) >= 0 && pp.newRate !== null ? refinance(d.balance, d.ratePct, pp.newRate, months, pp.fee ?? 0) : null; return (
        <div key={d.id} ref={bringIntoView}><Card title={`What if: ${d.name}`} actions={<button className="btn sm ghost" onClick={() => setPp(null)}>Close</button>}>
          <div className="grid cols-3">
            <NumberField label="Pay a lump sum now" value={pp.lump} min={0} onChange={(v) => setPp({ ...pp, lump: v })} />
            <NumberField label="New lender's rate, %" value={pp.newRate} min={0} onChange={(v) => setPp({ ...pp, newRate: v })} />
            <NumberField label="Switching fee, % of balance" value={pp.fee} min={0} onChange={(v) => setPp({ ...pp, fee: v })} />
          </div>
          {pp.lump !== null && (p ? <p style={{ fontSize: 14 }}>Paying {fmt(pp.lump!)} now finishes {p.monthsSaved} months sooner and saves about <strong>{fmt(p.interestSaved)}</strong> interest.</p> : <p style={{ fontSize: 14 }}>The monthly payment does not cover the interest, so this loan never finishes as it is.</p>)}
          {rf && <p style={{ fontSize: 14 }}>Over about {Math.ceil(months - 1e-9)} months: EMI {fmt(rf.oldEmi)} now vs {fmt(rf.newEmi)}. {rf.saving > 0 ? <>Switching saves about <strong>{fmt(rf.saving)}</strong> after the fee.</> : `Switching costs about ${fmt(-rf.saving)} more after the fee.`}</p>}
        </Card></div>); })()}
      {cmp && <div className="grid cols-2">
        <Card title="Payoff plan" subtitle="Pay every minimum, put the extra on one debt at a time.">
          <NumberField label="Extra each month" value={extra} min={0} onChange={setExtra} />
          {(['avalanche', 'snowball'] as const).map((m) => { const r = cmp[m]; return (
            <p key={m} style={{ fontSize: 14, margin: '6px 0' }}><strong>{m === 'avalanche' ? 'Highest rate first' : 'Smallest balance first'}:</strong> {r.finished ? <>debt-free by <strong>{debtFreeDate(t, r.months)}</strong> ({r.months} months), interest {fmt(r.totalInterest)}. Order: {r.order.map((o) => o.name).join(' → ')}.</> : 'payments do not cover the interest; this does not finish.'}</p>); })}
        </Card>
        <Card title="EMI calendar" subtitle={share !== null ? `EMIs are ${share}% of last month's income.` : 'Log income to see the share of income.'}>
          {cal.length === 0 ? <p className="faint" style={{ margin: 0 }}>Add due days to see the calendar.</p> : <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{cal.map((c) => <li key={c.name}>On the {c.day}: {c.name} {fmt(c.emi)}</li>)}</ul>}
        </Card>
      </div>}
    </>
  );
}

function Iou({ fmt, t }: { fmt: (n: number) => string; t: string }) {
  const [lent, setLent] = usePersisted<Lent[]>('holdings.lent', []);
  const [f, setF] = useState({ person: '', amount: null as N, note: '' });
  const [back, setBack] = useState<{ id: string; amount: N } | null>(null);
  const open = owedToMe(lent);
  return (
    <div className="grid cols-2">
      <Card title="Money I lent" subtitle="Who owes you, and how much has come back. Borrowing from a friend goes in What I owe.">
        <div className="grid cols-3">
          <Field label="Person"><input className="input" aria-label="Lent to" value={f.person} onChange={(e) => setF({ ...f, person: e.target.value })} /></Field>
          <NumberField label="Amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />
          <Field label="Note"><input className="input" aria-label="Lent note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        </div>
        <button className="btn primary mt" disabled={!f.person.trim() || !((f.amount ?? 0) > 0)} onClick={() => { setLent([...lent, { id: id(), person: f.person.trim(), amount: f.amount!, date: t, back: 0, note: f.note.trim() }]); setF({ person: '', amount: null, note: '' }); }}><Plus size={14} aria-hidden="true" /> Add</button>
      </Card>
      <Card title="Still to come back" subtitle={open.length ? `${fmt(open.reduce((a, l) => a + l.left, 0))} in all` : undefined}>
        {open.length === 0 ? <p className="faint" style={{ margin: 0 }}>Nobody owes you anything here.</p> : <ul style={{ margin: 0, paddingLeft: 0, listStyle: 'none', fontSize: 14 }}>{open.map((l) => (
          <li key={l.id} className="row" style={{ gap: 6, padding: '4px 0', flexWrap: 'wrap', alignItems: 'center' }}><span style={{ flex: 1 }}>{l.person}: {fmt(l.left)} left of {fmt(l.amount)} (since {l.date}){l.note ? ` · ${l.note}` : ''}</span>
            {back?.id === l.id ? <><NumberField label="" compact ariaLabel={`Amount back from ${l.person}`} value={back.amount} min={0} onChange={(v) => setBack({ id: l.id, amount: v })} /><button className="btn sm primary" disabled={!((back.amount ?? 0) > 0)} onClick={() => { setLent(lent.map((x) => (x.id === l.id ? { ...x, back: Math.min(x.amount, x.back + back.amount!) } : x))); setBack(null); }}>Save</button></>
              : <button className="btn sm" aria-label={`Record money back from ${l.person}`} onClick={() => setBack({ id: l.id, amount: l.left })}>Got some back</button>}
            <button className="btn sm ghost" aria-label={`Copy reminder for ${l.person}`} onClick={() => void navigator.clipboard?.writeText(`Hi ${l.person}, just a gentle reminder about the ${fmt(l.left)} from ${l.date}. No rush, whenever you can. Thanks!`)}>Copy reminder</button></li>))}</ul>}
      </Card>
    </div>
  );
}
