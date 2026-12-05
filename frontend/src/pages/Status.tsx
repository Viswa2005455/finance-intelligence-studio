import { CheckCircle2, XCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PublicShell } from '../components/PublicShell';
import { Card } from '../components/ui';

interface Health { status: string; version: string; environment: string; database: string; database_engine: string }

/** Public page: is the service up right now, which version is running and is the database reachable. Checked live when the page opens. */
export function Status() {
  const [h, setH] = useState<Health | null>(null);
  const [err, setErr] = useState(false);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const check = () => {
    setErr(false);
    fetch('/api/health').then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: Health) => { setH(d); setCheckedAt(new Date()); })
      .catch(() => { setH(null); setErr(true); setCheckedAt(new Date()); });
  };
  useEffect(() => { document.title = 'Status: Finlight'; check(); }, []);
  const up = !!h && h.status === 'ok';
  const dbOk = !!h && h.database === 'ok';
  const Row = ({ ok, label, detail }: { ok: boolean; label: string; detail: string }) => (
    <div className="metric-row"><span className="row" style={{ gap: 8 }}>{ok ? <CheckCircle2 size={16} className="pos" aria-label="Working" /> : <XCircle size={16} className="neg" aria-label="Not working" />}{label}</span><span className="v">{detail}</span></div>
  );
  return (
    <PublicShell title="Status">
      <section className="landing-hero" style={{ paddingTop: 20 }}>
        <h1 style={{ fontSize: 'clamp(30px, 5vw, 44px)' }}>{!checkedAt ? 'Checking…' : up && dbOk ? 'All systems working' : 'Something is not working'}</h1>
        <p>Checked live from your browser{checkedAt ? ` at ${checkedAt.toLocaleTimeString()}` : ''}. On the free plan the first visit after a quiet spell can take up to a minute while the server wakes.</p>
      </section>
      <Card title="Now">
        <Row ok={up} label="App and API" detail={err ? 'Not reachable' : h ? `Up · version ${h.version}` : '…'} />
        <Row ok={dbOk} label="Database" detail={h ? (dbOk ? `Connected (${h.database_engine})` : 'Not reachable') : err ? 'Unknown' : '…'} />
        <div className="mt"><button className="btn" onClick={check}>Check again</button></div>
      </Card>
      <p className="faint" style={{ fontSize: 12.5 }}>This page shows the state right now. A history of past outages is not recorded yet.</p>
    </PublicShell>
  );
}
