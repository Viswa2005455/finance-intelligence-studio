import { BellOff, CheckCircle2, Circle, FlaskConical, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Callout, Card, Kpi, PageHeader } from '../components/ui';
import { addSample, checklist, dailySummary, hasSample, pruneHidden, removeSample, snoozeUntil, visibleAlerts, type Store } from '../lib/starter';
import type { Bill } from '../lib/bills';
import type { Limits } from '../lib/budgetVs';
import { fmtMoney } from '../lib/format';
import type { Goal } from '../lib/goals';
import type { Invoice } from '../lib/invoices';
import type { Txn } from '../lib/ledger';
import type { Expense, Group } from '../lib/shared';
import { searchAll, todayAlerts, type Level } from '../lib/today';
import { useSettings } from '../lib/settings';
import { TodayPlus } from '../components/TodayPlus';
import { pushRecent } from '../lib/todayPlus';
import { usePersisted } from '../lib/usePersisted';
import { AlertSettings, TodayNudges, type AlertPrefs } from '../components/TodayExtras';
import { arrange, moreAlerts } from '../lib/todayMore';
import type { Account, Transfer } from '../lib/ledgerPlus';
import type { Med, Fee, Appliance } from '../lib/household';
import type { Holding, DebtItem } from '../lib/portfolio';
import { localToday } from '../lib/localDate';

const TONE: Record<Level, 'neg' | 'warn' | 'accent'> = { urgent: 'neg', soon: 'warn', note: 'accent' };
const WORD: Record<Level, string> = { urgent: 'Now', soon: 'Soon', note: 'Note' };

/** What needs attention today, across bills, invoices, budgets and goals, plus one search box for everything you have typed. */
export function Today() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 0);
  const [bills, setBills] = usePersisted<Bill[]>('bills.list', []);
  const [invoices, setInvoices] = usePersisted<Invoice[]>('invoices.list', []);
  const [goals, setGoals] = usePersisted<Goal[]>('goals.list', []);
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [limits, setLimits] = usePersisted<Limits>('budgetvs.limits', {});
  const [hidden, setHidden] = usePersisted<Record<string, string>>('today.hidden', {});
  const [setupOff, setSetupOff] = usePersisted<boolean>('today.setupOff', false);
  const [msg, setMsg] = useState<string | null>(null);
  const [groups] = usePersisted<Group[] | null>('shared.groups', null);
  const [oldShared] = usePersisted<Expense[]>('shared.expenses', []); // used until the Shared expenses page has made its first group
  const shared = groups?.length ? groups.flatMap((g) => g.expenses) : oldShared;
  const [q, setQ] = useState('');
  const [recent, setRecent] = usePersisted<string[]>('today.recent', []);
  const t = localToday();
  const src = { bills, invoices, goals, txns, limits };
  const [prefs, setPrefs] = usePersisted<AlertPrefs>('today.alertPrefs', { off: [], order: [] });
  const [meds] = usePersisted<Med[]>('household.meds', []);
  const [fees] = usePersisted<Fee[]>('household.fees', []);
  const [appliances] = usePersisted<Appliance[]>('household.appliances', []);
  const [holdings] = usePersisted<Holding[]>('holdings.list', []);
  const [debts] = usePersisted<DebtItem[]>('holdings.debts', []);
  const [accounts] = usePersisted<Account[]>('ledger.accounts', []);
  const [transfers] = usePersisted<Transfer[]>('ledger.transfers', []);
  const [lowBalance] = usePersisted<number | null>('ledger.low', null);
  const [layout, setLayout] = usePersisted<'full' | 'compact'>('today.layout', 'full');
  const allAlerts = arrange([...todayAlerts(src, t, fmt), ...moreAlerts({ txns, meds, fees, appliances, holdings, debts, accounts, transfers, lowBalance }, t, fmt)], prefs.off, prefs.order);
  const alerts = visibleAlerts(allAlerts, hidden, t);
  const hiddenCount = allAlerts.length - alerts.length;
  const store: Store = { txns, bills, goals, invoices, limits };
  const apply = (n: Store) => { setTxns(n.txns); setBills(n.bills); setGoals(n.goals); setInvoices(n.invoices); setLimits(n.limits); };
  const steps = checklist(store);
  const day = dailySummary(store, t);
  const sample = hasSample(store);
  const hide = (text: string, days: number) => setHidden({ ...pruneHidden(hidden, t), [text]: snoozeUntil(t, days) });
  const hits = searchAll(q, { ...src, shared }, fmt);
  const count = (l: Level) => alerts.filter((a) => a.level === l).length;
  const nothing = bills.length + invoices.length + goals.length + txns.length === 0;

  return (
    <div className="page">
      <PageHeader title="Today" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Everything that needs attention now, gathered from Bills, Invoices, Budget vs actual and Savings goals. Tap a line to open its page." />
      <div className="row" style={{ gap: 8, justifyContent: 'flex-end' }}><label className="row" style={{ gap: 6, fontSize: 13 }}>Layout <select className="input compact" aria-label="Today layout" value={layout} onChange={(e) => setLayout(e.target.value as 'full' | 'compact')}><option value="full">Full</option><option value="compact">Compact (alerts only)</option></select></label></div>
      {layout === 'full' && <div className="grid cols-3">
        <Kpi label="Spent yesterday" value={fmt(day.spentYesterday)} />
        <Kpi label="Spent today so far" value={fmt(day.spentToday)} />
        <Kpi label="Safe to spend a day" value={day.perDay === null ? '—' : fmt(day.perDay)} hint={day.perDay === null ? 'Set budget limits to see this' : `${day.daysLeft} days left in the month, budgeted categories only`} />
      </div>}
      <TodayNudges txns={txns} goals={goals} t={t} fmt={fmt} alertCount={alerts.length} counts={{ budgets: Object.keys(limits).length, goals: goals.length, bills: bills.length }} />
      <TodayPlus t={t} />
      {msg && <Callout tone="success">{msg}</Callout>}
      {!setupOff && steps.some((x) => !x.done) && (
        <Card title="Get set up" subtitle={`${steps.filter((x) => x.done).length} of ${steps.length} done`} actions={<button className="btn sm ghost" onClick={() => setSetupOff(true)}>Hide</button>}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{steps.map((x) => (
            <li key={x.key} className="row" style={{ gap: 8, padding: '6px 0' }}>{x.done ? <CheckCircle2 size={16} color="#16a34a" aria-label="Done" /> : <Circle size={16} aria-label="Not done" />}<Link to={x.page}>{x.text}</Link></li>))}</ul>
          <div className="row mt" style={{ gap: 8, flexWrap: 'wrap' }}>
            {!sample ? <button className="btn" onClick={() => { apply(addSample(store, t)); setMsg('Sample data added. Every sample entry says (sample). Remove it from here any time.'); }}><FlaskConical size={14} aria-hidden="true" /> Try with sample data</button>
              : <button className="btn" onClick={() => { apply(removeSample(store, t)); setMsg('Sample data removed. Your own entries were kept.'); }}>Remove sample data</button>}
          </div>
        </Card>)}
      {sample && (setupOff || steps.every((x) => x.done)) && <Callout tone="info">Sample data is still in the app. <button className="btn sm" onClick={() => { apply(removeSample(store, t)); setMsg('Sample data removed. Your own entries were kept.'); }}>Remove sample data</button></Callout>}
      <div className="grid cols-3">
        <Kpi label="Needs action now" value={String(count('urgent'))} deltaTone={count('urgent') ? 'neg' : undefined} />
        <Kpi label="Coming up soon" value={String(count('soon'))} />
        <Kpi label="Worth a look" value={String(count('note'))} />
      </div>
      <Card title="Needs attention" flush>
        {alerts.length === 0 ? (
          <p className="faint" style={{ padding: 16, margin: 0 }}>{nothing ? 'Nothing here yet. Add bills, invoices, a budget or a goal and anything that needs you will show up here.' : 'All clear. Nothing is overdue, over budget or behind plan.'}</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>{alerts.map((a, k) => (
            <li key={k} style={{ borderTop: k ? '1px solid var(--border, #e5e7eb)' : undefined }}>
              <div className="row" style={{ alignItems: 'center' }}>
                <Link to={a.page} className="row" style={{ gap: 10, padding: '12px 16px', textDecoration: 'none', color: 'inherit', minHeight: 44, flex: 1 }}>
                  <Badge tone={TONE[a.level]}>{WORD[a.level]}</Badge><span>{a.text}</span>
                </Link>
                <button className="btn sm ghost" aria-label={`Hide for 3 days: ${a.text}`} title="Hide for 3 days" onClick={() => hide(a.text, 3)} style={{ marginRight: 8 }}><BellOff size={14} aria-hidden="true" /></button>
              </div>
            </li>))}</ul>)}
      </Card>
      {hiddenCount > 0 && <p className="faint" style={{ fontSize: 13, margin: 0 }}>{hiddenCount} hidden for now. <button className="btn sm ghost" onClick={() => setHidden({})}>Show all</button></p>}
      <AlertSettings prefs={prefs} setPrefs={setPrefs} urgent={count('urgent')} />
      <Card title="Search everything" subtitle="Looks through Money log, Bills, Invoices, Savings goals and Shared expenses.">
        <div className="row" style={{ gap: 8 }}>
          <Search size={16} aria-hidden="true" />
          <input className="input" type="search" aria-label="Search everything" placeholder="Try a name, shop or trip" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => setRecent(pushRecent(recent, q))} style={{ flex: 1 }} />
        </div>
        {recent.length > 0 && q === '' && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><span className="faint">Recent:</span>{recent.map((r) => <button key={r} className="btn sm ghost" onClick={() => setQ(r)}>{r}</button>)}</div>}
        {q.trim().length >= 2 && (hits.length === 0 ? <p className="faint mt" style={{ marginBottom: 0 }}>No matches for “{q.trim()}”.</p> : (
          <ul className="mt" style={{ margin: '12px 0 0', paddingLeft: 0, listStyle: 'none' }}>{hits.map((h, k) => (
            <li key={k} style={{ padding: '6px 0' }}><Link to={h.page}><Badge tone="accent">{h.label}</Badge></Link> <span>{h.text}</span>{h.date && <span className="faint" style={{ fontSize: 12 }}> · {h.date}</span>}</li>))}</ul>))}
      </Card>
    </div>
  );
}
