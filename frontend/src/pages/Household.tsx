/** Family and household money: members, kids' jars, prices, staff, fuel, warranties, gifts, medicines, fees and a monthly family summary. On this device only. */
import { TripBudget } from '../components/TripBudget';
import { MoneyMap } from '../components/MoneyMap';
import { PapersKept, SharedCosts } from '../components/SharedCosts';
import { Copy, Plus, Printer, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { downloadFile, fmtMoney, csvCell } from '../lib/format';
import {
  allowanceLeft, choreEarnings, costsPerMember, endingSoon, eventTotals, familySummary, feesDue, feesForYear, giftBalance, inventoryValue, items, jarBalance, maintenanceDue,
  medStatus, mileage, priceMemory, refillForecast, staffMonth, tagFor, warrantyEnds, yoursMineOurs,
  type Appliance, type EventLine, type Fee, type Fill, type Fix, type Gift, type JarEntry, type Med, type Member, type PriceNote, type Staff, type StaffEvent,
} from '../lib/household';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

type Tab = 'family' | 'home' | 'care' | 'events' | 'shared';
const TABS: { value: Tab; label: string }[] = [{ value: 'family', label: 'Family' }, { value: 'home', label: 'Home' }, { value: 'care', label: 'Care, school and car' }, { value: 'events', label: 'Events and gifts' }, { value: 'shared', label: 'Shared costs and papers' }];
const today = () => localToday();
const id = () => Math.random().toString(36).slice(2, 10);
type N = number | null;
type Fmt = (n: number) => string;

function Del({ label, onClick }: { label: string; onClick: () => void }) {
  return <button className="btn sm ghost" aria-label={label} onClick={onClick}><Trash2 size={13} aria-hidden="true" /></button>;
}
function List({ children, empty }: { children: ReactNode[]; empty: string }) {
  if (children.length) return <ul style={{ margin: '8px 0 0', paddingLeft: 0, listStyle: 'none', fontSize: 14 }}>{children}</ul>;
  return empty ? <p className="faint" style={{ margin: '8px 0 0', fontSize: 13 }}>{empty}</p> : null;
}
const Row = ({ children }: { children: ReactNode }) => <li className="row" style={{ gap: 6, padding: '3px 0', alignItems: 'center', flexWrap: 'wrap' }}>{children}</li>;
const printText = (text: string) => {
  const w = window.open('', '_blank'); if (!w) return;
  const pre = w.document.createElement('pre'); pre.textContent = text; pre.style.cssText = 'font:15px/1.6 sans-serif;white-space:pre-wrap;padding:24px';
  w.document.body.appendChild(pre); w.print();
};

export function Household() {
  const cur = useSettings().settings.currency;
  const fmt: Fmt = (n) => fmtMoney(n, cur, 0);
  const [tab, setTab] = usePersisted<Tab>('household.tab', 'family');
  const [members, setMembers] = usePersisted<Member[]>('household.members', []);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const t = today();
  return (
    <div className="page">
      <PageHeader title="Household" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Family members, kids' savings, groceries, home help, fuel, warranties, medicines, fees, festivals and gifts. Tag Money log entries with a name (#asha) to see costs per person." />
      <Tabs label="Household" value={tab} onChange={setTab} options={TABS} />
      {tab === 'family' && <Family members={members} setMembers={setMembers} txns={txns} fmt={fmt} t={t} />}
      {tab === 'home' && <Home fmt={fmt} t={t} />}
      {tab === 'care' && <Care members={members} fmt={fmt} t={t} />}
      {tab === 'events' && <Events fmt={fmt} t={t} />}
      {tab === 'shared' && <><SharedCosts /><PapersKept /></>}
    </div>
  );
}

function Family({ members, setMembers, txns, fmt, t }: { members: Member[]; setMembers: (m: Member[]) => void; txns: Txn[]; fmt: Fmt; t: string }) {
  const [jar, setJar] = usePersisted<JarEntry[]>('household.jar', []);
  const [allow, setAllow] = usePersisted<{ mine: N; yours: N }>('household.allowance', { mine: null, yours: null });
  const [nm, setNm] = useState({ name: '', role: 'adult' as Member['role'] });
  const [je, setJe] = useState<{ memberId: string; amount: N; why: string; out: boolean } | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const ym = t.slice(0, 7), year = t.slice(0, 4);
  const kids = members.filter((m) => m.role === 'child');
  const ymo = yoursMineOurs(txns, ym);
  const costs = costsPerMember(txns, members, year);
  return (
    <>
      <div className="grid cols-2">
        <TripBudget todayISO={localToday()} />
        <MoneyMap />
        <Card title="Family members" subtitle="Tag spending in the Money log with a member's name, like #dad, to see their costs.">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input className="input" aria-label="Member name" placeholder="Name" value={nm.name} onChange={(e) => setNm({ ...nm, name: e.target.value })} style={{ flex: 1, minWidth: 120 }} />
            <select className="input" aria-label="Member role" value={nm.role} onChange={(e) => setNm({ ...nm, role: e.target.value as Member['role'] })} style={{ maxWidth: 130 }}>
              <option value="adult">Adult</option><option value="child">Child</option><option value="elder">Elder</option><option value="pet">Pet</option>
            </select>
            <button className="btn" disabled={!nm.name.trim()} onClick={() => { setMembers([...members, { id: id(), name: nm.name.trim(), role: nm.role }]); setNm({ ...nm, name: '' }); }}><Plus size={14} aria-hidden="true" /> Add member</button>
          </div>
          <List empty="No members yet.">{costs.map((c) => (
            <Row key={c.member.id}>
              <span style={{ flex: 1 }}>{c.member.name} <span className="faint">({c.member.role}, #{tagFor(c.member.name)})</span>: {fmt(c.total)} this year{c.categories.length ? ` — ${c.categories.slice(0, 3).map((x) => `${x.name} ${fmt(x.total)}`).join(', ')}` : ''}</span>
              <Del label={`Remove member ${c.member.name}`} onClick={() => setMembers(members.filter((x) => x.id !== c.member.id))} />
            </Row>))}</List>
        </Card>
        <Card title="Yours, mine and ours" subtitle="This month's spending. Tag entries #mine or #yours; everything else counts as shared.">
          <div className="grid cols-3"><Kpi label="Mine" value={fmt(ymo.mine)} /><Kpi label="Yours" value={fmt(ymo.yours)} /><Kpi label="Ours" value={fmt(ymo.ours)} /></div>
          <p style={{ fontSize: 14 }}>Shared costs split evenly: {fmt(ymo.eachOurs)} each.</p>
          <div className="grid cols-2">
            <NumberField label="My allowance a month" value={allow.mine} min={0} onChange={(v) => setAllow({ ...allow, mine: v })} />
            <NumberField label="Partner's allowance a month" value={allow.yours} min={0} onChange={(v) => setAllow({ ...allow, yours: v })} />
          </div>
          {(allow.mine !== null || allow.yours !== null) && (
            <p style={{ fontSize: 14 }}>{allow.mine !== null && `Me: ${fmt(allowanceLeft(allow.mine, ymo.mine))} left. `}{allow.yours !== null && `Partner: ${fmt(allowanceLeft(allow.yours, ymo.yours))} left.`}</p>)}
        </Card>
      </div>
      <Card title="Kids' savings jars" subtitle="Pocket money in, spends out. Start a reason with “Chore:” to count chore money.">
        {kids.length === 0 ? <p className="faint" style={{ margin: 0 }}>Add a member as a child to give them a jar.</p> : (
          <div className="grid cols-3">{kids.map((k) => (
            <div key={k.id} className="card" style={{ padding: 12 }}>
              <strong>{k.name}</strong>: {fmt(jarBalance(jar, k.id))}
              <div className="faint" style={{ fontSize: 12 }}>Chores this month: {fmt(choreEarnings(jar, k.id, ym))}</div>
              {je?.memberId === k.id ? (
                <div className="row mt" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <NumberField label="" compact ariaLabel={`Jar amount for ${k.name}`} value={je.amount} min={0} onChange={(v) => setJe({ ...je, amount: v })} />
                  <input className="input" aria-label="Jar reason" placeholder="Reason" value={je.why} onChange={(e) => setJe({ ...je, why: e.target.value })} style={{ maxWidth: 140 }} />
                  <label className="row" style={{ gap: 4, fontSize: 13 }}><input type="checkbox" checked={je.out} onChange={(e) => setJe({ ...je, out: e.target.checked })} /> Spent</label>
                  <button className="btn sm primary" disabled={!((je.amount ?? 0) > 0)} onClick={() => { setJar([...jar, { id: id(), memberId: k.id, date: t, amount: je.out ? -je.amount! : je.amount!, why: je.why.trim() || (je.out ? 'Spent' : 'Pocket money') }]); setJe(null); }}>Save</button>
                </div>
              ) : <button className="btn sm mt" aria-label={`Add to ${k.name}'s jar`} onClick={() => setJe({ memberId: k.id, amount: null, why: '', out: false })}>Add or spend</button>}
            </div>))}</div>)}
      </Card>
      <Card title="Family meeting summary" subtitle="A one-page summary of this month to talk through together.">
        <div className="row" style={{ gap: 6 }}>
          <button className="btn" onClick={() => setSummary(familySummary(txns, ym, fmt, kids.map((k) => `${k.name}'s jar: ${fmt(jarBalance(jar, k.id))}`)))}>Make summary</button>
          {summary && <button className="btn" onClick={() => void navigator.clipboard?.writeText(summary)}><Copy size={14} aria-hidden="true" /> Copy</button>}
          {summary && <button className="btn" onClick={() => printText(summary)}><Printer size={14} aria-hidden="true" /> Print</button>}
        </div>
        {summary && <textarea className="input mt" aria-label="Family summary" rows={10} readOnly value={summary} style={{ width: '100%' }} />}
      </Card>
    </>
  );
}

function Home({ fmt, t }: { fmt: Fmt; t: string }) {
  const [prices, setPrices] = usePersisted<PriceNote[]>('household.prices', []);
  const [np, setNp] = useState({ item: '', shop: '', price: null as N });
  const [look, setLook] = useState('');
  const [gas, setGas] = usePersisted<string[]>('household.gas', []);
  const [gasDate, setGasDate] = useState(t);
  const [staff, setStaff] = usePersisted<Staff[]>('household.staff', []);
  const [sev, setSev] = usePersisted<StaffEvent[]>('household.staffEvents', []);
  const [ns, setNs] = useState({ name: '', salary: null as N, leaves: 2 as N });
  const [adv, setAdv] = useState<{ id: string; amount: N } | null>(null);
  const [apps, setApps] = usePersisted<Appliance[]>('household.appliances', []);
  const [na, setNa] = useState({ name: '', bought: t, price: null as N, months: 12 as N, room: '' });
  const [fixes, setFixes] = usePersisted<Fix[]>('household.fixes', []);
  const [nf, setNf] = useState({ what: '', cost: null as N, every: null as N });
  const pm = look ? priceMemory(prices, look) : null;
  const gf = refillForecast(gas);
  const ym = t.slice(0, 7);
  const soon = endingSoon(apps, t), due = maintenanceDue(fixes, t);
  const q = csvCell;
  const invCsv = () => downloadFile('home-inventory.csv', ['item,room,bought,price,warranty_ends', ...apps.map((a) => `${q(a.name)},${q(a.room ?? '')},${a.bought},${a.price},${warrantyEnds(a)}`)].join('\n'), 'text/csv');
  return (
    <>
      {soon.length > 0 && <Callout tone="warn">Warranty ending soon: {soon.map((a) => `${a.name} (${warrantyEnds(a)})`).join(', ')}.</Callout>}
      {due.some((d) => d.overdue) && <Callout tone="info">Maintenance due: {due.filter((d) => d.overdue).map((d) => d.what).join(', ')}.</Callout>}
      <div className="grid cols-2">
        <Card title="Grocery prices" subtitle="Note what things cost at each shop. Pick an item to see the cheapest place and the last change.">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input className="input" aria-label="Grocery item" placeholder="Item, e.g. Rice 5kg" list="hh-items" value={np.item} onChange={(e) => setNp({ ...np, item: e.target.value })} style={{ flex: 2, minWidth: 120 }} />
            <input className="input" aria-label="Shop" placeholder="Shop" value={np.shop} onChange={(e) => setNp({ ...np, shop: e.target.value })} style={{ flex: 1, minWidth: 90 }} />
            <NumberField label="" compact ariaLabel="Grocery price" value={np.price} min={0} onChange={(v) => setNp({ ...np, price: v })} />
            <button className="btn" disabled={!np.item.trim() || !np.shop.trim() || !((np.price ?? 0) > 0)} onClick={() => { setPrices([...prices, { id: id(), item: np.item.trim(), shop: np.shop.trim(), price: np.price!, date: t }]); setLook(np.item.trim()); setNp({ ...np, price: null }); }}>Save price</button>
          </div>
          <datalist id="hh-items">{items(prices).map((i) => <option key={i} value={i} />)}</datalist>
          <Field label="Look up an item">
            <select className="input" aria-label="Look up item" value={look} onChange={(e) => setLook(e.target.value)}><option value="">Choose</option>{items(prices).map((i) => <option key={i}>{i}</option>)}</select>
          </Field>
          {pm && <p style={{ fontSize: 14 }}>Last paid {fmt(pm.last.price)} at {pm.last.shop}{pm.change !== null && pm.change !== 0 ? ` (${pm.change > 0 ? 'up' : 'down'} ${fmt(Math.abs(pm.change))})` : ''}. Cheapest: <strong>{pm.cheapest.shop} at {fmt(pm.cheapest.price)}</strong>. {pm.shops.length > 1 ? pm.shops.map((s) => `${s.shop} ${fmt(s.price)}`).join(' · ') : ''}</p>}
        </Card>
        <Card title="Gas cylinder" subtitle="Add the date each new cylinder arrives to see when to book the next.">
          <div className="row" style={{ gap: 6 }}>
            <input className="input" type="date" aria-label="Cylinder date" value={gasDate} onChange={(e) => setGasDate(e.target.value)} style={{ maxWidth: 170 }} />
            <button className="btn" onClick={() => setGas([...new Set([...gas, gasDate])].sort())}>Add date</button>
          </div>
          {gf ? <p style={{ fontSize: 14 }}>A cylinder lasts about {gf.avgDays} days. Next one likely around {gf.next}; <strong>book by {gf.bookBy}</strong>.</p> : <p className="faint" style={{ fontSize: 13 }}>Add at least two dates.</p>}
          <List empty="">{gas.slice(-4).map((d) => <Row key={d}><span style={{ flex: 1 }}>{d}</span><Del label={`Remove cylinder date ${d}`} onClick={() => setGas(gas.filter((x) => x !== d))} /></Row>)}</List>
        </Card>
      </div>
      <Card title="Home help: salary, leave and advances" subtitle="Advances come off the next pay. Mark paid to record it.">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <input className="input" aria-label="Staff name" placeholder="Name" value={ns.name} onChange={(e) => setNs({ ...ns, name: e.target.value })} style={{ flex: 1, minWidth: 120 }} />
          <NumberField label="" compact ariaLabel="Monthly salary" value={ns.salary} min={0} onChange={(v) => setNs({ ...ns, salary: v })} />
          <NumberField label="" compact ariaLabel="Leaves allowed a month" value={ns.leaves} min={0} onChange={(v) => setNs({ ...ns, leaves: v })} />
          <button className="btn" disabled={!ns.name.trim() || !((ns.salary ?? 0) > 0)} onClick={() => { setStaff([...staff, { id: id(), name: ns.name.trim(), salary: ns.salary!, leavesAllowed: ns.leaves ?? 0 }]); setNs({ name: '', salary: null, leaves: 2 }); }}><Plus size={14} aria-hidden="true" /> Add</button>
        </div>
        <List empty="Nobody added yet.">{staff.map((s) => {
          const m = staffMonth(s, sev, ym);
          return (
            <Row key={s.id}>
              <span style={{ flex: 1, minWidth: 200 }}><strong>{s.name}</strong>: {m.leaves} leave{m.leaves === 1 ? '' : 's'} this month{m.extraLeaves ? ` (${m.extraLeaves} over)` : ''}{m.owedAdvance ? `, advance ${fmt(m.owedAdvance)} to recover` : ''}. Pay due {fmt(m.payDue)}{m.paid ? ' — paid ✓' : ''}.</span>
              <button className="btn sm" aria-label={`Record leave for ${s.name}`} onClick={() => setSev([...sev, { id: id(), staffId: s.id, date: t, kind: 'leave' }])}>Leave today</button>
              {adv?.id === s.id ? <>
                <NumberField label="" compact ariaLabel={`Advance for ${s.name}`} value={adv.amount} min={0} onChange={(v) => setAdv({ id: s.id, amount: v })} />
                <button className="btn sm primary" disabled={!((adv.amount ?? 0) > 0)} onClick={() => { setSev([...sev, { id: id(), staffId: s.id, date: t, kind: 'advance', amount: adv.amount! }]); setAdv(null); }}>Save</button>
              </> : <button className="btn sm" aria-label={`Give an advance to ${s.name}`} onClick={() => setAdv({ id: s.id, amount: null })}>Advance</button>}
              {!m.paid && <button className="btn sm primary" aria-label={`Mark ${s.name} paid`} onClick={() => setSev([...sev, { id: id(), staffId: s.id, date: t, kind: 'paid', amount: m.payDue }])}>Paid {fmt(m.payDue)}</button>}
              <Del label={`Remove ${s.name}`} onClick={() => setStaff(staff.filter((x) => x.id !== s.id))} />
            </Row>);
        })}</List>
      </Card>
      <div className="grid cols-2">
        <Card title="Appliances, warranties and home inventory" subtitle={apps.length ? `Value of listed items: ${fmt(inventoryValue(apps))}. Keep this list for insurance claims.` : 'Keep this list for insurance claims.'}
          actions={apps.length ? <button className="btn sm" onClick={invCsv}>CSV</button> : undefined}>
          <div className="grid cols-2">
            <Field label="Item"><input className="input" aria-label="Appliance name" value={na.name} onChange={(e) => setNa({ ...na, name: e.target.value })} /></Field>
            <Field label="Room"><input className="input" aria-label="Room" value={na.room} onChange={(e) => setNa({ ...na, room: e.target.value })} /></Field>
            <Field label="Bought on"><input className="input" type="date" aria-label="Bought on" value={na.bought} onChange={(e) => setNa({ ...na, bought: e.target.value })} /></Field>
            <NumberField label="Price" value={na.price} min={0} onChange={(v) => setNa({ ...na, price: v })} />
            <NumberField label="Warranty months" value={na.months} min={0} onChange={(v) => setNa({ ...na, months: v })} />
          </div>
          <button className="btn mt" disabled={!na.name.trim() || !((na.price ?? 0) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(na.bought)} onClick={() => { setApps([...apps, { id: id(), name: na.name.trim(), bought: na.bought, price: na.price!, warrantyMonths: na.months ?? 0, ...(na.room.trim() ? { room: na.room.trim() } : {}) }]); setNa({ ...na, name: '', price: null }); }}><Plus size={14} aria-hidden="true" /> Add item</button>
          <List empty="">{apps.map((a) => <Row key={a.id}><span style={{ flex: 1 }}>{a.name}{a.room ? ` (${a.room})` : ''}: {fmt(a.price)}, warranty to {warrantyEnds(a)}</span><Del label={`Remove ${a.name}`} onClick={() => setApps(apps.filter((x) => x.id !== a.id))} /></Row>)}</List>
        </Card>
        <Card title="Home maintenance log" subtitle="Add a repeat gap in months to be reminded when it is due again.">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input className="input" aria-label="Maintenance done" placeholder="What was done" value={nf.what} onChange={(e) => setNf({ ...nf, what: e.target.value })} style={{ flex: 2, minWidth: 140 }} />
            <NumberField label="" compact ariaLabel="Maintenance cost" value={nf.cost} min={0} onChange={(v) => setNf({ ...nf, cost: v })} />
            <NumberField label="" compact ariaLabel="Repeat every months" value={nf.every} min={0} onChange={(v) => setNf({ ...nf, every: v })} />
            <button className="btn" disabled={!nf.what.trim()} onClick={() => { setFixes([...fixes, { id: id(), date: t, what: nf.what.trim(), cost: nf.cost ?? 0, everyMonths: nf.every && nf.every > 0 ? nf.every : null }]); setNf({ what: '', cost: null, every: null }); }}>Log</button>
          </div>
          <List empty="Nothing logged yet.">{due.map((d) => <Row key={d.id}><span style={{ flex: 1 }}>{d.what}: next {d.next}</span>{d.overdue && <Badge tone="warn">Due</Badge>}</Row>)}</List>
          <p className="faint" style={{ fontSize: 12.5 }}>Spent on upkeep so far: {fmt(fixes.reduce((a, f) => a + f.cost, 0))}.</p>
        </Card>
      </div>
    </>
  );
}

function Care({ members, fmt, t }: { members: Member[]; fmt: Fmt; t: string }) {
  const [meds, setMeds] = usePersisted<Med[]>('household.meds', []);
  const [nm, setNm] = useState({ person: '', name: '', perDay: 1 as N, stock: null as N, times: '' });
  const [recount, setRecount] = useState<{ id: string; stock: N } | null>(null);
  const [fees, setFees] = usePersisted<Fee[]>('household.fees', []);
  const [nfe, setNfe] = useState({ child: '', what: '', due: t, amount: null as N });
  const [fills, setFills] = usePersisted<Fill[]>('household.fuel', []);
  const [nfl, setNfl] = useState({ odo: null as N, litres: null as N, cost: null as N });
  const mi = mileage(fills), dueFees = feesDue(fees, t);
  return (
    <>
      {dueFees.length > 0 && <Callout tone="warn">Fees due soon: {dueFees.map((f) => `${f.child} ${f.what} ${fmt(f.amount)} on ${f.due}`).join('; ')}.</Callout>}
      <datalist id="hh-names">{members.map((m) => <option key={m.id} value={m.name} />)}</datalist>
      <div className="grid cols-2">
        <Card title="Medicines" subtitle="Stock left and when to refill. Not medical advice; follow the doctor's instructions.">
          <div className="grid cols-2">
            <Field label="For"><input className="input" aria-label="Medicine for" list="hh-names" value={nm.person} onChange={(e) => setNm({ ...nm, person: e.target.value })} /></Field>
            <Field label="Medicine"><input className="input" aria-label="Medicine name" value={nm.name} onChange={(e) => setNm({ ...nm, name: e.target.value })} /></Field>
            <NumberField label="Tablets a day" value={nm.perDay} min={0} onChange={(v) => setNm({ ...nm, perDay: v })} />
            <NumberField label="Tablets in stock now" value={nm.stock} min={0} onChange={(v) => setNm({ ...nm, stock: v })} />
            <Field label="When (e.g. 8am, 8pm)"><input className="input" aria-label="Medicine times" value={nm.times} onChange={(e) => setNm({ ...nm, times: e.target.value })} /></Field>
          </div>
          <button className="btn mt" disabled={!nm.name.trim() || !((nm.perDay ?? 0) > 0) || nm.stock === null} onClick={() => { setMeds([...meds, { id: id(), person: nm.person.trim(), name: nm.name.trim(), perDay: nm.perDay!, stock: nm.stock!, counted: t, times: nm.times.trim() }]); setNm({ ...nm, name: '', stock: null, times: '' }); }}><Plus size={14} aria-hidden="true" /> Add medicine</button>
          <List empty="">{meds.map((m) => {
            const s = medStatus(m, t);
            return (
              <Row key={m.id}>
                <span style={{ flex: 1 }}>{m.person ? `${m.person}: ` : ''}{m.name}{m.times ? ` (${m.times})` : ''} — {s.days} day{s.days === 1 ? '' : 's'} left, refill by {s.refillBy}</span>
                {(s.days ?? 99) <= 5 && <Badge tone="warn">Low</Badge>}
                {recount?.id === m.id ? <>
                  <NumberField label="" compact ariaLabel={`Tablets of ${m.name} now`} value={recount.stock} min={0} onChange={(v) => setRecount({ id: m.id, stock: v })} />
                  <button className="btn sm primary" disabled={recount.stock === null} onClick={() => { setMeds(meds.map((x) => (x.id === m.id ? { ...x, stock: recount.stock!, counted: t } : x))); setRecount(null); }}>Save</button>
                </> : <button className="btn sm" aria-label={`Recount ${m.name}`} onClick={() => setRecount({ id: m.id, stock: null })}>Recount</button>}
                <Del label={`Remove ${m.name}`} onClick={() => setMeds(meds.filter((x) => x.id !== m.id))} />
              </Row>);
          })}</List>
        </Card>
        <Card title="School and tuition fees" subtitle={fees.length ? `This year: ${fmt(feesForYear(fees, t.slice(0, 4)))}` : 'Add each fee with its due date.'}>
          <div className="grid cols-2">
            <Field label="Child"><input className="input" aria-label="Fee child" list="hh-names" value={nfe.child} onChange={(e) => setNfe({ ...nfe, child: e.target.value })} /></Field>
            <Field label="What"><input className="input" aria-label="Fee for" placeholder="Term 1, bus, books" value={nfe.what} onChange={(e) => setNfe({ ...nfe, what: e.target.value })} /></Field>
            <Field label="Due on"><input className="input" type="date" aria-label="Fee due" value={nfe.due} onChange={(e) => setNfe({ ...nfe, due: e.target.value })} /></Field>
            <NumberField label="Amount" value={nfe.amount} min={0} onChange={(v) => setNfe({ ...nfe, amount: v })} />
          </div>
          <button className="btn mt" disabled={!nfe.what.trim() || !((nfe.amount ?? 0) > 0)} onClick={() => { setFees([...fees, { id: id(), child: nfe.child.trim(), what: nfe.what.trim(), due: nfe.due, amount: nfe.amount!, paid: false }]); setNfe({ ...nfe, what: '', amount: null }); }}><Plus size={14} aria-hidden="true" /> Add fee</button>
          <List empty="">{[...fees].sort((a, b) => a.due.localeCompare(b.due)).map((f) => (
            <Row key={f.id}>
              <label className="row" style={{ gap: 6, flex: 1 }}><input type="checkbox" checked={f.paid} onChange={(e) => setFees(fees.map((x) => (x.id === f.id ? { ...x, paid: e.target.checked } : x)))} /> {f.due}: {f.child} {f.what} {fmt(f.amount)}</label>
              <Del label={`Remove fee ${f.what}`} onClick={() => setFees(fees.filter((x) => x.id !== f.id))} />
            </Row>))}</List>
        </Card>
      </div>
      <Card title="Fuel log" subtitle="Fill the tank full each time and note the odometer for an accurate distance per litre.">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <NumberField label="" compact ariaLabel="Odometer reading" value={nfl.odo} min={0} onChange={(v) => setNfl({ ...nfl, odo: v })} />
          <NumberField label="" compact ariaLabel="Litres filled" value={nfl.litres} min={0} onChange={(v) => setNfl({ ...nfl, litres: v })} />
          <NumberField label="" compact ariaLabel="Fuel cost" value={nfl.cost} min={0} onChange={(v) => setNfl({ ...nfl, cost: v })} />
          <button className="btn" disabled={!((nfl.odo ?? 0) > 0) || !((nfl.litres ?? 0) > 0) || !((nfl.cost ?? 0) > 0)} onClick={() => { setFills([...fills, { id: id(), date: t, odo: nfl.odo!, litres: nfl.litres!, cost: nfl.cost! }]); setNfl({ odo: null, litres: null, cost: null }); }}>Add fill</button>
        </div>
        {mi.avgKmpl !== null && <p style={{ fontSize: 14 }}>Average <strong>{mi.avgKmpl} km a litre</strong>, about {fmt(mi.avgPerKm ?? 0)} a km. Last fill: {mi.legs.at(-1)?.kmpl ?? '—'} km a litre.</p>}
        <List empty="Add two fills to see mileage.">{[...fills].reverse().slice(0, 5).map((f) => <Row key={f.id}><span style={{ flex: 1 }}>{f.date}: {f.odo} km, {f.litres} L, {fmt(f.cost)}</span><Del label={`Remove fill at ${f.odo}`} onClick={() => setFills(fills.filter((x) => x.id !== f.id))} /></Row>)}</List>
      </Card>
    </>
  );
}

function Events({ fmt, t }: { fmt: Fmt; t: string }) {
  const [ev, setEv] = usePersisted<{ name: string; lines: EventLine[] }>('household.event', { name: 'Diwali', lines: [] });
  const [nl, setNl] = useState({ what: '', planned: null as N });
  const [gifts, setGifts] = usePersisted<Gift[]>('household.gifts', []);
  const [ng, setNg] = useState({ person: '', occasion: '', amount: null as N, given: true });
  const et = eventTotals(ev.lines), gb = giftBalance(gifts);
  const upd = (lid: string, p: Partial<EventLine>) => setEv({ ...ev, lines: ev.lines.map((l) => (l.id === lid ? { ...l, ...p } : l)) });
  return (
    <div className="grid cols-2">
      <Card title="Festival or wedding budget" subtitle={ev.lines.length ? `Planned ${fmt(et.planned)}, spent ${fmt(et.spent)}, ${et.left >= 0 ? `${fmt(et.left)} left` : `${fmt(-et.left)} over`}` : 'Plan each part, then fill in what it really cost.'}>
        <Field label="Event"><input className="input" aria-label="Event name" value={ev.name} onChange={(e) => setEv({ ...ev, name: e.target.value })} /></Field>
        <div className="row mt" style={{ gap: 6 }}>
          <input className="input" aria-label="Budget line" placeholder="Food, clothes, gifts…" value={nl.what} onChange={(e) => setNl({ ...nl, what: e.target.value })} style={{ flex: 1 }} />
          <NumberField label="" compact ariaLabel="Planned amount" value={nl.planned} min={0} onChange={(v) => setNl({ ...nl, planned: v })} />
          <button className="btn" disabled={!nl.what.trim() || !((nl.planned ?? 0) > 0)} onClick={() => { setEv({ ...ev, lines: [...ev.lines, { id: id(), what: nl.what.trim(), planned: nl.planned!, spent: 0 }] }); setNl({ what: '', planned: null }); }}>Add</button>
        </div>
        <List empty="">{ev.lines.map((l) => (
          <Row key={l.id}>
            <span style={{ flex: 1 }}>{l.what}: plan {fmt(l.planned)}, spent</span>
            <NumberField label="" compact ariaLabel={`Spent on ${l.what}`} value={l.spent || null} min={0} onChange={(v) => upd(l.id, { spent: v ?? 0 })} />
            {l.spent > l.planned && <Badge tone="neg">Over</Badge>}
            <Del label={`Remove line ${l.what}`} onClick={() => setEv({ ...ev, lines: ev.lines.filter((x) => x.id !== l.id) })} />
          </Row>))}</List>
        {ev.lines.length > 0 && <button className="btn sm ghost mt" onClick={() => setEv({ name: '', lines: [] })}>Start a new event</button>}
      </Card>
      <Card title="Gifts given and received" subtitle="Keep returns fair at weddings and festivals.">
        <div className="grid cols-2">
          <Field label="Person"><input className="input" aria-label="Gift person" value={ng.person} onChange={(e) => setNg({ ...ng, person: e.target.value })} /></Field>
          <Field label="Occasion"><input className="input" aria-label="Gift occasion" value={ng.occasion} onChange={(e) => setNg({ ...ng, occasion: e.target.value })} /></Field>
          <NumberField label="Amount or value" value={ng.amount} min={0} onChange={(v) => setNg({ ...ng, amount: v })} />
          <Field label="Direction">
            <select className="input" aria-label="Gift direction" value={ng.given ? 'given' : 'got'} onChange={(e) => setNg({ ...ng, given: e.target.value === 'given' })}><option value="given">I gave</option><option value="got">I received</option></select>
          </Field>
        </div>
        <button className="btn mt" disabled={!ng.person.trim() || !((ng.amount ?? 0) > 0)} onClick={() => { setGifts([...gifts, { id: id(), date: t, person: ng.person.trim(), occasion: ng.occasion.trim(), given: ng.given, amount: ng.amount! }]); setNg({ ...ng, person: '', amount: null }); }}><Plus size={14} aria-hidden="true" /> Add gift</button>
        <List empty="">{gb.map((g) => <Row key={g.person}><span>{g.person}: gave {fmt(g.given)}, received {fmt(g.received)}</span></Row>)}</List>
      </Card>
    </div>
  );
}
