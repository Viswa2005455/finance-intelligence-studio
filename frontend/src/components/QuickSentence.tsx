/** Add entries by typing a sentence, pasting many lines, or typing a sum like 250+80*2. Shows warnings before saving. */
import { useState } from 'react';
import { Callout, Card } from './ui';
import type { Txn } from '../lib/ledger';
import { calcAmount, likelyDuplicate, parseBulk, parseSentence, rupeesInWords, unusuallyLarge, type Parsed } from '../lib/entryTools';
import { sensitiveNote } from '../lib/dataSafety';
import { fmtMoney } from '../lib/format';

interface Props { txns: Txn[]; setTxns: (t: Txn[]) => void; rules: { match: string; category: string }[]; today: string; currency: 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY'; newId: () => string }

export function QuickSentence({ txns, setTxns, rules, today, currency, newId }: Props) {
  const [text, setText] = useState('');
  const [bulk, setBulk] = useState('');
  const [sum, setSum] = useState('');
  const [msg, setMsg] = useState('');
  const r = rules.map((x) => ({ contains: x.match, category: x.category }));
  const p = text.trim() ? parseSentence(text, today, r) : null;
  const warn = (x: Parsed) => {
    if (likelyDuplicate(txns, x)) return 'There is already an entry with this date and amount.';
    if (x.kind === 'out' && unusuallyLarge(txns, x.category, x.amount)) return `This is at least 10 times your usual ${x.category} entry.`;
    return '';
  };
  const toTxn = (x: Parsed): Txn => ({ id: newId(), date: x.date, kind: x.kind, amount: x.amount, category: x.category, note: x.note });
  const addOne = () => { if (!p) return; const no = sensitiveNote(p.note); if (no) { setMsg(`Not added. ${no}`); return; } setTxns([...txns, toTxn(p)]); setText(''); setMsg(`Added ${fmtMoney(p.amount, currency, 2)} to ${p.category}.`); };
  const b = bulk.trim() ? parseBulk(bulk, today, r) : null;
  const addBulk = () => { if (!b || !b.rows.length) return; const ok = b.rows.filter((x) => !sensitiveNote(x.note)); setTxns([...txns, ...ok.map(toTxn)]); setBulk(''); setMsg(`Added ${ok.length} entries${b.errors.length ? `; ${b.errors.length} lines could not be read` : ''}${ok.length < b.rows.length ? `; ${b.rows.length - ok.length} left out because the note looks like a card number, password or one-time code` : ''}.`); };
  const total = calcAmount(sum);
  return (
    <Card title="Quick add" subtitle="Type it the way you would say it. Nothing is saved until you press Add.">
      <label className="field"><span className="label">Type an entry</span>
        <input className="input" aria-label="Quick sentence" placeholder="tea 20 yesterday   or   salary 50k   or   rent 12000 2026-03-01" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addOne(); }} />
      </label>
      {p && <p className="faint" style={{ margin: '6px 0' }}>{p.kind === 'in' ? 'Money in' : 'Money out'} · {fmtMoney(p.amount, currency, 2)} · {p.category} · {p.date}{p.note ? ` · ${p.note}` : ''}</p>}
      {p && warn(p) && <Callout tone="warn">{warn(p)} You can still add it.</Callout>}
      {text.trim() && !p && <p className="faint" style={{ margin: '6px 0' }}>No amount found yet. Include a number, like 20 or 2k.</p>}
      <button className="btn sm primary" disabled={!p} onClick={addOne}>Add this entry</button>
      <details className="mt"><summary>Paste many lines</summary>
        <textarea className="input mt" aria-label="Paste many entries" rows={5} placeholder={'tea 20\nrent 12000 2026-03-01\nsalary 50k'} value={bulk} onChange={(e) => setBulk(e.target.value)} />
        {b && <p className="faint">{b.rows.length} lines read{b.errors.length ? `, ${b.errors.length} could not be read (line ${b.errors.map((x) => x.line).join(', ')})` : ''}.</p>}
        <button className="btn sm" disabled={!b || !b.rows.length} onClick={addBulk}>Add all readable lines</button>
      </details>
      <details className="mt"><summary>Calculator for an amount</summary>
        <input className="input mt" aria-label="Sum" placeholder="250+80*2" value={sum} onChange={(e) => setSum(e.target.value)} />
        {sum && <p className="faint">{total === null ? 'Not a valid sum.' : `${fmtMoney(total, currency, 2)} — ${rupeesInWords(total)}`}</p>}
      </details>
      {msg && <p role="status" style={{ marginBottom: 0 }}>{msg}</p>}
    </Card>
  );
}
