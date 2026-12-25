import { MonthEnd } from '../components/MonthEnd';
import { Copy, Printer, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ReportsFor } from '../components/ReportsFor';
import { Badge, Callout, Card, Field, Kpi, PageHeader } from '../components/ui';
import type { Limits } from '../lib/budgetVs';
import { fmtMoney } from '../lib/format';
import type { Txn } from '../lib/ledger';
import { SECTIONS, buildExtras, buildReport, extrasText, highlights, monthName, reportText, type SectionKey } from '../lib/monthlyReport';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();

/** A one-page summary of a month from your Money log and budget limits. Print it, copy it, or share it as text. */
export function MonthlyReport() {
  const cur = useSettings().settings.currency;
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [limits] = usePersisted<Limits>('budgetvs.limits', {});
  const [ym, setYm] = usePersisted<string>('mreport.month', today().slice(0, 7));
  const [goals] = usePersisted<{ name: string; deposits: { date: string; amount: number }[] }[]>('goals.list', []);
  const [invoices] = usePersisted<{ customer: string; payments: { date: string; amount: number }[] }[]>('invoices.list', []);
  const [on, setOn] = usePersisted<SectionKey[]>('mreport.sections', SECTIONS.map((x) => x.key));
  const [msg, setMsg] = useState<string | null>(null);
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const r = buildReport(txns, limits, ym);
  const ex = buildExtras(txns, ym, goals, invoices);
  const text = reportText(r, fmt) + (r.cur.count > 0 ? extrasText(ex, on, fmt) : '');
  const has = (k: SectionKey) => on.includes(k);
  const wMax = Math.max(1, ...ex.weekday.map((d) => d.total));
  const notes = highlights(r, fmt);

  const copy = async () => { try { await navigator.clipboard.writeText(text); setMsg('Copied. Paste it into a message or note.'); } catch { setMsg('Could not copy automatically. Select the text in the box below and copy it.'); } };
  const share = async () => {
    try { await navigator.share({ title: `Money report, ${monthName(ym)}`, text }); setMsg(null); }
    catch (e) { if ((e as Error)?.name !== 'AbortError') setMsg('Sharing is not available here. Use Copy instead.'); }
  };

  return (
    <div className="page">
      <PageHeader title="Monthly report" badge={<Badge tone="accent">From your Money log</Badge>}
        subtitle="A one-page summary of the month: what came in and went out, where it went, what rose, and what went over budget."
        actions={<span className="row" style={{ gap: 8 }}>
          {typeof navigator !== 'undefined' && 'share' in navigator && <button className="btn" onClick={share}><Share2 size={15} aria-hidden="true" /> Share</button>}
          <button className="btn" onClick={copy}><Copy size={15} aria-hidden="true" /> Copy text</button>
          <button className="btn primary" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Print / PDF</button></span>} />
      <Field label="Month"><input className="input" type="month" aria-label="Month" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} /></Field>
      <fieldset className="row mt no-print" style={{ gap: 12, flexWrap: 'wrap', border: 0, padding: 0, fontSize: 14 }}>
        <legend className="faint" style={{ fontSize: 13, marginBottom: 4 }}>Extra sections to show, print and copy</legend>
        {SECTIONS.map((x) => (
          <label key={x.key} className="row" style={{ gap: 6 }}><input type="checkbox" checked={has(x.key)} onChange={(e) => setOn(e.target.checked ? [...on, x.key] : on.filter((k) => k !== x.key))} /> {x.label}</label>))}
      </fieldset>
      {msg && <div className="mt"><Callout tone="info">{msg}</Callout></div>}
      {r.cur.count === 0 ? (
        <div className="mt"><Callout tone="info" title={`Nothing logged for ${monthName(ym)}`}>Pick another month, or <Link to="/money-log">add entries in the Money log</Link>.</Callout></div>
      ) : (
        <div className="stack mt">
          <h2 style={{ margin: 0 }}>{monthName(ym)}</h2>
          <div className="grid cols-4">
            <Kpi label="Money in" value={fmt(r.cur.income)} /><Kpi label="Money out" value={fmt(r.cur.spending)} delta={r.spendingChangePct === null ? undefined : `${r.spendingChangePct >= 0 ? '+' : ''}${r.spendingChangePct.toFixed(0)}% vs last month`} deltaTone={r.spendingChangePct === null ? 'muted' : r.spendingChangePct > 0 ? 'neg' : 'pos'} />
            <Kpi label="Left over" value={fmt(r.cur.saved)} /><Kpi label="Saved from income" value={r.cur.income > 0 ? `${r.cur.savingsRatePct.toFixed(0)}%` : '—'} />
          </div>
          {notes.length > 0 && <Card title="In short"><ul className="summary-list">{notes.map((n) => <li key={n}>{n}</li>)}</ul></Card>}
          <div className="grid cols-2">
            <Card title="Where it went" flush><div className="table-wrap"><table className="table"><thead><tr><th>Category</th><th className="num">Spent</th><th className="num">Share</th></tr></thead>
              <tbody>{r.cur.categories.map((c) => <tr key={c.name}><td>{c.name}</td><td className="num">{fmt(c.total)}</td><td className="num">{c.pct.toFixed(0)}%</td></tr>)}</tbody></table></div></Card>
            <Card title="Biggest expenses" flush><div className="table-wrap"><table className="table"><thead><tr><th>Date</th><th>What</th><th className="num">Amount</th></tr></thead>
              <tbody>{r.top.map((t) => <tr key={t.id}><td>{t.date}</td><td>{t.note || t.category}</td><td className="num">{fmt(t.amount)}</td></tr>)}</tbody></table></div></Card>
          </div>
          <div className="grid cols-2">
            {has('weekday') && ex.weekday.some((d) => d.total > 0) && (
              <Card title="Spending by weekday">
                <div role="img" aria-label="Spending by weekday">{ex.weekday.map((d) => (
                  <div key={d.day} className="row" style={{ gap: 8, alignItems: 'center', fontSize: 13, marginBottom: 4 }}>
                    <span style={{ width: 36 }}>{d.day}</span>
                    <div style={{ flex: 1, height: 8, background: 'var(--border, #e5e7eb)', borderRadius: 4, overflow: 'hidden' }}><div style={{ width: `${(d.total / wMax) * 100}%`, height: '100%', background: '#4f6bed' }} /></div>
                    <span style={{ width: 90, textAlign: 'right' }}>{fmt(d.total)}</span></div>))}</div>
              </Card>)}
            {has('tags') && ex.tags.length > 0 && (
              <Card title="By tag" flush><div className="table-wrap"><table className="table"><thead><tr><th>Tag</th><th className="num">Entries</th><th className="num">Spent</th></tr></thead>
                <tbody>{ex.tags.map((t) => <tr key={t.tag}><td>#{t.tag}</td><td className="num">{t.count}</td><td className="num">{fmt(t.total)}</td></tr>)}</tbody></table></div></Card>)}
            {has('ytd') && ex.ytd.months > 0 && (
              <Card title={`Year so far, ${ym.slice(0, 4)}`} subtitle={`${ex.ytd.months} month${ex.ytd.months === 1 ? '' : 's'} with entries`}>
                <p style={{ margin: 0, fontSize: 14 }}>In {fmt(ex.ytd.income)} · Out {fmt(ex.ytd.spending)} · Left over <strong>{fmt(ex.ytd.saved)}</strong><br />Average spending {fmt(ex.ytd.avgSpending)} a month.</p>
              </Card>)}
            {has('lastyear') && ex.lastyear && (
              <Card title={`Compared with ${monthName(ex.lastyear.ym)}`}>
                <p style={{ margin: 0, fontSize: 14 }}>Then you spent {fmt(ex.lastyear.spending)}.{ex.lastyear.spendingChangePct !== null ? ` This month is ${ex.lastyear.spendingChangePct >= 0 ? 'up' : 'down'} ${Math.abs(ex.lastyear.spendingChangePct).toFixed(0)}%.` : ''}</p>
              </Card>)}
            {has('goals') && ex.goals.length > 0 && (
              <Card title="Put into savings goals"><ul className="summary-list">{ex.goals.map((g) => <li key={g.name}>{g.name}: {fmt(g.amount)}</li>)}</ul></Card>)}
            {has('invoices') && ex.invoices.count > 0 && (
              <Card title="Invoice payments received"><p style={{ margin: 0, fontSize: 14 }}>{fmt(ex.invoices.total)} from {ex.invoices.count} payment{ex.invoices.count === 1 ? '' : 's'}.</p></Card>)}
          </div>
          {r.over.length > 0 && <Callout tone="warn" title="Over budget">{r.over.map((o) => `${o.category} by ${fmt(-o.left)}`).join(', ')}.</Callout>}
          <Card title="Text version" subtitle="What Copy and Share send"><textarea className="input" readOnly rows={Math.min(14, text.split('\n').length + 1)} aria-label="Report text" value={text} style={{ width: '100%', fontFamily: 'inherit' }} /></Card>
        </div>)}
      <MonthEnd ym={ym} todayISO={today()} />
      <ReportsFor ym={ym} />
      <p className="faint mt" style={{ fontSize: 12.5 }}>Built only from entries you logged. Nothing leaves your device unless you copy or share it.</p>
    </div>
  );
}
