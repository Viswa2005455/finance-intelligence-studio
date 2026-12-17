import { useState } from 'react';
import { Callout, Card, Field } from './ui';
import { fmtMoney } from '../lib/format';
import type { Txn } from '../lib/ledger';
import { compareMonths, incomeLetter, incomeSummary, plainSummary, savingsRateTrend, shareFormatter } from '../lib/reportsFor';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

/** Extra report views: compare two months, savings rate by month, and a share-safe income summary. */
export function ReportsFor({ ym }: { ym: string }) {
  const cur = useSettings().settings.currency;
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [other, setOther] = useState('');
  const [mode, setMode] = useState<'exact' | 'round' | 'hide'>('exact');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const share = shareFormatter(mode, fmt);
  const months = [...new Set(txns.map((t) => t.date.slice(0, 7)))].sort();
  const cmpWith = other || months.filter((m) => m < ym).slice(-1)[0] || '';
  const cmp = cmpWith ? compareMonths(txns, cmpWith, ym) : null;
  const trend = savingsRateTrend(txns, 12);
  const letter = incomeLetter(incomeSummary(txns, ym, 6), share, name);
  const copy = async () => { try { await navigator.clipboard.writeText(letter); setMsg('Copied.'); } catch { setMsg('Could not copy. Select the text and copy it.'); } };

  return (
    <>
      <Card title="In plain words" subtitle="One paragraph you can paste anywhere.">
        <p style={{ margin: 0 }}>{plainSummary(txns, ym, share)}</p>
      </Card>
      <Card title="Compare with another month" subtitle="Pick any month to see what changed.">
        <Field label="Compare this month with">
          <select className="input" aria-label="Month to compare with" value={cmpWith} onChange={(e) => setOther(e.target.value)}>
            {months.filter((m) => m !== ym).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </Field>
        {cmp ? (
          <>
            <p>Income {cmp.incomeChange >= 0 ? 'rose' : 'fell'} by {fmt(Math.abs(cmp.incomeChange))}. Spending {cmp.spendingChange >= 0 ? 'rose' : 'fell'} by {fmt(Math.abs(cmp.spendingChange))}. Savings {cmp.savedChange >= 0 ? 'rose' : 'fell'} by {fmt(Math.abs(cmp.savedChange))}.</p>
            <ul>{cmp.cats.slice(0, 5).map((c) => <li key={c.name}>{c.name}: {fmt(c.a)} to {fmt(c.b)} ({c.change >= 0 ? '+' : '-'}{fmt(Math.abs(c.change))})</li>)}</ul>
          </>
        ) : <Callout tone="info">Add entries in two different months to compare them.</Callout>}
      </Card>
      <Card title="Savings rate by month" subtitle="The share of income you kept, last 12 months.">
        {trend.length ? <ul>{trend.map((x) => <li key={x.ym}>{x.ym}: {x.ratePct}%</li>)}</ul> : <Callout tone="info">No months to show yet.</Callout>}
      </Card>
      <Card title="Income summary for a bank, landlord or visa form" subtitle="Average of the earlier months. Choose how exact the numbers should be before you share it.">
        <Field label="Your name (optional)"><input className="input" aria-label="Name on the summary" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Amounts">
          <select className="input" aria-label="How exact amounts are" value={mode} onChange={(e) => setMode(e.target.value as 'exact' | 'round' | 'hide')}>
            <option value="exact">Exact</option><option value="round">Rounded</option><option value="hide">Hidden</option>
          </select>
        </Field>
        <textarea className="input" readOnly rows={10} aria-label="Income summary text" value={letter} style={{ width: '100%' }} />
        <button className="btn" onClick={copy}>Copy summary</button>
        {msg && <p role="status">{msg}</p>}
      </Card>
    </>
  );
}
