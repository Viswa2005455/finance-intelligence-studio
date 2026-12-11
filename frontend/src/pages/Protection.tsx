import { Plus, Printer, Trash2 } from 'lucide-react';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney } from '../lib/format';
import { healthCoverGap, lifeCoverNeed, policyRenewals, termVsEndowment, yearlyPremiums, type Policy } from '../lib/protection';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'policies' | 'life' | 'health' | 'term' | 'docs' | 'family';
const TABS: { value: Tab; label: string }[] = [
  { value: 'policies', label: 'My policies' }, { value: 'life', label: 'Life cover needed' }, { value: 'health', label: 'Health cover gap' },
  { value: 'term', label: 'Term or endowment' }, { value: 'docs', label: 'Nominees and papers' }, { value: 'family', label: 'Family sheet' },
];
const n = (v: number | null) => v ?? 0;

/** Insurance and protection: policy renewals, cover gaps, and the papers your family would need. Stays on this device. */
export function Protection() {
  const [tab, setTab] = usePersisted<Tab>('protect.tab', 'policies');
  return (
    <div className="page">
      <PageHeader title="Insurance and protection" badge={<Badge tone="accent">Peace of mind</Badge>}
        subtitle="Track renewals, see if your cover is enough, compare a term plan with an endowment plan, and prepare a sheet your family can use if they ever need it." />
      <Tabs label="Protection tool" value={tab} onChange={setTab} options={TABS} />
      <div className="mt">
        {tab === 'policies' && <Policies />}{tab === 'life' && <LifeCover />}{tab === 'health' && <HealthCover />}
        {tab === 'term' && <TermTool />}{tab === 'docs' && <Docs />}{tab === 'family' && <Family />}
      </div>
    </div>
  );
}

function Policies() {
  const cur = useSettings().settings.currency;
  const [ps, setPs] = usePersisted<Policy[]>('protect.policies', [{ name: 'Health', insurer: '', premium: 0, renewOn: '' }]);
  const rows = policyRenewals(ps, new Date());
  const set = (i: number, p: Partial<Policy>) => setPs(ps.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const tone = { overdue: 'neg', soon: 'warn', ok: 'pos' } as const;
  return (
    <div className="stack">
      <Card title="Policies and renewal dates" subtitle="Add each policy once. The list below shows what is due first.">
        <div className="table-wrap"><table className="table"><thead><tr><th>Policy</th><th>Insurer</th><th className="num">Yearly premium</th><th>Renews on</th><th /></tr></thead>
          <tbody>{ps.map((p, i) => (
            <tr key={i}>
              <td><input className="input" aria-label={`Policy ${i + 1} name`} value={p.name} onChange={(e) => set(i, { name: e.target.value })} /></td>
              <td><input className="input" aria-label={`Policy ${i + 1} insurer`} value={p.insurer} onChange={(e) => set(i, { insurer: e.target.value })} /></td>
              <td><NumberField compact ariaLabel={`${p.name} premium`} value={p.premium} min={0} onChange={(v) => set(i, { premium: n(v) })} /></td>
              <td><input className="input" type="date" aria-label={`${p.name} renewal date`} value={p.renewOn} onChange={(e) => set(i, { renewOn: e.target.value })} /></td>
              <td><button className="btn sm ghost" aria-label={`Remove ${p.name}`} onClick={() => setPs(ps.filter((_, j) => j !== i))}><Trash2 size={14} aria-hidden="true" /></button></td>
            </tr>))}</tbody></table></div>
        <button className="btn sm mt" onClick={() => setPs([...ps, { name: '', insurer: '', premium: 0, renewOn: '' }])}><Plus size={14} aria-hidden="true" /> Add a policy</button>
      </Card>
      <Kpi label="Total premiums a year" value={fmtMoney(yearlyPremiums(ps), cur)} />
      <Card title="What is due" flush><div className="table-wrap"><table className="table"><thead><tr><th>Policy</th><th>Renews</th><th>Status</th></tr></thead>
        <tbody>{rows.filter((r) => r.name || r.renewOn).map((r, i) => (
          <tr key={i}><td>{r.name || '—'}</td><td>{r.renewOn || 'No date'}</td>
            <td>{r.daysLeft === null ? <span className="faint">Add a date</span> : <Badge tone={tone[r.status]}>{r.status === 'overdue' ? `Overdue by ${-r.daysLeft} days` : r.status === 'soon' ? `Due in ${r.daysLeft} days` : `In ${r.daysLeft} days`}</Badge>}</td></tr>))}</tbody></table></div></Card>
    </div>
  );
}

function LifeCover() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('protect.life', { annualIncome: 1_000_000, yearsToCover: 10, debts: 2_000_000, savings: 1_000_000, existingCover: 0 });
  const r = lifeCoverNeed(v);
  const f = (k: keyof typeof v, label: string, hint?: string) => <NumberField label={label} value={v[k]} min={0} hint={hint} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="How much life cover?" subtitle="Enough for your family to replace your income and clear your debts">
        <div className="grid cols-3">{f('annualIncome', 'Your income a year')}{f('yearsToCover', 'Years your family would need it', 'Until children are independent, often 10 to 20.')}{f('debts', 'Debts to clear')}{f('savings', 'Savings and investments you already have')}{f('existingCover', 'Life cover you already have')}</div>
      </Card>
      <div className="grid cols-3"><Kpi label="Total need" value={fmtMoney(r.need, cur)} /><Kpi label="Cover still missing" value={fmtMoney(r.gap, cur)} /><Kpi label="Status" value={r.covered ? 'Covered' : 'Gap'} /></div>
      <p className="faint" style={{ fontSize: 12.5 }}>A rule-of-thumb estimate. A term plan is usually the cheapest way to fill a gap; an adviser can refine it.</p>
    </div>
  );
}

function HealthCover() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('protect.health', { members: 4, perPerson: 500000, existing: 1_000_000 });
  const r = healthCoverGap(v);
  return (
    <div className="stack">
      <Card title="Health cover gap" subtitle="Medical bills in big cities can run high, so set the amount per person yourself">
        <div className="grid cols-3">
          <NumberField label="People to cover" value={v.members} min={1} onChange={(x) => setV({ ...v, members: n(x) })} />
          <NumberField label="Cover you want per person" value={v.perPerson} min={0} onChange={(x) => setV({ ...v, perPerson: n(x) })} />
          <NumberField label="Cover you have in total" value={v.existing} min={0} onChange={(x) => setV({ ...v, existing: n(x) })} />
        </div>
      </Card>
      <div className="grid cols-3"><Kpi label="Wanted in total" value={fmtMoney(r.recommended, cur)} /><Kpi label="Missing" value={fmtMoney(r.gap, cur)} /><Kpi label="Status" value={r.enough ? 'Enough' : 'Short'} /></div>
    </div>
  );
}

function TermTool() {
  const cur = useSettings().settings.currency;
  const [v, setV] = usePersisted('protect.term', { termPremium: 12000, endowPremium: 100000, years: 20, endowMaturity: 3_000_000, investReturnPct: 10 });
  const r = termVsEndowment(v);
  const f = (k: keyof typeof v, label: string) => <NumberField label={label} value={v[k]} min={0} onChange={(x) => setV({ ...v, [k]: n(x) })} />;
  return (
    <div className="stack">
      <Card title="Term plan or endowment?" subtitle="Cover through a cheap term plan and invest the rest, or pay more for a plan that returns money at the end">
        <div className="grid cols-3">{f('termPremium', 'Term plan premium a year')}{f('endowPremium', 'Endowment premium a year')}{f('years', 'Years')}{f('endowMaturity', 'Endowment pays at the end')}{f('investReturnPct', 'Return you assume on investing (% a year)')}</div>
      </Card>
      <div className="grid cols-3">
        <Kpi label="Endowment’s real return" value={`${r.endowReturnPct.toFixed(1)}% a year`} />
        <Kpi label="Term + invest the difference" value={fmtMoney(r.termAndInvest, cur)} />
        <Kpi label="Endowment pays" value={fmtMoney(r.endowMaturity, cur)} />
      </div>
      <Callout tone="info" title={r.termWins ? 'Term plan plus investing comes out ahead on these numbers' : 'The endowment comes out ahead on these numbers'}>
        The endowment’s return is fixed by the plan, while investing is an assumption you typed and can fall short. The endowment cover is usually smaller than a term plan’s.
      </Callout>
    </div>
  );
}

const DOCS = ['Will written and signed', 'Nominee named on every bank account', 'Nominee named on insurance policies', 'Nominee named on investments and retirement funds', 'Where the original papers are kept is written down',
  'A trusted person knows how to find them', 'Digital accounts and passwords are in a safe place', 'Property papers in one folder', 'Loan and card details listed', 'Medical history and doctors listed'];
function Docs() {
  const [done, setDone] = usePersisted<Record<string, boolean>>('protect.docs', {});
  const [where, setWhere] = usePersisted<Record<string, string>>('protect.where', {});
  const count = DOCS.filter((d) => done[d]).length;
  return (
    <div className="stack">
      <Card title="Nominees and important papers" subtitle={`${count} of ${DOCS.length} done`}>
        {DOCS.map((d) => (
          <div key={d} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '6px 0', flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', flex: '1 1 260px' }}>
              <input type="checkbox" checked={!!done[d]} onChange={(e) => setDone({ ...done, [d]: e.target.checked })} /> {d}
            </label>
            <input className="input" style={{ flex: '1 1 180px' }} aria-label={`Where is: ${d}`} placeholder="Where is it kept?" value={where[d] ?? ''} onChange={(e) => setWhere({ ...where, [d]: e.target.value })} />
          </div>))}
      </Card>
    </div>
  );
}

function Family() {
  const [v, setV] = usePersisted('protect.family', { name: '', contact1: '', contact2: '', doctor: '', lawyer: '', adviser: '', notes: '' });
  const [where] = usePersisted<Record<string, string>>('protect.where', {});
  const [ps] = usePersisted<Policy[]>('protect.policies', []);
  const f = (k: keyof typeof v, label: string) => <Field label={label}><input className="input" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>;
  return (
    <div className="stack">
      <Card title="Family sheet" subtitle="Fill in, then print and keep it with your papers" className="no-print">
        <div className="grid cols-3">{f('name', 'Your name')}{f('contact1', 'Emergency contact 1')}{f('contact2', 'Emergency contact 2')}{f('doctor', 'Family doctor')}{f('lawyer', 'Lawyer')}{f('adviser', 'Financial adviser')}</div>
        <Field label="Anything else your family should know"><textarea className="input" rows={3} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} /></Field>
        <button className="btn mt" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print</button>
      </Card>
      <Card title={`What my family needs to know${v.name ? ` — ${v.name}` : ''}`}>
        <p style={{ marginTop: 0 }}>Emergency contacts: {[v.contact1, v.contact2].filter(Boolean).join(' · ') || '—'}</p>
        <p>Doctor: {v.doctor || '—'} · Lawyer: {v.lawyer || '—'} · Adviser: {v.adviser || '—'}</p>
        <h4>Policies</h4>
        {ps.filter((p) => p.name).length ? <ul>{ps.filter((p) => p.name).map((p, i) => <li key={i}>{p.name}{p.insurer ? `, ${p.insurer}` : ''}{p.renewOn ? `, renews ${p.renewOn}` : ''}</li>)}</ul> : <p className="faint">No policies listed.</p>}
        <h4>Where papers are kept</h4>
        {Object.entries(where).filter(([, w]) => w).length ? <ul>{Object.entries(where).filter(([, w]) => w).map(([d, w]) => <li key={d}>{d}: {w}</li>)}</ul> : <p className="faint">Nothing noted yet.</p>}
        {v.notes && <><h4>Notes</h4><p>{v.notes}</p></>}
      </Card>
    </div>
  );
}
