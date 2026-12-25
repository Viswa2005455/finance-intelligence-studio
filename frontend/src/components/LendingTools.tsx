import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Callout, Card, Field, Kpi, NumberField } from './ui';
import { fmtMoney } from '../lib/format';
import { FORECLOSURE_NOTES, debtToIncome, goldLoan, interestPaidSoFar, lowerRateScript, missedTotal, outstanding, overdue, payoffMilestones, reminderText, totalOutstanding, type Lent, type Missed } from '../lib/lending';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

const today = () => localToday();
const uid = () => Math.random().toString(36).slice(2, 9);

/** Lent money, gold loan, missed payments, debt-to-income, interest so far, and a script to ask for a lower rate. */
export function LendingTools() {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [lent, setLent] = usePersisted<Lent[]>('borrow.lent', []);
  const [person, setPerson] = useState(''); const [amt, setAmt] = useState<number | null>(null); const [due, setDue] = useState('');
  const [text, setText] = useState('');
  const [gold, setGold] = usePersisted('borrow.gold', { grams: 50, pricePerGram: 7000, loan: 200000, ratePct: 12, months: 6 });
  const [missed, setMissed] = usePersisted<Missed[]>('borrow.missed', []);
  const [what, setWhat] = useState(''); const [cost, setCost] = useState<number | null>(null);
  const [dti, setDti] = usePersisted('borrow.dti', { income: 100000, emis: 20000 });
  const [loan, setLoan] = usePersisted('borrow.sofar', { principal: 1000000, ratePct: 10, years: 5, paid: 12 });
  const [bank, setBank] = useState('');
  const g = goldLoan(gold); const d = debtToIncome(dti.income, dti.emis); const s = interestPaidSoFar(loan.principal, loan.ratePct, loan.years, loan.paid);
  const num = (f: (v: number) => void) => (v: number | null) => f(v ?? 0);
  const add = () => { if (!person.trim() || !amt) return; setLent([...lent, { id: uid(), person: person.trim(), amount: amt, date: today(), due, repaid: 0, note: '' }]); setPerson(''); setAmt(null); setDue(''); };

  return (
    <div className="grid" style={{ gap: 16 }}>
      <Card title="Money I have lent" subtitle="Friends and family. Kept only on this device.">
        <div className="grid cols-2">
          <Field label="Who"><input className="input" aria-label="Person you lent to" value={person} onChange={(e) => setPerson(e.target.value)} /></Field>
          <NumberField label="Amount lent" value={amt} min={0} onChange={setAmt} />
          <Field label="Pay back by"><input className="input" type="date" aria-label="Pay back by date" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        <button className="btn" onClick={add}><Plus size={14} /> Add lent money</button>
        <Kpi label="Still to come back" value={fmt(totalOutstanding(lent))} />
        <ul>{lent.map((l) => (
          <li key={l.id}>{l.person}: {fmt(outstanding(l))} left of {fmt(l.amount)}{overdue(l, today()) ? ' (overdue)' : ''}
            {' '}<button className="btn sm" aria-label={`Mark ${l.person} paid`} onClick={() => setLent(lent.map((x) => (x.id === l.id ? { ...x, repaid: x.amount } : x)))}>Paid</button>
            {' '}<button className="btn sm" aria-label={`Write reminder for ${l.person}`} onClick={() => setText(reminderText(l, fmt))}>Reminder text</button>
            {' '}<button className="btn sm" aria-label={`Remove ${l.person}`} onClick={() => setLent(lent.filter((x) => x.id !== l.id))}><Trash2 size={12} /></button></li>))}</ul>
        {text && <textarea className="input" readOnly rows={4} aria-label="Reminder text" value={text} style={{ width: '100%' }} />}
      </Card>
      <Card title="Gold loan" subtitle="Simple interest, and how much of the gold's value you borrowed.">
        <div className="grid cols-2">
          <NumberField label="Grams pledged" value={gold.grams} min={0} onChange={num((v) => setGold({ ...gold, grams: v }))} />
          <NumberField label="Gold price per gram (type today's)" value={gold.pricePerGram} min={0} onChange={num((v) => setGold({ ...gold, pricePerGram: v }))} />
          <NumberField label="Loan amount" value={gold.loan} min={0} onChange={num((v) => setGold({ ...gold, loan: v }))} />
          <NumberField label="Interest a year (%)" value={gold.ratePct} min={0} onChange={num((v) => setGold({ ...gold, ratePct: v }))} />
          <NumberField label="Months" value={gold.months} min={0} onChange={num((v) => setGold({ ...gold, months: v }))} />
        </div>
        <div className="grid cols-2 mt"><Kpi label="Gold value" value={fmt(g.value)} /><Kpi label="Loan as share of value" value={`${g.ltvPct}%`} /><Kpi label="Interest so far" value={fmt(g.interest)} /><Kpi label="To repay" value={fmt(g.toRepay)} /></div>
      </Card>
      <Card title="Interest paid so far" subtitle="For an EMI loan, after a number of instalments.">
        <div className="grid cols-2">
          <NumberField label="Loan amount" value={loan.principal} min={0} onChange={num((v) => setLoan({ ...loan, principal: v }))} />
          <NumberField label="Interest a year (%)" value={loan.ratePct} min={0} onChange={num((v) => setLoan({ ...loan, ratePct: v }))} />
          <NumberField label="Years" value={loan.years} min={1} onChange={num((v) => setLoan({ ...loan, years: v }))} />
          <NumberField label="Instalments paid" value={loan.paid} min={0} onChange={num((v) => setLoan({ ...loan, paid: v }))} />
        </div>
        <div className="grid cols-2 mt"><Kpi label="Monthly EMI" value={fmt(s.emi)} /><Kpi label="Interest paid so far" value={fmt(s.interestPaid)} /><Kpi label="Balance left" value={fmt(s.balance)} /></div>
        {payoffMilestones(loan.principal, s.balance).length > 0 && <p role="status">Paid down {payoffMilestones(loan.principal, s.balance).slice(-1)[0]}% or more of the loan.</p>}
      </Card>
      <Card title="Debt to income" subtitle="The share of monthly income that goes to loan payments. Lenders look at this.">
        <div className="grid cols-2"><NumberField label="Monthly income" value={dti.income} min={0} onChange={num((v) => setDti({ ...dti, income: v }))} /><NumberField label="Monthly EMIs" value={dti.emis} min={0} onChange={num((v) => setDti({ ...dti, emis: v }))} /></div>
        <Kpi label="Debt to income" value={`${d.pct}%`} hint={d.band} />
        <p className="faint">Up to 20% is comfortable, up to 36% manageable, up to 50% heavy, above that risky.</p>
      </Card>
      <Card title="Missed payments" subtitle="Write down late fees and what they cost.">
        <div className="grid cols-2"><Field label="What was missed"><input className="input" aria-label="Missed payment" value={what} onChange={(e) => setWhat(e.target.value)} /></Field><NumberField label="Cost (fee plus penalty)" value={cost} min={0} onChange={setCost} /></div>
        <button className="btn" onClick={() => { if (what.trim()) { setMissed([...missed, { id: uid(), date: today(), what: what.trim(), cost: cost ?? 0 }]); setWhat(''); setCost(null); } }}>Add missed payment</button>
        <ul>{missed.map((m) => <li key={m.id}>{m.date}: {m.what} ({fmt(m.cost)})</li>)}</ul>
        <Kpi label="Total cost of missed payments" value={fmt(missedTotal(missed))} />
      </Card>
      <Card title="Ask for a lower rate" subtitle="A script you can read on a call or send in writing.">
        <Field label="Bank name"><input className="input" aria-label="Bank name" value={bank} onChange={(e) => setBank(e.target.value)} /></Field>
        <textarea className="input" readOnly rows={5} aria-label="Lower rate script" value={lowerRateScript(bank, loan.ratePct, 1)} style={{ width: '100%' }} />
      </Card>
      <Card title="Before you close a loan early"><ul>{FORECLOSURE_NOTES.map((n) => <li key={n}>{n}</li>)}</ul><Callout tone="info">Rules differ by lender and loan type. Check your own agreement.</Callout></Card>
    </div>
  );
}
