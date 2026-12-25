import { useState } from 'react';
import { Callout, Card, Field, Kpi, NumberField } from './ui';
import { fmtMoney } from '../lib/format';
import type { Txn } from '../lib/ledger';
import { MONTHLY_DATES, PROFESSIONAL_TAX_NOTE, RISK_QUESTIONS, ageAllocation, daysLeft, feeImpact, interestIncome, journalDue, nextOccurrence, noticeState, riskReading, type JournalEntry, type Notice, type Watch } from '../lib/taxInvest';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();
const uid = () => Math.random().toString(36).slice(2, 9);
const fyStart = () => { const y = +today().slice(0, 4); return +today().slice(5, 7) >= 4 ? y : y - 1; };

/** Notices, monthly employer and tenant dates, and interest income for the tax year. */
export function TaxExtras() {
  const cur = useSettings().settings.currency; const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [notices, setNotices] = usePersisted<Notice[]>('tax.notices', []);
  const [from, setFrom] = useState(''); const [about, setAbout] = useState(''); const [by, setBy] = useState('');
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const fy = fyStart(); const ii = interestIncome(txns, `${fy}-04-01`, `${fy + 1}-03-31`);
  const t = today();
  return (
    <div className="grid" style={{ gap: 16 }}>
      <Card title="Notices and replies" subtitle="Write down every notice with the date a reply is due.">
        <div className="grid cols-2">
          <Field label="From"><input className="input" aria-label="Notice from" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label="About"><input className="input" aria-label="Notice about" value={about} onChange={(e) => setAbout(e.target.value)} /></Field>
          <Field label="Reply by"><input className="input" type="date" aria-label="Reply by date" value={by} onChange={(e) => setBy(e.target.value)} /></Field>
        </div>
        <button className="btn" onClick={() => { if (from.trim() && by) { setNotices([...notices, { id: uid(), from: from.trim(), about: about.trim(), received: t, replyBy: by, replied: false, note: '' }]); setFrom(''); setAbout(''); setBy(''); } }}>Add notice</button>
        <ul>{notices.map((n) => (
          <li key={n.id}>{n.from}: {n.about || 'no subject'}. Reply by {n.replyBy} ({noticeState(n, t)}{!n.replied ? `, ${daysLeft(t, n.replyBy)} days` : ''})
            {!n.replied && <> <button className="btn sm" aria-label={`Mark notice from ${n.from} replied`} onClick={() => setNotices(notices.map((x) => (x.id === n.id ? { ...x, replied: true } : x)))}>Replied</button></>} <button className="btn sm ghost" aria-label={`Remove notice from ${n.from}`} onClick={() => setNotices(notices.filter((x) => x.id !== n.id))}>Remove</button></li>))}</ul>
        <Callout tone="info">Keep a copy of every reply and the acknowledgement. If a notice is unclear, ask your accountant before replying.</Callout>
      </Card>
      <Card title="Monthly dates to remember" subtitle="Commonly used dates. Confirm on the official site, rules and dates change.">
        <ul>{MONTHLY_DATES.map((d) => <li key={d.name}>{d.name}: next {nextOccurrence(d.day, t)} ({daysLeft(t, nextOccurrence(d.day, t))} days). {d.note}</li>)}</ul>
        <p className="faint">{PROFESSIONAL_TAX_NOTE}</p>
      </Card>
      <Card title="Interest earned this tax year" subtitle={`1 April ${fy} to 31 March ${fy + 1}, from entries that mention interest.`}>
        <Kpi label="Interest income" value={fmt(ii.total)} hint={`${ii.count} entries`} />
        <p className="faint">Check it against your bank's interest certificate and Form 26AS before you file.</p>
      </Card>
    </div>
  );
}

/** Age rule of thumb, a risk questionnaire that only explains, a watchlist, a journal, and fee impact. */
export function InvestExtras() {
  const cur = useSettings().settings.currency; const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [age, setAge] = usePersisted<number | null>('invest.age', 30);
  const [ans, setAns] = usePersisted<number[]>('invest.risk', []);
  const [watch, setWatch] = usePersisted<Watch[]>('invest.watch', []);
  const [wn, setWn] = useState(''); const [wt, setWt] = useState<number | null>(null);
  const [journal, setJournal] = usePersisted<JournalEntry[]>('invest.journal', []);
  const [what, setWhat] = useState(''); const [why, setWhy] = useState('');
  const [fee, setFee] = usePersisted('invest.fee', { start: 100000, years: 20, gross: 10, fee: 1.5 });
  const a = ageAllocation(age ?? 0); const fi = feeImpact(fee.start, fee.years, fee.gross, fee.fee);
  const done = RISK_QUESTIONS.every((_, i) => typeof ans[i] === 'number'); // a skipped question is a gap, which every() on the answers would pass over
  const nf = (k: keyof typeof fee) => (v: number | null) => setFee({ ...fee, [k]: v ?? 0 });
  return (
    <div className="grid" style={{ gap: 16 }}>
      <Card title="Mix by age, a rule of thumb" subtitle="100 minus your age as the share in growth assets. A starting idea, not advice.">
        <NumberField label="Your age" value={age} min={0} max={120} onChange={setAge} />
        <div className="grid cols-2 mt"><Kpi label="Growth assets" value={`${a.equity}%`} /><Kpi label="Steady assets" value={`${a.safe}%`} /></div>
        <p className="faint">Your goals, income and comfort matter more than any rule. Many people use different numbers.</p>
      </Card>
      <Card title="How do you feel about risk?" subtitle="Four questions. It explains your answers, it never picks products.">
        {RISK_QUESTIONS.map((q, i) => (
          <Field key={q.q} label={q.q}>
            <select className="input" aria-label={q.q} value={ans[i] ?? ''} onChange={(e) => { const next = [...ans]; next[i] = +e.target.value; setAns(next); }}>
              <option value="" disabled>Choose</option>{q.options.map((o) => <option key={o.text} value={o.score}>{o.text}</option>)}
            </select>
          </Field>))}
        {done && <p role="status">{riskReading(ans).text}</p>}
      </Card>
      <Card title="Watchlist" subtitle="Things you are following. No live prices here; type your own target.">
        <div className="grid cols-2"><Field label="Name"><input className="input" aria-label="Watch name" value={wn} onChange={(e) => setWn(e.target.value)} /></Field><NumberField label="Price you would look at" value={wt} min={0} onChange={setWt} /></div>
        <button className="btn" onClick={() => { if (wn.trim()) { setWatch([...watch, { id: uid(), name: wn.trim(), note: '', target: wt, added: today() }]); setWn(''); setWt(null); } }}>Add to watchlist</button>
        <ul>{watch.map((w) => <li key={w.id}>{w.name}{w.target ? `, target ${fmt(w.target)}` : ''} <button className="btn sm" aria-label={`Remove ${w.name} from watchlist`} onClick={() => setWatch(watch.filter((x) => x.id !== w.id))}>Remove</button></li>)}</ul>
      </Card>
      <Card title="Why I bought" subtitle="One line now saves arguments with yourself later. It nudges you to look again after 6 months.">
        <Field label="What did you buy?"><input className="input" aria-label="Journal what" value={what} onChange={(e) => setWhat(e.target.value)} /></Field>
        <Field label="Why?"><input className="input" aria-label="Journal why" value={why} onChange={(e) => setWhy(e.target.value)} /></Field>
        <button className="btn" onClick={() => { if (what.trim()) { setJournal([...journal, { id: uid(), date: today(), what: what.trim(), why: why.trim(), wouldRegret: '' }]); setWhat(''); setWhy(''); } }}>Save note</button>
        <ul>{journal.map((e) => <li key={e.id}>{e.date}: {e.what}. {e.why} <button className="btn sm ghost" aria-label={`Remove note on ${e.what}`} onClick={() => setJournal(journal.filter((x) => x.id !== e.id))}>Remove</button></li>)}</ul>
        {journalDue(journal, today()).length > 0 && <Callout tone="info">{journalDue(journal, today()).length} note(s) are older than 6 months. Does the reason still hold?</Callout>}
      </Card>
      <Card title="What a fund fee takes" subtitle="The same money, with and without a yearly fee.">
        <div className="grid cols-2"><NumberField label="Amount invested" value={fee.start} min={0} onChange={nf('start')} /><NumberField label="Years" value={fee.years} min={1} onChange={nf('years')} /><NumberField label="Growth before fee (%)" value={fee.gross} onChange={nf('gross')} /><NumberField label="Yearly fee (%)" value={fee.fee} min={0} onChange={nf('fee')} /></div>
        <div className="grid cols-2 mt"><Kpi label="Without the fee" value={fmt(fi.without)} /><Kpi label="With the fee" value={fmt(fi.withFee)} /><Kpi label="Lost to the fee" value={fmt(fi.lost)} /></div>
        <p className="faint">An example from the numbers you type. Real returns vary and are not promised.</p>
      </Card>
    </div>
  );
}
