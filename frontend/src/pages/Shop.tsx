/** A small shop's books on this device: daily sales and cash drawer, stock, credit book, supplier bills, prices and discounts, salary slips and a health score. */
import { Copy, MessageCircle, Printer, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney } from '../lib/format';
import {
  bestWeekday, dayTotal, discountImpact, drawerCheck, expectedCash, lowStock, margin, owing, paySlip, priceListText, productProfit, salesByMonth, sell, shopHealth, stockValue,
  supplierDue, udhaarBalances, udhaarReminder, udhaarTotal, yearOnYear, type Item, type Sale, type SupplierBill, type Udhaar,
} from '../lib/shop';
import { useSettings } from '../lib/settings';
import { ShopPlus } from '../components/ShopPlus';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

type Tab = 'sales' | 'stock' | 'credit' | 'suppliers' | 'prices' | 'staff' | 'more';
const TABS: { value: Tab; label: string }[] = [{ value: 'sales', label: 'Sales and cash' }, { value: 'stock', label: 'Stock' }, { value: 'credit', label: 'Credit book' }, { value: 'suppliers', label: 'Supplier bills' }, { value: 'prices', label: 'Prices and profit' }, { value: 'staff', label: 'Staff and health' }, { value: 'more', label: 'More shop tools' }];
const today = () => localToday();
const id = () => Math.random().toString(36).slice(2, 9);
type N = number | null;

export function Shop() {
  const [tab, setTab] = usePersisted<Tab>('shop.tab', 'sales');
  const [name, setName] = usePersisted<string>('shop.name', '');
  return (
    <div className="page">
      <PageHeader title="Shop book" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Daily sales, cash drawer, stock, who owes you, what you owe suppliers, prices and salaries for a small shop. Nothing leaves this device." />
      <Field label="Shop name (used on price lists and reminders)"><input className="input" aria-label="Shop name" value={name} onChange={(e) => setName(e.target.value)} style={{ maxWidth: 320 }} /></Field>
      <Tabs label="Shop sections" value={tab} onChange={setTab} options={TABS} />
      {tab === 'sales' && <Sales />}
      {tab === 'stock' && <Stock />}
      {tab === 'credit' && <Credit shop={name} />}
      {tab === 'suppliers' && <Suppliers />}
      {tab === 'prices' && <Prices shop={name} />}
      {tab === 'staff' && <Staff />}
      {tab === 'more' && <ShopPlus shop={name} />}
    </div>
  );
}

function useMoney() { const cur = useSettings().settings.currency; return (n: number) => fmtMoney(n, cur, 0); }

function Sales() {
  const fmt = useMoney();
  const [sales, setSales] = usePersisted<Sale[]>('shop.sales', []);
  const [d, setD] = useState<{ date: string; cash: N; upi: N; card: N; credit: N }>({ date: today(), cash: null, upi: null, card: null, credit: null });
  const [dr, setDr] = usePersisted<{ opening: N; collected: N; paidOut: N; counted: N }>('shop.drawer', { opening: null, collected: null, paidOut: null, counted: null });
  const todaySale = sales.find((s) => s.date === d.date);
  const save = () => {
    const s: Sale = { date: d.date, cash: d.cash ?? 0, upi: d.upi ?? 0, card: d.card ?? 0, credit: d.credit ?? 0 };
    if (dayTotal(s) <= 0) return;
    setSales([...sales.filter((x) => x.date !== d.date), s].sort((a, b) => a.date.localeCompare(b.date)));
    setD({ ...d, cash: null, upi: null, card: null, credit: null });
  };
  const ym = d.date.slice(0, 7), yoy = yearOnYear(sales, ym), wd = bestWeekday(sales);
  const exp = expectedCash(dr.opening ?? 0, todaySale?.cash ?? 0, dr.collected ?? 0, dr.paidOut ?? 0);
  const chk = dr.counted !== null ? drawerCheck(exp, dr.counted) : null;
  const months = salesByMonth(sales).slice(-12), top = Math.max(1, ...months.map((m) => m.total));
  return (
    <>
      <Card title="Today's sales" subtitle="Type each day's totals. Saving a day again replaces it.">
        <div className="grid cols-3">
          <Field label="Date"><input className="input" type="date" aria-label="Sales date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} /></Field>
          <NumberField label="Cash sales" value={d.cash} min={0} onChange={(v) => setD({ ...d, cash: v })} />
          <NumberField label="UPI sales" value={d.upi} min={0} onChange={(v) => setD({ ...d, upi: v })} />
          <NumberField label="Card sales" value={d.card} min={0} onChange={(v) => setD({ ...d, card: v })} />
          <NumberField label="Sold on credit" value={d.credit} min={0} onChange={(v) => setD({ ...d, credit: v })} />
        </div>
        <button className="btn primary mt" onClick={save}>Save the day</button>
      </Card>
      <div className="grid cols-3">
        <Kpi label={`Sales in ${ym}`} value={fmt(yoy.now)} delta={yoy.pct === null ? undefined : `${yoy.pct >= 0 ? '+' : ''}${yoy.pct}% on last year`} deltaTone={yoy.pct !== null && yoy.pct < 0 ? 'neg' : 'pos'} />
        <Kpi label="Same month last year" value={fmt(yoy.prev)} />
        <Kpi label="Best day of the week" value={wd.best ? wd.best.day : '—'} hint={wd.best ? `${fmt(wd.best.avg)} a day on average` : 'Needs a few days of sales'} />
      </div>
      <Card title="Cash drawer at day end" subtitle="Expected cash = opening float + cash sales + payments collected − cash paid out.">
        <div className="grid cols-3">
          <NumberField label="Opening float" value={dr.opening} min={0} onChange={(v) => setDr({ ...dr, opening: v })} />
          <NumberField label="Collected from credit book today" value={dr.collected} min={0} onChange={(v) => setDr({ ...dr, collected: v })} />
          <NumberField label="Cash paid out today" value={dr.paidOut} min={0} onChange={(v) => setDr({ ...dr, paidOut: v })} />
          <NumberField label="Cash counted in drawer" value={dr.counted} min={0} onChange={(v) => setDr({ ...dr, counted: v })} />
        </div>
        <p style={{ marginBottom: 0 }}>Expected: <strong>{fmt(exp)}</strong> (cash sales for {d.date}: {fmt(todaySale?.cash ?? 0)}).</p>
        {chk && <Callout tone={chk.status === 'matches' ? 'success' : 'warn'}>{chk.status === 'matches' ? 'The drawer matches.' : `The drawer is ${chk.status} by ${fmt(Math.abs(chk.diff))}.`}</Callout>}
      </Card>
      {months.length > 0 && <Card title="Sales by month" flush><div className="table-wrap"><table className="table" aria-label="Sales by month"><thead><tr><th>Month</th><th className="num">Sales</th><th>Compared</th></tr></thead>
        <tbody>{months.map((m) => <tr key={m.ym}><td>{m.ym}</td><td className="num">{fmt(m.total)}</td><td><div style={{ height: 8, width: `${(m.total / top) * 100}%`, background: '#4f6bed', borderRadius: 4 }} /></td></tr>)}</tbody></table></div></Card>}
    </>
  );
}

function Stock() {
  const fmt = useMoney();
  const [items, setItems] = usePersisted<Item[]>('shop.items', []);
  const [f, setF] = useState<{ name: string; unit: string; qty: N; reorderAt: N; cost: N; price: N }>({ name: '', unit: 'pcs', qty: null, reorderAt: null, cost: null, price: null });
  const [sold, setSold] = useState<Record<string, N>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const add = () => { if (!f.name.trim()) return; setItems([...items, { id: id(), name: f.name.trim(), unit: f.unit.trim() || 'pcs', qty: f.qty ?? 0, reorderAt: f.reorderAt ?? 0, cost: f.cost ?? 0, price: f.price ?? 0 }]); setF({ ...f, name: '', qty: null, reorderAt: null, cost: null, price: null }); };
  const low = lowStock(items);
  return (
    <>
      <div className="grid cols-3"><Kpi label="Items" value={String(items.length)} /><Kpi label="Stock value at cost" value={fmt(stockValue(items))} /><Kpi label="Running low" value={String(low.length)} deltaTone={low.length ? 'neg' : undefined} /></div>
      {low.length > 0 && <Callout tone="warn" title="Time to reorder">{low.map((i) => `${i.name} (${i.qty} ${i.unit} left)`).join(', ')}.</Callout>}
      <Card title="Add an item">
        <div className="grid cols-3">
          <Field label="Item name"><input className="input" aria-label="Item name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Unit"><input className="input" aria-label="Item unit" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
          <NumberField label="Quantity in stock" value={f.qty} min={0} onChange={(v) => setF({ ...f, qty: v })} />
          <NumberField label="Reorder when below" value={f.reorderAt} min={0} onChange={(v) => setF({ ...f, reorderAt: v })} />
          <NumberField label="Cost price" value={f.cost} min={0} onChange={(v) => setF({ ...f, cost: v })} />
          <NumberField label="Selling price" value={f.price} min={0} onChange={(v) => setF({ ...f, price: v })} />
        </div>
        <button className="btn primary mt" onClick={add}>Add item</button>
      </Card>
      {items.length > 0 && (
        <Card title="Stock list and today's sales" subtitle="Type what you sold, then take it off stock." flush>
          <div className="table-wrap"><table className="table" aria-label="Stock list"><thead><tr><th>Item</th><th className="num">In stock</th><th className="num">Sold today</th><th /></tr></thead>
            <tbody>{items.map((i) => (
              <tr key={i.id}><td>{i.name} <span className="faint">({i.unit})</span></td><td className="num">{i.qty}</td>
                <td className="num"><NumberField label={`Sold today: ${i.name}`} ariaLabel={`Sold today: ${i.name}`} compact value={sold[i.id] ?? null} min={0} onChange={(v) => setSold({ ...sold, [i.id]: v })} /></td>
                <td><button className="btn sm ghost" aria-label={`Remove ${i.name}`} onClick={() => setItems(items.filter((x) => x.id !== i.id))}><Trash2 size={14} aria-hidden="true" /></button></td></tr>))}</tbody></table></div>
          <div style={{ padding: 12 }}><button className="btn primary" onClick={() => { const r = sell(items, Object.entries(sold).filter(([, q]) => q).map(([k, q]) => ({ id: k, qty: q ?? 0 }))); setItems(r.items); setSold({}); setMsg(r.short.length ? `Stock updated. Not enough ${r.short.join(', ')}: set to 0.` : 'Stock updated.'); }}>Take sold items off stock</button>{msg && <span className="faint" style={{ marginLeft: 8 }}>{msg}</span>}</div>
        </Card>)}
    </>
  );
}

function Credit({ shop }: { shop: string }) {
  const fmt = useMoney();
  const [list, setList] = usePersisted<Udhaar[]>('shop.udhaar', []);
  const [f, setF] = useState<{ who: string; phone: string; amount: N; kind: 'gave' | 'received' }>({ who: '', phone: '', amount: null, kind: 'gave' });
  const add = () => { if (!f.who.trim() || !f.amount || f.amount <= 0) return; setList([...list, { id: id(), who: f.who.trim(), phone: f.phone.trim() || undefined, date: today(), amount: f.amount, kind: f.kind }]); setF({ ...f, amount: null }); };
  const bal = udhaarBalances(list).filter((x) => x.balance > 0);
  return (
    <>
      <div className="grid cols-3"><Kpi label="Owed to the shop" value={fmt(udhaarTotal(list))} /><Kpi label="People owing" value={String(bal.length)} /></div>
      <Card title="Credit book" subtitle="Give credit when you let someone take goods now, receive when they pay.">
        <div className="grid cols-3">
          <Field label="Customer name"><input className="input" aria-label="Credit customer" value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} /></Field>
          <Field label="Phone (for reminders)"><input className="input" inputMode="tel" aria-label="Credit phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <NumberField label="Credit amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />
          <Field label="What happened"><select className="input" aria-label="Credit kind" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as 'gave' | 'received' })}><option value="gave">Gave goods on credit</option><option value="received">Received a payment</option></select></Field>
        </div>
        <button className="btn primary mt" onClick={add}>Save entry</button>
      </Card>
      {bal.length > 0 && <Card title="Who owes the shop" flush><ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{bal.map((b, k) => {
        const text = udhaarReminder(shop, b.who, b.balance, fmt);
        const phone = (b.phone ?? '').replace(/\D/g, '');
        return <li key={b.who} className="row" style={{ gap: 8, padding: '10px 16px', borderTop: k ? '1px solid var(--border, #e5e7eb)' : undefined, flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ flex: 1 }}><strong>{b.who}</strong> owes {fmt(b.balance)} <span className="faint" style={{ fontSize: 12 }}>since {b.last}</span></span>
          {phone && <a className="btn sm" href={`https://wa.me/${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" aria-label={`Remind ${b.who} on WhatsApp`}><MessageCircle size={14} aria-hidden="true" /> WhatsApp</a>}
          <button className="btn sm" aria-label={`Copy reminder for ${b.who}`} onClick={() => void navigator.clipboard?.writeText(text)}><Copy size={14} aria-hidden="true" /> Copy</button></li>; })}</ul></Card>}
    </>
  );
}

function Suppliers() {
  const fmt = useMoney();
  const [list, setList] = usePersisted<SupplierBill[]>('shop.suppliers', []);
  const [f, setF] = useState<{ supplier: string; ref: string; due: string; amount: N }>({ supplier: '', ref: '', due: today(), amount: null });
  const [pay, setPay] = useState<Record<string, N>>({});
  const s = supplierDue(list, today());
  const add = () => { if (!f.supplier.trim() || !f.amount || f.amount <= 0) return; setList([...list, { id: id(), supplier: f.supplier.trim(), ref: f.ref.trim(), date: today(), due: f.due, amount: f.amount, paid: [] }]); setF({ ...f, supplier: '', ref: '', amount: null }); };
  return (
    <>
      <div className="grid cols-3"><Kpi label="You owe suppliers" value={fmt(s.total)} /><Kpi label="Of which late" value={fmt(s.late)} deltaTone={s.late ? 'neg' : undefined} hint={`${s.lateCount} bill${s.lateCount === 1 ? '' : 's'}`} /></div>
      <Card title="Add a supplier bill">
        <div className="grid cols-3">
          <Field label="Supplier"><input className="input" aria-label="Supplier name" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} /></Field>
          <Field label="Bill number"><input className="input" aria-label="Supplier bill number" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
          <Field label="Due date"><input className="input" type="date" aria-label="Supplier bill due" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></Field>
          <NumberField label="Bill amount" value={f.amount} min={0} onChange={(v) => setF({ ...f, amount: v })} />
        </div>
        <button className="btn primary mt" onClick={add}>Add bill</button>
      </Card>
      {list.length > 0 && <Card title="Bills" flush><div className="table-wrap"><table className="table" aria-label="Supplier bills"><thead><tr><th>Supplier</th><th>Due</th><th className="num">Owing</th><th>Pay</th></tr></thead>
        <tbody>{list.map((b) => <tr key={b.id}><td>{b.supplier} <span className="faint">{b.ref}</span></td><td>{b.due}{owing(b) > 0 && b.due < today() ? ' (late)' : ''}</td><td className="num">{fmt(owing(b))}</td>
          <td>{owing(b) > 0 ? <span className="row" style={{ gap: 6 }}><NumberField label={`Paid to ${b.supplier}`} ariaLabel={`Paid to ${b.supplier}`} compact value={pay[b.id] ?? null} min={0} onChange={(v) => setPay({ ...pay, [b.id]: v })} />
            <button className="btn sm" aria-label={`Save payment to ${b.supplier}`} onClick={() => { const a = pay[b.id]; if (!a || a <= 0) return; setList(list.map((x) => x.id === b.id ? { ...x, paid: [...x.paid, { date: today(), amount: a }] } : x)); setPay({ ...pay, [b.id]: null }); }}>Pay</button></span> : 'Paid'}</td></tr>)}</tbody></table></div></Card>}
    </>
  );
}

function Prices({ shop }: { shop: string }) {
  const fmt = useMoney();
  const [items] = usePersisted<Item[]>('shop.items', []);
  const [calc, setCalc] = useState<{ price: N; cost: N; disc: N }>({ price: null, cost: null, disc: null });
  const m = margin(calc.price ?? 0, calc.cost ?? 0), di = calc.price && calc.cost !== null && calc.disc ? discountImpact(calc.price, calc.cost, calc.disc) : null;
  const text = priceListText(shop, items, fmt, today());
  const pp = productProfit(items, {});
  return (
    <>
      <Card title="Margin and discount calculator" subtitle="Type a price and cost to see what a discount does to your profit.">
        <div className="grid cols-3"><NumberField label="Selling price" value={calc.price} min={0} onChange={(v) => setCalc({ ...calc, price: v })} /><NumberField label="Cost price" value={calc.cost} min={0} onChange={(v) => setCalc({ ...calc, cost: v })} /><NumberField label="Discount %" value={calc.disc} min={0} onChange={(v) => setCalc({ ...calc, disc: v })} /></div>
        {calc.price ? <p>Profit on each sale: <strong>{fmt(m.profit)}</strong> ({m.marginPct}% margin{m.markupPct !== null ? `, ${m.markupPct}% markup` : ''}).</p> : null}
        {di && <Callout tone={di.losing ? 'error' : 'warn'}>{di.losing ? `At ${calc.disc}% off you lose money on every sale.` : `At ${calc.disc}% off the price is ${fmt(di.newPrice)} and profit drops from ${fmt(di.profitBefore)} to ${fmt(di.profitAfter)}. You must sell about ${di.moreUnitsNeededPct}% more to earn the same.`}</Callout>}
      </Card>
      <Card title="Profit per product" subtitle="Margin on each item in your stock list." flush>
        {items.length === 0 ? <p className="faint" style={{ padding: 16, margin: 0 }}>Add items on the Stock tab first.</p> : <div className="table-wrap"><table className="table" aria-label="Profit per product"><thead><tr><th>Item</th><th className="num">Margin</th></tr></thead><tbody>{pp.map((p) => <tr key={p.id}><td>{p.name}</td><td className="num">{p.marginPct}%</td></tr>)}</tbody></table></div>}
      </Card>
      <Card title="Price list" actions={<div className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => void navigator.clipboard?.writeText(text)}><Copy size={14} aria-hidden="true" /> Copy</button><button className="btn sm" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print</button></div>}>
        <pre style={{ whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit' }} aria-label="Price list">{text}</pre>
      </Card>
    </>
  );
}

function Staff() {
  const [items] = usePersisted<Item[]>('shop.items', []);
  const [sales] = usePersisted<Sale[]>('shop.sales', []);
  const [ud] = usePersisted<Udhaar[]>('shop.udhaar', []);
  const [sup] = usePersisted<SupplierBill[]>('shop.suppliers', []);
  const [p, setP] = useState<{ name: string; month: string; base: N; days: N; worked: N; overtime: N; advance: N; other: N }>({ name: '', month: today().slice(0, 7), base: null, days: 30, worked: null, overtime: null, advance: null, other: null });
  const [h, setH] = usePersisted<{ cash: N; expenses: N; cogsPct: N }>('shop.health', { cash: null, expenses: null, cogsPct: 75 });
  const slip = p.base ? paySlip({ name: p.name || 'Staff', month: p.month, base: p.base, days: p.days ?? 30, workedDays: p.worked ?? p.days ?? 30, overtime: p.overtime ?? 0, advance: p.advance ?? 0, other: p.other ?? 0 }) : null;
  const ym = today().slice(0, 7), rev = yearOnYear(sales, ym).now;
  const score = rev > 0 ? shopHealth({ revenue: rev, costOfGoods: (rev * (h.cogsPct ?? 75)) / 100, expenses: h.expenses ?? 0, cashInHand: h.cash ?? 0, monthlyCosts: ((rev * (h.cogsPct ?? 75)) / 100) + (h.expenses ?? 0), owedToShop: udhaarTotal(ud), shopOwes: supplierDue(sup, today()).total, lowStockCount: lowStock(items).length, itemCount: items.length }) : null;
  return (
    <>
      <Card title="Salary slip" subtitle="Pay for the days worked, with overtime and what is taken back.">
        <div className="grid cols-3">
          <Field label="Staff name"><input className="input" aria-label="Slip staff name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></Field>
          <Field label="Month"><input className="input" type="month" aria-label="Slip month" value={p.month} onChange={(e) => setP({ ...p, month: e.target.value })} /></Field>
          <NumberField label="Monthly salary" value={p.base} min={0} onChange={(v) => setP({ ...p, base: v })} />
          <NumberField label="Days in the month" value={p.days} min={1} onChange={(v) => setP({ ...p, days: v })} />
          <NumberField label="Days worked" value={p.worked} min={0} onChange={(v) => setP({ ...p, worked: v })} />
          <NumberField label="Overtime pay" value={p.overtime} min={0} onChange={(v) => setP({ ...p, overtime: v })} />
          <NumberField label="Advance to take back" value={p.advance} min={0} onChange={(v) => setP({ ...p, advance: v })} />
          <NumberField label="Other deductions" value={p.other} min={0} onChange={(v) => setP({ ...p, other: v })} />
        </div>
        {slip && <><pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }} aria-label="Salary slip">{slip.text}</pre><div className="row" style={{ gap: 6 }}><button className="btn sm" onClick={() => void navigator.clipboard?.writeText(slip.text)}><Copy size={14} aria-hidden="true" /> Copy</button><button className="btn sm" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print</button></div></>}
      </Card>
      <Card title="Shop health score" subtitle="Uses this month's sales, your credit book, supplier bills and stock. Type the other figures.">
        <div className="grid cols-3"><NumberField label="Cash and bank balance" value={h.cash} min={0} onChange={(v) => setH({ ...h, cash: v })} /><NumberField label="Monthly running costs (rent, salaries, bills)" value={h.expenses} min={0} onChange={(v) => setH({ ...h, expenses: v })} /><NumberField label="Goods cost as % of sales" value={h.cogsPct} min={0} onChange={(v) => setH({ ...h, cogsPct: v })} /></div>
        {!score ? <p className="faint">Save this month's sales on the Sales tab to see a score.</p> : <>
          <p style={{ fontSize: 18 }}>Health: <strong>{score.total} / 100</strong> — {score.label}</p>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{score.parts.map((x) => <li key={x.name}>{x.name}: {x.score} of {x.max} ({x.note})</li>)}</ul></>}
      </Card>
    </>
  );
}
