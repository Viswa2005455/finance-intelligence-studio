import { ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DueSoonBanner } from '../components/DueSoonBanner';
import { PhotoReader } from '../components/PhotoReader';
import { ocrLinesToRows } from '../lib/ocr';
import { AssumptionNote, RuleNote } from '../components/Trust';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader, Tabs } from '../components/ui';
import { fmtMoney, fmtNum } from '../lib/format';
import {
  addMonths, consistencyChecks, DEFAULT_SHOCK, dueReviews, healthScore, LIFE_EVENTS, monthlyBurn, parseStatement, runwayMonths,
  spendingSummary, stressTest, type AssumptionKind, type Decision, type MoneyProfile, type Shock,
} from '../lib/money';
import { loadJournal, saveJournal, savedXirrPct, useProfile } from '../lib/profile';
import { TAB_HELP } from '../lib/sectionHelp';
import { useSettings } from '../lib/settings';
import { loadRaw, save } from '../lib/storage';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

type Tab = 'week' | 'profile' | 'score' | 'runway' | 'events' | 'journal' | 'spend';
const TABS: { value: Tab; label: string }[] = [
  { value: 'week', label: 'This week' }, { value: 'profile', label: 'My profile' }, { value: 'score', label: 'Health score' },
  { value: 'runway', label: 'Runway & stress test' }, { value: 'events', label: 'Life events' }, { value: 'journal', label: 'Decision journal' },
  { value: 'spend', label: 'Spending from a statement' },
];
const today = () => localToday();
const months = (m: number) => (Number.isFinite(m) ? `${fmtNum(m, 1)} months` : 'No limit');

/** One place for a person's or household's money: enter the profile once and every part here, and the tools that offer
 * "Use my profile", read it. Everything is kept in this browser. */
export function MyMoney() {
  const [tab, setTab] = useState<Tab>(() => loadRaw<Tab>('fis.mm.tab', 'week'));
  const [p, setP] = useProfile();
  return (
    <div className="page">
      <PageHeader title="My Money" badge={<Badge tone="accent">Personal & household</Badge>}
        subtitle="Enter your money profile once. Your health score, emergency runway, stress test and life-event plans all use it. Kept only in this browser." />
      <Tabs label="My Money" help={TAB_HELP.mymoney} value={tab} onChange={(t) => { setTab(t); save('fis.mm.tab', t); }} options={TABS} />
      <div className="mt">
        {tab === 'week' && <WeekTab p={p} go={(t) => { setTab(t); save('fis.mm.tab', t); }} />}
        {tab === 'profile' && <ProfileTab p={p} setP={setP} />}
        {tab === 'score' && <ScoreTab p={p} />}
        {tab === 'runway' && <RunwayTab p={p} />}
        {tab === 'events' && <EventsTab />}
        {tab === 'journal' && <JournalTab />}
        {tab === 'spend' && <SpendTab />}
      </div>
      <div className="mt"><Callout tone="info">These are calculations on the figures you enter, with stated rules of thumb. They are not financial advice; for decisions that matter, check with a qualified adviser.</Callout></div>
    </div>
  );
}

// ---------------------------------------------------------------- this week
function WeekTab({ p, go }: { p: MoneyProfile; go: (t: Tab) => void }) {
  const cur = useSettings().settings.currency;
  const h = healthScore(p);
  const run = runwayMonths(p);
  const checks = consistencyChecks(p, savedXirrPct());
  const due = dueReviews(loadJournal(), today());
  const weakest = [...h.parts].sort((a, b) => a.points / a.max - b.points / b.max)[0];
  return (
    <div className="stack">
      <div className="grid cols-4">
        <Kpi label="Money health score" value={`${Math.round(h.total)} / 100`} delta={h.grade} deltaTone={h.total >= 60 ? 'pos' : 'neg'}
          how={<>Six parts: emergency fund 20, loan burden 20, saving rate 20, life cover 15, health cover 10, retirement 15. Open <b>Health score</b> for each part.</>} />
        <Kpi label="Emergency runway" value={months(run)} delta={run >= 6 ? 'Six months or more' : 'Below the usual six months'} deltaTone={run >= 6 ? 'pos' : 'neg'}
          how={<>Cash and deposits {fmtMoney(p.cashSavings, cur)} ÷ monthly costs and instalments {fmtMoney(monthlyBurn(p), cur)}.</>} />
        <Kpi label="Spare each month" value={fmtMoney(p.incomeMonthly + p.partnerIncomeMonthly - monthlyBurn(p) - p.monthlyInvesting, cur)}
          how={<>Household income − living costs − loan instalments − monthly investing.</>} />
        <Kpi label="Decisions to review" value={String(due.length)} delta={due.length ? 'Due now' : 'None due'} deltaTone={due.length ? 'neg' : 'muted'} />
      </div>
      <Callout tone="success" title={`One thing to do this week: ${weakest.name.toLowerCase()}`}>{weakest.fix} <span className="faint">({weakest.why})</span></Callout>
      {checks.length > 0 && (
        <Card title="Things that do not add up" subtitle="Your own figures disagree with each other, or an assumption looks too hopeful">
          <ul className="summary-list">{checks.map((c) => <li key={c.text}><Badge tone={c.level === 'error' ? 'neg' : c.level === 'warn' ? 'warn' : 'info'}>{c.level === 'error' ? 'Fix' : c.level === 'warn' ? 'Check' : 'Note'}</Badge> {c.text}{c.to && <> <Link to={c.to}>Open</Link></>}</li>)}</ul>
        </Card>
      )}
      {due.length > 0 && <Callout tone="warn" title="Decisions ready to review">{due.map((d) => d.title).join(', ')}. <button type="button" className="btn sm" onClick={() => go('journal')}>Review them</button></Callout>}
      <DueSoonBanner />
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={() => go('profile')}>Update my profile</button>
        <button type="button" className="btn" onClick={() => go('runway')}>Run the stress test</button>
        <button type="button" className="btn" onClick={() => go('events')}>Plan for a life event</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- profile
const FIELDS: { group: string; items: { k: keyof MoneyProfile; label: string; hint?: string; check?: AssumptionKind }[] }[] = [
  { group: 'You', items: [{ k: 'age', label: 'Your age' }, { k: 'retireAge', label: 'Age you want to retire' }, { k: 'dependants', label: 'People who depend on your income' }] },
  { group: 'Income each month', items: [{ k: 'incomeMonthly', label: 'Your take-home pay' }, { k: 'partnerIncomeMonthly', label: 'Partner’s take-home pay', hint: 'Leave 0 if you plan alone.' }] },
  { group: 'Spending each month', items: [{ k: 'expensesMonthly', label: 'Living costs', hint: 'Food, rent, bills, school, transport. Not loan instalments.' }, { k: 'emiMonthly', label: 'All loan instalments' }, { k: 'monthlyInvesting', label: 'Investing each month', hint: 'SIPs, provident fund top-ups, recurring deposits.' }] },
  { group: 'What you have', items: [{ k: 'cashSavings', label: 'Cash and deposits', hint: 'Money you can reach within days.' }, { k: 'investments', label: 'Long-term investments', hint: 'Funds, shares, provident fund, pension.' }] },
  { group: 'Loans', items: [{ k: 'loanOutstanding', label: 'Total loan still owed' }, { k: 'loanRatePct', label: 'Average loan interest (%)', check: 'loanRate' }] },
  { group: 'Cover', items: [{ k: 'lifeCover', label: 'Life cover (sum assured)' }, { k: 'healthCover', label: 'Health cover for the family' }] },
  { group: 'Assumptions', items: [{ k: 'expectedReturnPct', label: 'Return you expect a year (%)', check: 'return' }, { k: 'inflationPct', label: 'Inflation a year (%)', check: 'inflation' }] },
];

function ProfileTab({ p, setP }: { p: MoneyProfile; setP: (p: MoneyProfile) => void }) {
  return (
    <div className="stack">
      {FIELDS.map((g) => (
        <Card key={g.group} title={g.group}>
          <div className="grid cols-3">
            {g.items.map((f) => (
              <div key={f.k}>
                <NumberField label={f.label} hint={f.hint} value={p[f.k]} min={0} onChange={(v) => setP({ ...p, [f.k]: v ?? 0 })} />
                {f.check && <AssumptionNote kind={f.check} value={p[f.k]} />}
              </div>
            ))}
          </div>
        </Card>
      ))}
      <Callout tone="info">Saved as you type, only in this browser. Calculators with a <b>Use my profile</b> button fill themselves from these figures.</Callout>
    </div>
  );
}

// ---------------------------------------------------------------- health score
const RULE_OF: Record<string, string> = { runway: 'emergency', debt: 'emi-share', saving: 'saving-rate', life: 'life-cover', health: 'health-cover' };

function ScoreTab({ p }: { p: MoneyProfile }) {
  const h = healthScore(p);
  return (
    <div className="stack">
      <Card title={`Your money health score: ${Math.round(h.total)} out of 100 (${h.grade})`} subtitle="Every point lost is explained, with what would win it back. The cut-offs are common rules of thumb, not a standard.">
        <div className="score-meter" role="img" aria-label={`Score ${Math.round(h.total)} out of 100`}><span style={{ width: `${h.total}%` }} /></div>
      </Card>
      {h.parts.map((x) => (
        <Card key={x.key} title={`${x.name}: ${fmtNum(x.points, 1)} of ${x.max}`}>
          <div className="score-bar" aria-hidden="true"><span style={{ width: `${(x.points / x.max) * 100}%` }} /></div>
          <p style={{ margin: '8px 0 4px' }}>{x.why}</p>
          {x.points < x.max - 0.05 && <p className="faint" style={{ margin: 0 }}><b>To improve:</b> {x.fix}</p>}
          {RULE_OF[x.key] && <RuleNote id={RULE_OF[x.key]} />}
        </Card>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- runway and stress test
function RunwayTab({ p }: { p: MoneyProfile }) {
  const cur = useSettings().settings.currency;
  const [shock, setShock] = usePersisted<Shock>('mm.shock', DEFAULT_SHOCK);
  const s = stressTest(p, shock);
  const run = runwayMonths(p, shock.partnerKeepsEarning);
  return (
    <div className="stack">
      <div className="grid cols-3">
        <Kpi label="If all income stopped today" value={months(runwayMonths(p))} how={<>Cash {fmtMoney(p.cashSavings, cur)} ÷ (living costs {fmtMoney(p.expensesMonthly, cur)} + instalments {fmtMoney(p.emiMonthly, cur)}).</>} />
        <Kpi label="If only your income stopped" value={months(runwayMonths(p, true))} how={<>As before, but your partner’s {fmtMoney(p.partnerIncomeMonthly, cur)} a month keeps coming in.</>} />
        <Kpi label="Months covered in the stress test" value={months(s.monthsCovered)} how={<>Cash ÷ (living costs after the price rise + the higher instalment{shock.partnerKeepsEarning ? ' − partner’s income' : ''}).</>} />
      </div>
      <Card title="Stress test: three shocks at once" subtitle="Income stops for a while, the loan rate rises and prices rise faster, all together">
        <div className="grid cols-4">
          <NumberField label="Months without income" value={shock.incomeStopMonths} min={0} max={36} onChange={(v) => setShock({ ...shock, incomeStopMonths: v ?? 0 })} />
          <NumberField label="Loan rate rise (points)" value={shock.rateRisePct} min={0} max={10} onChange={(v) => setShock({ ...shock, rateRisePct: v ?? 0 })} />
          <NumberField label="Inflation for the year (%)" value={shock.inflationPct} min={0} max={30} onChange={(v) => setShock({ ...shock, inflationPct: v ?? 0 })} />
          <Field label="Partner keeps earning?">
            <select className="input" value={shock.partnerKeepsEarning ? 'yes' : 'no'} onChange={(e) => setShock({ ...shock, partnerKeepsEarning: e.target.value === 'yes' })}>
              <option value="no">No, all income stops</option><option value="yes">Yes</option>
            </select>
          </Field>
        </div>
      </Card>
      <Card title="What changes" flush>
        <div className="table-wrap" tabIndex={0} style={{ border: 0 }}>
          <table className="data"><thead><tr><th>Item</th><th className="r">Now</th><th className="r">Under stress</th><th>Result</th></tr></thead>
            <tbody>{s.lines.map((l) => <tr key={l.name}><td>{l.name}<div className="faint" style={{ fontSize: 12 }}>{l.note}</div></td><td className="r">{fmtMoney(l.before, cur)}</td><td className="r">{fmtMoney(l.after, cur)}</td><td><Badge tone={l.ok ? 'pos' : 'neg'}>{l.ok ? 'Holds' : 'Breaks'}</Badge></td></tr>)}</tbody></table>
        </div>
      </Card>
      <Callout tone={s.survives ? 'success' : 'warn'} title={s.survives ? 'You get through all three shocks' : 'This combination would break the plan'}>
        {s.survives ? 'Your cash covers the gap and the higher costs. Keep the emergency fund topped up.' : `Ways to close the gap: build cash towards ${fmtMoney(monthlyBurn(p) * 6, cur)} (six months), cut living costs, or ask your lender about fixing the rate or extending the term.`}
        {Number.isFinite(run) && run < shock.incomeStopMonths ? ` The cash runs out after about ${fmtNum(run, 1)} months.` : ''}
      </Callout>
    </div>
  );
}

// ---------------------------------------------------------------- life events
function EventsTab() {
  const nav = useNavigate();
  const [open, setOpen] = useState<string>(LIFE_EVENTS[0].id);
  const ev = LIFE_EVENTS.find((e) => e.id === open) ?? LIFE_EVENTS[0];
  return (
    <div className="stack">
      <div className="event-picks" role="group" aria-label="Pick a life event">
        {LIFE_EVENTS.map((e) => <button key={e.id} type="button" className={`btn${e.id === open ? ' primary' : ''}`} aria-pressed={e.id === open} onClick={() => setOpen(e.id)}>{e.title}</button>)}
      </div>
      <Card title={ev.title} subtitle={ev.intro}>
        <ol className="playbook">
          {ev.steps.map((s, i) => (
            <li key={s.label}>
              <span className="playbook-n" aria-hidden="true">{i + 1}</span>
              <div className="grow"><b>{s.label}</b><div className="faint" style={{ fontSize: 13 }}>{s.why}</div></div>
              <button type="button" className="btn sm" onClick={() => { if (s.tabKey && s.tab) save(s.tabKey, s.tab); nav(s.to); }}>Open<ArrowRight size={14} /></button>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- decision journal
function JournalTab() {
  const [list, setListRaw] = useState<Decision[]>(loadJournal);
  const setList = (l: Decision[]) => { setListRaw(l); saveJournal(l); };
  const [title, setTitle] = useState('');
  const [expected, setExpected] = useState('');
  const [after, setAfter] = useState(6);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const due = dueReviews(list, today());
  const add = () => {
    if (!title.trim()) return;
    const d: Decision = { id: `${Date.now()}`, made: today(), title: title.trim(), expected: expected.trim(), reviewOn: addMonths(today(), after) };
    setList([d, ...list]);
    setTitle(''); setExpected('');
  };
  return (
    <div className="stack">
      <Card title="Record a decision" subtitle="Write what you decided and what you expect to happen. When the review date comes, compare it with what really happened: the fastest way to get better with money.">
        <div className="grid cols-3">
          <Field label="What did you decide?"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Prepay ₹2 lakh of the home loan" /></Field>
          <Field label="What do you expect?"><input className="input" value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="Loan ends 3 years sooner" /></Field>
          <Field label="Review after">
            <select className="input" value={after} onChange={(e) => setAfter(Number(e.target.value))}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>1 year</option><option value={24}>2 years</option></select>
          </Field>
        </div>
        <button type="button" className="btn primary mt" onClick={add} disabled={!title.trim()}>Save decision</button>
      </Card>
      {due.length > 0 && <Callout tone="warn" title={`${due.length} decision${due.length === 1 ? '' : 's'} ready to review`}>Write what actually happened below.</Callout>}
      {list.length === 0 && <Callout tone="info">No decisions yet. Record the next money decision you make; Finlight will remind you on the Overview when it is time to look back.</Callout>}
      {list.map((d) => {
        const isDue = !d.reviewedOn && d.reviewOn <= today();
        return (
          <Card key={d.id} title={d.title} subtitle={`Decided ${d.made} · review on ${d.reviewOn}`}
            actions={<button type="button" className="btn sm ghost" aria-label={`Delete ${d.title}`} onClick={() => { if (window.confirm('Delete this decision?')) setList(list.filter((x) => x.id !== d.id)); }}><Trash2 size={14} /></button>}>
            {d.expected && <p style={{ margin: '0 0 6px' }}><b>Expected:</b> {d.expected}</p>}
            {d.reviewedOn ? <p style={{ margin: 0 }}><CheckCircle2 size={14} className="pos" style={{ verticalAlign: -2 }} /> <b>What happened ({d.reviewedOn}):</b> {d.outcome}</p>
              : isDue ? (
                <div className="row" style={{ gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <Field label="What actually happened?"><input className="input" value={notes[d.id] ?? ''} onChange={(e) => setNotes({ ...notes, [d.id]: e.target.value })} /></Field>
                  <button type="button" className="btn primary sm" disabled={!(notes[d.id] ?? '').trim()} onClick={() => setList(list.map((x) => x.id === d.id ? { ...x, outcome: (notes[d.id] ?? '').trim(), reviewedOn: today() } : x))}>Mark reviewed</button>
                </div>
              ) : <p className="faint" style={{ margin: 0 }}>Not due yet.</p>}
          </Card>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------- spending from a statement
const SAMPLE_STATEMENT = `Date,Description,Amount
2025-01-01,SALARY ACME LTD,120000
2025-01-03,SWIGGY ORDER,-650
2025-01-05,NETFLIX.COM,-649
2025-01-07,HDFC HOME LOAN EMI,-30000
2025-01-10,BIGBASKET,-4200
2025-01-12,UBER TRIP,-380
2025-01-15,SIP AXIS MUTUAL FUND,-10000
2025-01-20,AIRTEL RECHARGE,-399
2025-02-01,SALARY ACME LTD,120000
2025-02-05,NETFLIX.COM,-649
2025-02-07,HDFC HOME LOAN EMI,-30000
2025-02-09,AMAZON PAY,-2800
2025-02-15,SIP AXIS MUTUAL FUND,-10000
2025-02-18,APOLLO PHARMACY,-760
2025-02-20,AIRTEL RECHARGE,-399`;

function SpendTab() {
  const cur = useSettings().settings.currency;
  const [text, setText] = usePersisted<string>('mm.stmt', SAMPLE_STATEMENT);
  const { txns, skipped } = useMemo(() => parseStatement(text), [text]);
  const s = useMemo(() => spendingSummary(txns), [txns]);
  return (
    <div className="stack">
      <Card title="Paste a bank or card statement" subtitle="Copy the rows from your bank’s CSV or Excel download: date, description, amount (spending negative), or date, description, debit, credit. A balance column at the end is fine. It is read only in this browser."
        actions={<PhotoReader label="Read a photo of a statement" onText={(t) => { const rows = ocrLinesToRows(t); setText(rows || t); }} />}>
        <Field label="Statement rows"><textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></Field>
        {skipped.length > 0 && <p className="faint" style={{ fontSize: 12.5 }}>{skipped.length} line(s) skipped, such as headers: <code>{skipped[0].slice(0, 60)}</code></p>}
      </Card>
      {txns.length > 0 && <>
        <div className="grid cols-4">
          <Kpi label="Money in" value={fmtMoney(s.moneyIn, cur)} />
          <Kpi label="Money out" value={fmtMoney(s.moneyOut, cur)} />
          <Kpi label="Left over" value={fmtMoney(s.net, cur)} deltaTone={s.net >= 0 ? 'pos' : 'neg'} delta={s.net >= 0 ? 'Saved' : 'Spent more than came in'} />
          <Kpi label="Months covered" value={String(s.months)} />
        </div>
        <Card title="Where the money went">
          <div className="cat-bars">
            {s.categories.map((c) => (
              <div key={c.name} className="cat-row">
                <span className="cat-name">{c.name}</span>
                <span className="cat-bar" aria-hidden="true"><span style={{ width: `${c.share}%` }} /></span>
                <span className="cat-val">{fmtMoney(c.total, cur)} <span className="faint">({fmtNum(c.share, 0)}%)</span></span>
              </div>
            ))}
          </div>
        </Card>
        {s.repeating.length > 0 && (
          <Card title="Payments that repeat every month" subtitle="Subscriptions and standing payments. Do you still use each one?">
            <ul className="summary-list">{s.repeating.map((r) => <li key={r.payee}><b>{r.payee}</b>: {fmtMoney(r.monthly, cur)} a month, about <b>{fmtMoney(r.yearly, cur)} a year</b> (seen {r.times} times)</li>)}</ul>
          </Card>
        )}
        <Callout tone="info">Categories come from words in each description, so some payments land in “Other and transfers”. Plain UPI or bank transfers to people cannot be categorised from the statement alone.</Callout>
      </>}
    </div>
  );
}
