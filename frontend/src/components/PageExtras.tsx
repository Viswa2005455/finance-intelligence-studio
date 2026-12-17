/** Small helpers around every page: a "related pages" box and a back-to-top button on long pages. */
import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { NAV } from '../nav';
import { relatedFor } from '../lib/navMore';
import { useT } from '../lib/settings';

export function RelatedPages({ path }: { path: string }) {
  const t = useT();
  const list = relatedFor(path, NAV);
  if (!list.length) return null;
  return (
    <nav className="related-pages no-print" aria-label="Related pages" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', margin: '16px 0 0', fontSize: 14 }}>
      <span className="faint">Related:</span>
      {list.map((p) => <Link key={p.to} className="btn sm" to={p.to}><p.icon size={14} aria-hidden="true" /> {t(p.label)}</Link>)}
    </nav>
  );
}

export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 900);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  if (!show) return null;
  return (
    <button className="btn icon back-to-top no-print" aria-label="Back to top" title="Back to top"
      onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); document.getElementById('main')?.focus({ preventScroll: true }); }}>
      <ArrowUp size={18} aria-hidden="true" />
    </button>
  );
}
