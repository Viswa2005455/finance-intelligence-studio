import { Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Card, Kpi, PageHeader } from '../components/ui';
import type { Bill } from '../lib/bills';
import type { Limits } from '../lib/budgetVs';
import { fmtMoney } from '../lib/format';
import type { Goal } from '../lib/goals';
import type { Invoice } from '../lib/invoices';
import type { Txn } from '../lib/ledger';
import type { Expense } from '../lib/shared';
import { searchAll, todayAlerts, type Level } from '../lib/today';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

const TONE: Record<Level, 'neg' | 'warn' | 'accent'> = { urgent: 'neg', soon: 'warn', note: 'accent' };
const WORD: Record<Level, string> = { urgent: 'Now', soon: 'Soon', note: 'Note' };

/** What needs attention today, across bills, invoices, budgets and goals, plus one search box for everything you have typed. */
export function Today() {
  const cur = useSettings().settings.currency;
  const fmt = (n: number) => fmtMoney(n, cur, 0);
  const [bills] = usePersisted<Bill[]>('bills.list', []);
  const [invoices] = usePersisted<Invoice[]>('invoices.list', []);
  const [goals] = usePersisted<Goal[]>('goals.list', []);
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [limits] = usePersisted<Limits>('budgetvs.limits', {});
  const [shared] = usePersisted<Expense[]>('shared.expenses', []);
  const [q, setQ] = useState('');
  const t = new Date().toISOString().slice(0, 10);
  const src = { bills, invoices, goals, txns, limits };
  const alerts = todayAlerts(src, t, fmt);
  const hits = searchAll(q, { ...src, shared }, fmt);
  const count = (l: Level) => alerts.filter((a) => a.level === l).length;
  const nothing = bills.length + invoices.length + goals.length + txns.length === 0;

  return (
    <div className="page">
      <PageHeader title="Today" badge={<Badge tone="accent">On this device</Badge>}
        subtitle="Everything that needs attention now, gathered from Bills, Invoices, Budget vs actual and Savings goals. Tap a line to open its page." />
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
              <Link to={a.page} className="row" style={{ gap: 10, padding: '12px 16px', textDecoration: 'none', color: 'inherit', minHeight: 44 }}>
                <Badge tone={TONE[a.level]}>{WORD[a.level]}</Badge><span>{a.text}</span>
              </Link>
            </li>))}</ul>)}
      </Card>
      <Card title="Search everything" subtitle="Looks through Money log, Bills, Invoices, Savings goals and Shared expenses.">
        <div className="row" style={{ gap: 8 }}>
          <Search size={16} aria-hidden="true" />
          <input className="input" type="search" aria-label="Search everything" placeholder="Try a name, shop or trip" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1 }} />
        </div>
        {q.trim().length >= 2 && (hits.length === 0 ? <p className="faint mt" style={{ marginBottom: 0 }}>No matches for “{q.trim()}”.</p> : (
          <ul className="mt" style={{ margin: '12px 0 0', paddingLeft: 0, listStyle: 'none' }}>{hits.map((h, k) => (
            <li key={k} style={{ padding: '6px 0' }}><Link to={h.page}><Badge tone="accent">{h.label}</Badge></Link> <span>{h.text}</span>{h.date && <span className="faint" style={{ fontSize: 12 }}> · {h.date}</span>}</li>))}</ul>))}
      </Card>
    </div>
  );
}
