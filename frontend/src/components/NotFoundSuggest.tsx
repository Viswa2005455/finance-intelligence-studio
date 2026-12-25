import { Compass } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { EmptyState } from './ui';
import { NAV } from '../nav';
import { suggestPages } from '../lib/todayPlus';

/** The page-not-found screen, with pages that match the words in the address. */
export function NotFoundSuggest() {
  const { pathname } = useLocation();
  const typed = decodeURIComponent(pathname).replace(/[-_/]+/g, ' ');
  const hits = suggestPages(typed, NAV.map((n) => ({ to: n.to, label: n.label, hint: n.group })));
  return (
    <EmptyState icon={<Compass size={22} />} heading="h1" title="Page not found" action={<Link className="btn" to="/">Go to Overview</Link>}>
      <p>That address does not exist.</p>
      {hits.length > 0 && <div><p>Did you mean:</p><ul>{hits.map((h) => <li key={h.to}><Link to={h.to}>{h.label}</Link></li>)}</ul></div>}
    </EmptyState>
  );
}
