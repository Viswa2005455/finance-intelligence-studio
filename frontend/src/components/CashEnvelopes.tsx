import { useState } from 'react';
import { Badge, Card, Field, NumberField } from './ui';
import { say, statuses, totalCash, type EnvEntry, type Envelope } from '../lib/envelopes';
import { fmtMoney } from '../lib/format';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

const uid = () => Math.random().toString(36).slice(2, 9);
const TONE = { ok: 'pos', low: 'warn', empty: 'warn', over: 'neg' } as const;
const WORD = { ok: 'On track', low: 'Low', empty: 'Empty', over: 'Over' } as const;

/** Envelope budgeting for cash: each envelope holds a monthly amount, spends come out of it. */
export function CashEnvelopes({ ym, todayISO }: { ym: string; todayISO: string }) {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 0);
  const [envs, setEnvs] = usePersisted<Envelope[]>('envelopes.list', []);
  const [entries, setEntries] = usePersisted<EnvEntry[]>('envelopes.entries', []);
  const [f, setF] = useState({ name: '', monthly: null as number | null });
  const [amt, setAmt] = useState<Record<string, number | null>>({});
  const list = statuses(envs, entries, ym);
  const act = (id: string, kind: EnvEntry['kind']) => {
    const a = amt[id]; if (!a || a <= 0) return;
    const date = todayISO.slice(0, 7) === ym ? todayISO : `${ym}-01`;
    setEntries([...entries, { id: uid(), envId: id, date, amount: a, kind, note: '' }]);
    setAmt({ ...amt, [id]: null });
  };
  return (
    <Card title="Cash envelopes" subtitle={`Money set aside in cash for ${ym}. ${envs.length ? `${fmt(totalCash(list))} left across all envelopes.` : 'Add an envelope for groceries, travel or anything you pay for in cash.'}`}>
      {list.map((s) => (
        <div key={s.envelope.id} style={{ padding: '8px 0', borderTop: '1px solid var(--border, #e5e7eb)' }}>
          <strong>{s.envelope.name}</strong> <Badge tone={TONE[s.level]}>{WORD[s.level]}</Badge>
          <p style={{ margin: '4px 0' }}>{fmt(s.spent)} spent of {fmt(s.allotted)}. {say(s, fmt)}</p>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <NumberField label="" compact ariaLabel={`Amount for ${s.envelope.name}`} value={amt[s.envelope.id] ?? null} min={0} onChange={(v) => setAmt({ ...amt, [s.envelope.id]: v })} />
            <button className="btn sm" aria-label={`Spend from ${s.envelope.name}`} onClick={() => act(s.envelope.id, 'spend')}>Spend</button>
            <button className="btn sm" aria-label={`Top up ${s.envelope.name}`} onClick={() => act(s.envelope.id, 'topup')}>Top up</button>
            <button className="btn sm ghost" aria-label={`Remove envelope ${s.envelope.name}`} onClick={() => { setEnvs(envs.filter((e) => e.id !== s.envelope.id)); setEntries(entries.filter((e) => e.envId !== s.envelope.id)); }}>Remove</button>
          </div>
        </div>))}
      <div className="grid cols-2">
        <Field label="Envelope name"><input className="input" aria-label="Envelope name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <NumberField label="Amount each month" value={f.monthly} min={0} onChange={(v) => setF({ ...f, monthly: v })} />
      </div>
      <button className="btn" disabled={!f.name.trim() || f.monthly === null} onClick={() => { setEnvs([...envs, { id: uid(), name: f.name.trim(), monthly: f.monthly! }]); setF({ name: '', monthly: null }); }}>Add envelope</button>
    </Card>
  );
}
