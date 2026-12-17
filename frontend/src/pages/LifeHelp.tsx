/** Life-event planners with a checklist and cost list, a year-end checklist, and searchable help that works offline. */
import { useState } from 'react';
import { Printer } from 'lucide-react';
import { InstallHelp } from '../components/PhoneA11y';
import { Shortcuts } from '../components/TrustPanels';
import { Badge, Callout, Card, Field, NumberField, PageHeader, Tabs } from '../components/ui';
import { FAQ, MISTAKES, PLANS, searchFaq, yearEnd } from '../lib/lifeEvents';
import { useSettings } from '../lib/settings';
import { fmtMoney } from '../lib/format';
import { usePersisted } from '../lib/usePersisted';

type Tab = 'plans' | 'yearend' | 'help';
const TABS: { value: Tab; label: string }[] = [{ value: 'plans', label: 'Life-event planners' }, { value: 'yearend', label: 'Year-end checklist' }, { value: 'help', label: 'Help and questions' }];

export function LifeHelp() {
  const { settings } = useSettings();
  const [tab, setTab] = usePersisted<Tab>('lifehelp.tab', 'plans');
  const [pick, setPick] = usePersisted<string>('lifehelp.plan', PLANS[0].key);
  const [done, setDone] = usePersisted<Record<string, number[]>>('lifehelp.done', {});
  const [costs, setCosts] = usePersisted<Record<string, number>>('lifehelp.costs', {});
  const [ye, setYe] = usePersisted<number[]>('lifehelp.yearend', []);
  const [q, setQ] = useState('');
  const plan = PLANS.find((p) => p.key === pick) ?? PLANS[0];
  const ticked = done[plan.key] ?? [];
  const total = plan.costs.reduce((s, c) => s + (costs[`${plan.key}:${c}`] ?? 0), 0);
  const flip = (list: number[], i: number) => (list.includes(i) ? list.filter((x) => x !== i) : [...list, i]);
  return (
    <div className="page">
      <PageHeader title="Life events and help" subtitle="Plans for big moments, a year-end checklist, and answers to common questions. All kept on this device." />
      <Tabs label="Sections" value={tab} onChange={setTab} options={TABS} />
      {tab === 'plans' && <>
        <Field label="Choose a life event">
          <select className="input" aria-label="Life event" value={plan.key} onChange={(e) => setPick(e.target.value)}>{PLANS.map((p) => <option key={p.key} value={p.key}>{p.title}</option>)}</select>
        </Field>
        <Card title={plan.title} subtitle={plan.intro} actions={<><Badge tone="accent">{ticked.length} of {plan.steps.length} steps</Badge> <button className="btn sm" onClick={() => window.print()}><Printer size={14} aria-hidden="true" /> Print</button></>}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{plan.steps.map((s, i) => (
            <li key={s} style={{ padding: '3px 0' }}><label className="row" style={{ gap: 8 }}><input type="checkbox" checked={ticked.includes(i)} aria-label={s} onChange={() => setDone({ ...done, [plan.key]: flip(ticked, i) })} /> <span>{s}</span></label></li>))}</ul>
        </Card>
        <Card title="Cost list" subtitle="Type what you expect to pay for each item.">
          <div className="grid cols-3">{plan.costs.map((c) => <NumberField key={c} label={c} value={costs[`${plan.key}:${c}`] ?? 0} min={0} onChange={(v) => setCosts({ ...costs, [`${plan.key}:${c}`]: v ?? 0 })} />)}</div>
          <p style={{ marginBottom: 0 }}><strong>Total: {fmtMoney(total, settings.currency, 2)}</strong></p>
        </Card>
      </>}
      {tab === 'yearend' && (
        <Card title="Year-end checklist" subtitle={`${ye.length} of ${yearEnd.length} done`}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{yearEnd.map((s, i) => <li key={s} style={{ padding: '3px 0' }}><label className="row" style={{ gap: 8 }}><input type="checkbox" checked={ye.includes(i)} aria-label={s} onChange={() => setYe(flip(ye, i))} /> <span>{s}</span></label></li>)}</ul>
        </Card>)}
      {tab === 'help' && <>
        <Card title="Search the help" subtitle="Answers are on this page, with nothing sent anywhere.">
          <input className="input" type="search" aria-label="Search help" placeholder="Try: backup, phone, category" value={q} onChange={(e) => setQ(e.target.value)} />
          {searchFaq(q).length === 0 ? <p className="faint mt">No answer matches “{q}”. Try one word.</p> : searchFaq(q).map((f) => <div key={f.q} className="mt"><h3 style={{ margin: '0 0 2px', fontSize: 16 }}>{f.q}</h3><p style={{ margin: 0 }}>{f.a}</p></div>)}
          <p className="faint mt" style={{ marginBottom: 0 }}>{FAQ.length} questions answered.</p>
        </Card>
        <InstallHelp />
        <Shortcuts />
        <Card title="Common mistakes"><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7 }}>{MISTAKES.map((m) => <li key={m}>{m}</li>)}</ul></Card>
        <Callout tone="info">If something is wrong or confusing, tell us with the feedback button. Nothing is sent unless you press it.</Callout>
      </>}
    </div>
  );
}
