import { useState } from 'react';
import { Callout, Card, Field, Kpi, NumberField } from './ui';
import { fmtMoney } from '../lib/format';
import type { Item, Sale } from '../lib/shop';
import { advanceBalances, cashToCollect, deadStock, expiring, festivalPlan, monthPnl, monthlyRecovery, nextStatus, tagSheetHtml, type Advance, type Delivery, type Drawing, type Expiry, type ShopExpense, type SoldLog } from '../lib/shopPlus';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();
const uid = () => Math.random().toString(36).slice(2, 9);

/** Expiry, dead stock, deliveries, staff advances, a simple monthly profit with owner drawings kept apart, festival stock and price tags. */
export function ShopPlus({ shop }: { shop: string }) {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const t = today(); const ym = t.slice(0, 7);
  const [items] = usePersisted<Item[]>('shop.items', []);
  const [sales] = usePersisted<Sale[]>('shop.sales', []);
  const [exp, setExp] = usePersisted<Expiry[]>('shop.expiry', []);
  const [sold, setSold] = usePersisted<SoldLog[]>('shop.soldlog', []);
  const [dels, setDels] = usePersisted<Delivery[]>('shop.deliveries', []);
  const [adv, setAdv] = usePersisted<Advance[]>('shop.advances', []);
  const [exs, setExs] = usePersisted<ShopExpense[]>('shop.expenses', []);
  const [draw, setDraw] = usePersisted<Drawing[]>('shop.drawings', []);
  const [cogs, setCogs] = usePersisted<number | null>('shop.cogs', null);
  const [fest, setFest] = usePersisted('shop.festival', { last: 100000, growth: 10, cost: 70 });
  const [a, setA] = useState({ item: '', date: '', qty: null as number | null });
  const [soldItem, setSoldItem] = useState('');
  const [d, setD] = useState({ customer: '', address: '', amount: null as number | null });
  const [ad, setAd] = useState({ who: '', amount: null as number | null });
  const [ex, setEx] = useState({ what: '', amount: null as number | null });
  const [dr, setDr] = useState<number | null>(null);
  const pnl = monthPnl(sales, exs, draw, ym, cogs ?? 0);
  const fp = festivalPlan(fest.last, fest.growth, fest.cost);
  const num = (k: keyof typeof fest) => (v: number | null) => setFest({ ...fest, [k]: v ?? 0 });
  const printTags = () => { const w = window.open('', '_blank'); if (w) { w.document.write(tagSheetHtml(shop || 'My shop', items, fmt)); w.document.close(); w.print(); } };

  return (
    <div className="grid" style={{ gap: 16 }}>
      <Card title="Expiry dates" subtitle="Things that go bad. Shows what runs out in the next 30 days.">
        <div className="grid cols-2">
          <Field label="Item"><input className="input" aria-label="Expiry item" value={a.item} onChange={(e) => setA({ ...a, item: e.target.value })} /></Field>
          <Field label="Expires on"><input className="input" type="date" aria-label="Expiry date" value={a.date} onChange={(e) => setA({ ...a, date: e.target.value })} /></Field>
          <NumberField label="Quantity" value={a.qty} min={0} onChange={(v) => setA({ ...a, qty: v })} />
        </div>
        <button className="btn" onClick={() => { if (a.item.trim() && a.date) { setExp([...exp, { id: uid(), item: a.item.trim(), date: a.date, qty: a.qty ?? 0 }]); setA({ item: '', date: '', qty: null }); } }}>Add expiry</button>
        <ul>{expiring(exp, t).map((e) => <li key={e.id}>{e.item} ({e.qty}): {e.days < 0 ? `expired ${-e.days} days ago` : `${e.days} days left`} <button className="btn sm ghost" aria-label={`Remove ${e.item} expiry`} onClick={() => setExp(exp.filter((x) => x.id !== e.id))}>Remove</button></li>)}</ul>
      </Card>
      <Card title="Dead stock" subtitle="Stock not sold for 90 days. Tell it each time you sell something so it can tell.">
        <div className="row" style={{ gap: 8 }}>
          <select className="input" aria-label="Item sold" value={soldItem} onChange={(e) => setSoldItem(e.target.value)}><option value="">Choose item sold</option>{items.map((i) => <option key={i.id} value={i.name}>{i.name}</option>)}</select>
          <button className="btn" onClick={() => { if (soldItem) setSold([...sold, { id: uid(), item: soldItem, date: t }]); }}>Record a sale</button>
        </div>
        {items.length === 0 ? <p className="faint">Add items in the Stock tab first.</p> : <ul>{deadStock(items, sold, t).map((x) => <li key={x.item.id}>{x.item.name}: {x.idleDays === null ? 'no sale recorded' : `${x.idleDays} days idle`}, {fmt(x.tiedUp)} tied up</li>)}</ul>}
      </Card>
      <Card title="Home deliveries" subtitle="Cash to collect from delivery boys.">
        <div className="grid cols-2">
          <Field label="Customer"><input className="input" aria-label="Delivery customer" value={d.customer} onChange={(e) => setD({ ...d, customer: e.target.value })} /></Field>
          <NumberField label="Cash to collect" value={d.amount} min={0} onChange={(v) => setD({ ...d, amount: v })} />
        </div>
        <button className="btn" onClick={() => { if (d.customer.trim()) { setDels([...dels, { id: uid(), customer: d.customer.trim(), address: d.address, amount: d.amount ?? 0, status: 'out' }]); setD({ customer: '', address: '', amount: null }); } }}>Add delivery</button>
        <Kpi label="Still to collect" value={fmt(cashToCollect(dels))} />
        <ul>{dels.map((x) => <li key={x.id}>{x.customer}: {fmt(x.amount)} ({x.status}) {x.status !== 'collected' && <button className="btn sm" aria-label={`Move delivery for ${x.customer} on`} onClick={() => setDels(dels.map((y) => (y.id === x.id ? { ...y, status: nextStatus(y.status) } : y)))}>{x.status === 'out' ? 'Delivered' : 'Cash collected'}</button>} <button className="btn sm ghost" aria-label={`Remove delivery for ${x.customer}`} onClick={() => setDels(dels.filter((y) => y.id !== x.id))}>Remove</button></li>)}</ul>
      </Card>
      <Card title="Staff advances" subtitle="Money given in advance and what is still to be recovered.">
        <div className="grid cols-2"><Field label="Who"><input className="input" aria-label="Advance to" value={ad.who} onChange={(e) => setAd({ ...ad, who: e.target.value })} /></Field><NumberField label="Advance amount" value={ad.amount} min={0} onChange={(v) => setAd({ ...ad, amount: v })} /></div>
        <button className="btn" onClick={() => { if (ad.who.trim() && ad.amount) { setAdv([...adv, { id: uid(), who: ad.who.trim(), date: t, amount: ad.amount, recovered: 0 }]); setAd({ who: '', amount: null }); } }}>Add advance</button>
        <ul>{advanceBalances(adv).map((x) => <li key={x.who}>{x.who}: {fmt(x.left)} left. Over 3 months that is {fmt(monthlyRecovery(x.left, 3))} a month. <button className="btn sm" aria-label={`Mark ${x.who} advance recovered`} onClick={() => setAdv(adv.map((y) => (y.who === x.who ? { ...y, recovered: y.amount } : y)))}>Recovered</button></li>)}</ul>
      </Card>
      <Card title="This month's profit" subtitle={`Sales from your Sales tab for ${ym}. Owner drawings are kept apart from profit.`}>
        <NumberField label="Cost of the goods you sold this month" value={cogs} min={0} onChange={setCogs} />
        <div className="grid cols-2"><Field label="Expense"><input className="input" aria-label="Shop expense" value={ex.what} onChange={(e) => setEx({ ...ex, what: e.target.value })} /></Field><NumberField label="Expense amount" value={ex.amount} min={0} onChange={(v) => setEx({ ...ex, amount: v })} /></div>
        <button className="btn" onClick={() => { if (ex.what.trim() && ex.amount) { setExs([...exs, { id: uid(), date: t, what: ex.what.trim(), amount: ex.amount }]); setEx({ what: '', amount: null }); } }}>Add expense</button>
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}><NumberField label="Owner took out" value={dr} min={0} onChange={setDr} /><button className="btn" onClick={() => { if (dr) { setDraw([...draw, { id: uid(), date: t, amount: dr }]); setDr(null); } }}>Add drawing</button></div>
        {(exs.some((x) => x.date.startsWith(ym)) || draw.some((x) => x.date.startsWith(ym))) && <ul>
          {exs.filter((x) => x.date.startsWith(ym)).map((x) => <li key={x.id}>{x.date}: {x.what}, {fmt(x.amount)} <button className="btn sm ghost" aria-label={`Remove expense ${x.what}`} onClick={() => setExs(exs.filter((y) => y.id !== x.id))}>Remove</button></li>)}
          {draw.filter((x) => x.date.startsWith(ym)).map((x) => <li key={x.id}>{x.date}: owner took out {fmt(x.amount)} <button className="btn sm ghost" aria-label={`Remove drawing of ${fmt(x.amount)}`} onClick={() => setDraw(draw.filter((y) => y.id !== x.id))}>Remove</button></li>)}
        </ul>}
        <div className="grid cols-2 mt"><Kpi label="Sales" value={fmt(pnl.revenue)} /><Kpi label="Expenses" value={fmt(pnl.expenses)} /><Kpi label="Profit" value={fmt(pnl.profit)} /><Kpi label="Owner took out" value={fmt(pnl.drawn)} /><Kpi label="Left in the business" value={fmt(pnl.leftInBusiness)} /></div>
        {pnl.overdrawn && <Callout tone="warn">You took out more than the profit this month. That money came from the shop's own funds.</Callout>}
      </Card>
      <Card title="Festival stock planner" subtitle="From last year's sales in the same festival month.">
        <div className="grid cols-2"><NumberField label="Last year's sales that month" value={fest.last} min={0} onChange={num('last')} /><NumberField label="Expected growth (%)" value={fest.growth} onChange={num('growth')} /><NumberField label="Cost share of sales (%)" value={fest.cost} min={0} onChange={num('cost')} /></div>
        <div className="grid cols-2 mt"><Kpi label="Expected sales" value={fmt(fp.expected)} /><Kpi label="Stock to buy, about" value={fmt(fp.stockBudget)} /></div>
      </Card>
      <Card title="Price tags" subtitle="Prints a sheet of tags from your stock list.">
        <button className="btn" disabled={items.length === 0} onClick={printTags}>Print price tags ({items.length})</button>
      </Card>
    </div>
  );
}
