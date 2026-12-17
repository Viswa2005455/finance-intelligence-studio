/** Every page in one list with a line about each, plus choices to hide pages from the menu and fold menu groups. */
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Callout, Card, PageHeader } from '../components/ui';
import { MenuMode } from '../components/MenuMode';
import { NAV } from '../nav';
import { NEVER_HIDE, byGroup, toggle } from '../lib/navMore';
import { SECTION_HELP } from '../lib/sectionHelp';
import { useT } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

export function Sitemap() {
  const t = useT();
  const [hidden, setHidden] = usePersisted<string[]>('nav.hidden', []);
  const [q, setQ] = useState('');
  const n = q.trim().toLowerCase();
  const match = (p: (typeof NAV)[number]) => !n || p.label.toLowerCase().includes(n) || (SECTION_HELP[p.to]?.what ?? '').toLowerCase().includes(n);
  const groups = byGroup(NAV.filter(match));
  return (
    <div className="page">
      <PageHeader title="All pages" badge={<Badge tone="accent">{NAV.length} pages</Badge>}
        subtitle="Every page with one line on what it does. Hide the ones you never use from the menu; they stay here and in search." />
      {hidden.length > 0 && <Callout tone="info">{hidden.length} page{hidden.length === 1 ? ' is' : 's are'} hidden from the menu. <button className="btn sm" onClick={() => setHidden([])}>Show all in the menu</button></Callout>}
      <MenuMode setHidden={setHidden} />
      <input className="input" type="search" aria-label="Filter pages" placeholder="Filter pages" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 360 }} />
      {groups.map((g) => (
        <Card key={g.group} title={t(g.group)} flush>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {g.pages.map((p, k) => {
              const off = hidden.includes(p.to), locked = NEVER_HIDE.includes(p.to);
              return (
                <li key={p.to} className="row" style={{ gap: 10, padding: '10px 16px', borderTop: k ? '1px solid var(--border, #e5e7eb)' : undefined, alignItems: 'flex-start' }}>
                  <p.icon size={17} aria-hidden="true" style={{ marginTop: 2, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <Link to={p.to} style={{ fontWeight: 600 }}>{t(p.label)}</Link>{off && <span className="faint" style={{ fontSize: 12 }}> · hidden from menu</span>}
                    {SECTION_HELP[p.to] && <div className="faint" style={{ fontSize: 13 }}>{SECTION_HELP[p.to].what}</div>}
                  </div>
                  {!locked && <button className="btn sm ghost" aria-pressed={off} aria-label={off ? `Show ${p.label} in the menu` : `Hide ${p.label} from the menu`} onClick={() => setHidden(toggle(hidden, p.to))}>{off ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}</button>}
                </li>);
            })}
          </ul>
        </Card>))}
    </div>
  );
}
