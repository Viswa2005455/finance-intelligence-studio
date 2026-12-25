import { Card } from './ui';
import { restorable, type Binned } from '../lib/bin';
import { fmtMoney } from '../lib/format';
import type { Txn } from '../lib/ledger';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';
import { localToday } from '../lib/localDate';

export function RecentlyDeleted() {
  const cur = useSettings().settings.currency;
  const [txns, setTxns] = usePersisted<Txn[]>('ledger.txns', []);
  const [bin, setBin] = usePersisted<Binned[]>('bin.txns', []);
  const list = restorable(bin, txns, localToday());
  if (list.length === 0) return null;
  return (
    <Card title="Recently deleted" subtitle="Deleted entries stay here for 30 days.">
      <ul>{list.slice(0, 20).map((b) => (
        <li key={b.txn.id}>{b.txn.date} · {b.txn.note || b.txn.category} · {fmtMoney(b.txn.amount, cur, 0)}{' '}
          <button className="btn sm" aria-label={`Put back ${b.txn.note || b.txn.category} from ${b.txn.date}`} onClick={() => setTxns([...txns, b.txn])}>Put back</button></li>))}</ul>
      <button className="btn sm ghost" onClick={() => { if (window.confirm('Remove these for good? This cannot be undone.')) setBin([]); }}>Empty this list</button>
    </Card>
  );
}
