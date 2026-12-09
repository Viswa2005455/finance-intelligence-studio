import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/ui';
import { NAV } from '../nav';
import { GROUP_HELP, SECTION_HELP } from '../lib/sectionHelp';
import { useT } from '../lib/settings';

/** Every section as a large tile, grouped by purpose, each with one line on what it does. The easiest way in on a phone. */
export function AllTools() {
  const groups = Array.from(new Set(NAV.map((n) => n.group)));
  const t = useT();
  return (
    <div className="page">
      <PageHeader title="All tools" subtitle={t('Every part of Finlight in one place. Tap a tile to open it.')} />
      {groups.map((g) => (
        <section key={g} className="tools-group" aria-labelledby={`tg-${g}`}>
          <h2 id={`tg-${g}`}>{t(g)}</h2>
          <p className="faint tools-group-help">{GROUP_HELP[g]}</p>
          <div className="tool-tiles">
            {NAV.filter((n) => n.group === g && n.to !== '/all').map((n) => (
              <Link key={n.to} to={n.to} className="tool-tile">
                <span className="tool-tile-icon" aria-hidden="true"><n.icon size={22} /></span>
                <span className="tool-tile-text">
                  <b>{t(n.label)}{!n.ready && <span className="faint" style={{ fontWeight: 400 }}> (coming soon)</span>}</b>
                  <span>{SECTION_HELP[n.to]?.what}</span>
                </span>
                <ArrowRight size={16} className="tool-tile-go" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
