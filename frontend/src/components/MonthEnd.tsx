import { Link } from 'react-router-dom';
import { Card, Callout } from './ui';
import type { Bill } from '../lib/bills';
import type { Txn } from '../lib/ledger';
import { monthEndSteps, progress } from '../lib/monthEnd';
import { usePersisted } from '../lib/usePersisted';

/** Walks through closing the chosen month. Steps that can check themselves do. */
export function MonthEnd({ ym, todayISO }: { ym: string; todayISO: string }) {
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [bills] = usePersisted<Bill[]>('bills.list', []);
  const [lastBackup] = usePersisted<string | null>('backup.last', null);
  const [ticks, setTicks] = usePersisted<Record<string, string[]>>('monthend.ticks', {});
  const [lines, setLines] = usePersisted<Record<string, string>>('monthend.lines', {});
  const mine = ticks[ym] ?? [];
  const steps = monthEndSteps({ txns, billDueDates: bills.map((b) => b.due), lastBackup, todayISO, ym, ticks: mine });
  const p = progress(steps);
  const flip = (id: string) => setTicks({ ...ticks, [ym]: mine.includes(id) ? mine.filter((x) => x !== id) : [...mine, id] });
  return (
    <Card title="Close the month" subtitle={`${p.done} of ${p.total} steps done`}>
      <ul style={{ listStyle: 'none', padding: 0 }}>
        {steps.map((s) => (
          <li key={s.id} style={{ padding: '4px 0' }}>
            <label className="row" style={{ gap: 8 }}>
              <input type="checkbox" checked={s.done} disabled={s.auto} onChange={() => flip(s.id)} aria-label={s.text} />
              <span>{s.text}{s.auto ? ' (checked for you)' : ''}</span>
            </label>
            {s.note && <span className="faint" style={{ marginLeft: 26 }}>{s.note} {s.page && <Link to={s.page}>Open</Link>}</span>}
          </li>))}
      </ul>
      <label className="field"><span className="label">One line about this month (kept on this device)</span>
        <input className="input" aria-label="One line about this month" value={lines[ym] ?? ''} onChange={(e) => setLines({ ...lines, [ym]: e.target.value })} /></label>
      {p.done === p.total && <Callout tone="success">All steps done for this month.</Callout>}
    </Card>
  );
}
