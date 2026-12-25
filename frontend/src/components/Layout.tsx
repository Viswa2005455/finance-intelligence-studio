import { StorageWarning } from './StorageWarning';
import { ChevronDown, ChevronRight, Eye, EyeOff, Menu, Moon, Sun, Activity, Home, Info, LayoutGrid, LogOut, Pin, PinOff, Printer, Search, UploadCloud } from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { NAV } from '../nav';
import { CURRENCIES, type Currency } from '../lib/format';
import { useSettings, useT } from '../lib/settings';
import { api } from '../lib/api';
import { SkeletonCards } from './ui';
import { Backdrop } from './Backdrop';
import { PageTranslator } from './PageTranslator';
import { resolveLang } from '../lib/i18n';
import { CommandPalette } from './CommandPalette';
import { FeedbackButton } from './FeedbackButton';
import { GlobalDrop } from './GlobalDrop';
import { ShortcutHelp } from './ShortcutHelp';
import { interpretKey, isTyping } from '../lib/shortcuts';
import { useAuth } from '../lib/auth';
import { useProjects } from '../lib/project';
import { useGuide } from '../lib/guide';
import { markRecent, markVisited } from '../lib/progress';
import { loadRaw, save } from '../lib/storage';
import { AboutBox, TabHelpContext } from './ui';
import { BackToTop, RelatedPages } from './PageExtras';
import { loadAndApply } from '../lib/display';
import { navCounts, toggle as toggleIn, visiblePages } from '../lib/navMore';
import { localToday } from '../lib/localDate';

export function Layout() {
  const [open, setOpen] = useState(false);
  const { settings, update, resolvedTheme } = useSettings();
  const loc = useLocation();
  const current = NAV.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname === n.to || loc.pathname.startsWith(`${n.to}/`)));
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const { user, logout } = useAuth();
  const { projects, activeId, setActive } = useProjects();
  const navigate = useNavigate();
  const guide = useGuide();
  const [palette, setPalette] = useState(false);
  const t = useT();
  const [pins, setPins] = useState<string[]>(() => loadRaw<string[]>('fis.pins', []));
  const togglePin = (to: string) => setPins((p) => { const next = p.includes(to) ? p.filter((x) => x !== to) : [...p, to]; save('fis.pins', next); return next; });
  const pinned = pins.map((to) => NAV.find((n) => n.to === to)).filter((n): n is (typeof NAV)[number] => !!n);
  const [help, setHelp] = useState(false);
  const hiddenPages = loadRaw<string[]>('fis.nav.hidden', []); // read each render so hiding a page on All pages shows at once
  const [folded, setFolded] = useState<string[]>(() => loadRaw<string[]>('fis.nav.folded', []));
  const foldGroup = (g: string) => setFolded((f) => { const n = toggleIn(f, g); save('fis.nav.folded', n); return n; });
  // The help wording is long, so it arrives just after the page instead of holding it up.
  const [helpText, setHelpText] = useState<typeof import('../lib/sectionHelp') | null>(null);
  useEffect(() => { void import('../lib/sectionHelp').then(setHelpText); }, []);
  const [priv, setPriv] = useState<boolean>(() => loadRaw<boolean>('fis.private', false));
  useEffect(() => { loadAndApply(); }, []);
  useEffect(() => { const h = (e: MouseEvent) => { if (document.documentElement.dataset.haptics === 'on' && (e.target as HTMLElement)?.closest?.('button') && typeof navigator.vibrate === 'function') navigator.vibrate(8); }; document.addEventListener('click', h); return () => document.removeEventListener('click', h); }, []);
  useEffect(() => { document.documentElement.dataset.private = priv ? 'on' : 'off'; save('fis.private', priv); }, [priv]);
  const counts = navCounts(loadRaw('fis.bills.list', []), loadRaw('fis.invoices.list', []), localToday());
  // Touch screens cannot hover: an info button beside each menu item opens its explanation in place.
  const [infoOpen, setInfoOpen] = useState<string | null>(null);
  const toggleInfo = (key: string) => setInfoOpen((k) => (k === key ? null : key));
  const [tabHelp, setTabHelp] = useState<{ label: string; help: { what: string; why: string } } | null>(null);
  // The explanation bubble beside a menu item: shown on hover or keyboard focus, positioned from the item's place on screen.
  const [tip, setTip] = useState<{ title: string; what: string; why?: string; top: number; left: number } | null>(null);
  const tipAnchor = useRef<HTMLElement | null>(null);
  const showTip = (el: HTMLElement, title: string, what: string, why?: string) => {
    tipAnchor.current = el;
    const r = el.getBoundingClientRect();
    setTip({ title, what, why, top: Math.min(r.top, window.innerHeight - 170), left: r.right + 10 });
  };
  const hideTip = () => { tipAnchor.current = null; setTip(null); };
  // On scroll the bubble follows its menu item while it is still pointed at or focused, and goes away otherwise.
  const tipOpen = !!tip;
  useEffect(() => {
    if (!tipOpen) return;
    const onScroll = () => {
      const el = tipAnchor.current;
      if (el && (el.matches(':hover') || el === document.activeElement)) {
        const r = el.getBoundingClientRect();
        setTip((t) => (t ? { ...t, top: Math.min(r.top, window.innerHeight - 170), left: r.right + 10 } : t));
      } else hideTip();
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, [tipOpen]);
  // Kept in refs so the listener is added once: re-adding it when the router updates would forget a "g" pressed a moment earlier.
  const navRef = useRef(navigate);
  navRef.current = navigate;
  const gAt = useRef(0); // when "g" was pressed: the next key (within a second) picks the page
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); return; }
      if (isTyping(e.target) || e.defaultPrevented || document.querySelector('dialog[open]')) return;
      const act = interpretKey(e.key, Date.now() - gAt.current < 1000, { ctrl: e.ctrlKey, meta: e.metaKey, alt: e.altKey });
      gAt.current = 0;
      if (!act) return;
      if (act.type === 'wait-g') gAt.current = Date.now();
      else if (act.type === 'go') navRef.current(act.to);
      else if (act.type === 'help') setHelp(true);
      else if (act.type === 'search') { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  // Moves screen-reader and keyboard users to the new page after a change, but not on first load.
  const lastPath = useRef(loc.pathname);
  useEffect(() => {
    if (lastPath.current === loc.pathname) return;
    lastPath.current = loc.pathname;
    if (!document.activeElement?.closest('input, textarea, select')) document.getElementById('main')?.focus({ preventScroll: true });
  }, [loc.pathname]);
  useEffect(() => { if (loc.pathname === '/upload') guide.dismiss('nav-upload'); }, [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { markVisited(loc.pathname); markRecent(loc.pathname); }, [loc.pathname]);
  useEffect(() => {
    document.title = `${current?.label ?? 'Not found'} · Finlight`;
  }, [current]);
  useEffect(() => {
    let alive = true;
    const check = () => api.get('/api/health').then(() => alive && setApiOk(true)).catch(() => alive && setApiOk(false));
    check();
    const t = setInterval(check, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  let lastGroup = '';
  return (
    <div className={`shell ${open ? 'nav-open' : ''}`}>
      <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
      <Backdrop />
      <PageTranslator />
      {tip && (
        <div id="nav-tip" role="tooltip" className="nav-tip" style={{ top: tip.top, left: tip.left }}>
          <b>{tip.title}</b>
          <p>{tip.what}</p>
          {tip.why && <p className="nav-tip-why"><span>Why:</span> {tip.why}</p>}
        </div>
      )}
      <CommandPalette open={palette} onClose={() => setPalette(false)} onHelp={() => setHelp(true)} />
      <ShortcutHelp open={help} onClose={() => setHelp(false)} />
      <GlobalDrop />
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">
          <div className="brand-mark"><Activity size={19} strokeWidth={2.5} /></div>
          <div>
            <div className="brand-name">Finlight</div>
            <div className="brand-sub">Finance, made clear</div>
          </div>
        </div>
        <nav className="nav" {...(resolveLang(settings.language).code !== 'en' ? { lang: resolveLang(settings.language).code, translate: 'no' } : {})}>
          {pinned.length > 0 && <div className="nav-group">{t('Pinned')}</div>}
          {pinned.map((n) => <NavLink key={`pin-${n.to}`} to={n.to} end={n.to === '/'}><n.icon size={17} /><span>{t(n.label)}</span></NavLink>)}
          {visiblePages(NAV, hiddenPages).map((n) => {
            const gKey = `g:${n.group}`;
            const header = n.group !== lastGroup ? (
              <div key={gKey}>
                <div className="nav-row">
                  <button type="button" className="nav-info" aria-label={`${folded.includes(n.group) ? 'Show' : 'Hide'} the ${n.group} group`} aria-expanded={!folded.includes(n.group)} onClick={() => foldGroup(n.group)}>{folded.includes(n.group) ? <ChevronRight size={14} /> : <ChevronDown size={14} />}</button>
                  <div className="nav-group" tabIndex={0} aria-describedby={tip ? 'nav-tip' : undefined}
                    onMouseEnter={(e) => showTip(e.currentTarget, n.group, helpText?.GROUP_HELP[n.group] ?? '')} onMouseLeave={hideTip} onFocus={(e) => showTip(e.currentTarget, n.group, helpText?.GROUP_HELP[n.group] ?? '')} onBlur={hideTip}>{t(n.group)}</div>
                  <button type="button" className="nav-info" aria-label={`What is ${n.group}?`} aria-expanded={infoOpen === gKey} onClick={() => toggleInfo(gKey)}><Info size={14} /></button>
                </div>
                {infoOpen === gKey && <p className="nav-info-text">{helpText?.GROUP_HELP[n.group]}</p>}
              </div>
            ) : null;
            lastGroup = n.group;
            if (folded.includes(n.group) && !(current && current.to === n.to)) return [header];
            return [
              header,
              <div key={n.to}>
              <div className="nav-row">
              <NavLink to={n.to} end={n.to === '/'} aria-describedby={tip?.title === n.label ? 'nav-tip' : undefined}
                onMouseEnter={(e) => showTip(e.currentTarget, n.label, helpText?.SECTION_HELP[n.to]?.what ?? '', helpText?.SECTION_HELP[n.to]?.why)} onMouseLeave={hideTip}
                onFocus={(e) => showTip(e.currentTarget, n.label, helpText?.SECTION_HELP[n.to]?.what ?? '', helpText?.SECTION_HELP[n.to]?.why)} onBlur={hideTip} onClick={hideTip}>
                <n.icon size={17} />
                <span>{t(n.label)}</span>
                {counts[n.to] ? <span className="nav-count" aria-label={`${counts[n.to]} need attention`}>{counts[n.to]}</span> : null}
                {!n.ready && <span className="dev-dot" aria-label="under development" />}
                {n.to === '/upload' && guide.isOn('nav-upload') && <span className="nav-arrow">&larr; Start here</span>}
              </NavLink>
              <button type="button" className="nav-info" aria-label={`What is ${n.label}?`} aria-expanded={infoOpen === n.to} onClick={() => toggleInfo(n.to)}><Info size={14} /></button>
              </div>
              {infoOpen === n.to && helpText?.SECTION_HELP[n.to] && <p className="nav-info-text">{helpText.SECTION_HELP[n.to].what} <span>Why: {helpText.SECTION_HELP[n.to].why}</span></p>}
              </div>,
            ];
          })}
        </nav>
        <div className="sidebar-foot">
          <FeedbackButton />
          <div className="api-pill">
            <span className={`status-dot ${apiOk ? 'ok' : apiOk === false ? 'bad' : ''}`} />
            {apiOk === null ? 'Checking API…' : apiOk ? 'API connected' : 'API offline'}
          </div>
          {user && (
            <div className="user-chip">
              <div className="avatar" aria-hidden="true">{user.display_name.slice(0, 1).toUpperCase()}</div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="truncate who">{user.display_name}</div>
                <div className="truncate mail">{user.email}</div>
              </div>
              <button className="btn icon sm ghost" aria-label={t('Sign out')} title={t('Sign out')} onClick={logout}><LogOut size={16} /></button>
            </div>
          )}
        </div>
      </aside>
      <div className="scrim" onClick={() => setOpen(false)} />
      {/* Phones and small tablets: the five things people need most, always one tap away at the bottom of the screen. */}
      <nav className="bottom-bar" aria-label="Quick navigation">
        <NavLink to="/" end><Home size={21} aria-hidden="true" /><span>{t('Home')}</span></NavLink>
        <NavLink to="/upload"><UploadCloud size={21} aria-hidden="true" /><span>{t('Upload')}</span></NavLink>
        <NavLink to="/all"><LayoutGrid size={21} aria-hidden="true" /><span>{t('All tools')}</span></NavLink>
        <button type="button" onClick={() => setPalette(true)}><Search size={21} aria-hidden="true" /><span>{t('Search')}</span></button>
        <button type="button" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={21} aria-hidden="true" /><span>{t('Menu')}</span></button>
      </nav>
      <BackToTop />
      <div className="main">
        <header className="topbar">
          <button className="btn icon ghost menu-btn" aria-label="Open navigation" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <div className="topbar-title">
            {current && <><span className="crumb hide-sm">{current.group}</span><span className="crumb-sep hide-sm" aria-hidden="true">/</span></>}
            <span className="here">{current ? t(current.label) : 'Not found'}</span>
          </div>
          <div className="topbar-spacer" />
          {current && current.to !== '/' && <button className="btn sm ghost hide-sm" aria-pressed={pins.includes(current.to)} aria-label={pins.includes(current.to) ? 'Unpin this page' : 'Pin this page'} title={pins.includes(current.to) ? 'Unpin this page' : 'Pin this page to the top of the menu'} onClick={() => togglePin(current.to)}>{pins.includes(current.to) ? <PinOff size={15} aria-hidden="true" /> : <Pin size={15} aria-hidden="true" />}</button>}
          <button className="btn sm ghost" aria-pressed={priv} aria-label={priv ? 'Show amounts' : 'Hide amounts'} title={priv ? 'Show amounts' : 'Blur amounts (tap one to reveal)'} onClick={() => setPriv((p) => !p)}>{priv ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}</button>
          <button className="btn sm ghost no-print hide-sm" aria-label="Print this page" title="Print this page" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /></button>
          <button className="btn sm search-btn" aria-keyshortcuts="Control+K" title="Search pages (Ctrl+K)" onClick={() => setPalette(true)}><Search size={15} aria-hidden="true" /><span>{t('Search')}</span><kbd className="hide-md" aria-hidden="true">Ctrl K</kbd></button>
          <div className="topbar-controls">
            <select className="input compact project-select" aria-label="Active project" value={activeId ?? ''}
              onChange={(e) => { if (e.target.value === '__manage') navigate('/projects'); else setActive(e.target.value || null); }}>
              <option value="">No project selected</option>
              {projects.filter((p) => !p.archived || p.id === activeId).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              <option value="__manage">Manage projects…</option>
            </select>
            <label className="hide-md row" style={{ gap: 6 }}>
              <span className="sr-only">Reporting period</span>
              <input className="input compact" type="month" style={{ width: 132 }} value={settings.periodFrom} aria-label="Period from"
                onChange={(e) => update({ periodFrom: e.target.value })} />
              <span className="faint">–</span>
              <input className="input compact" type="month" style={{ width: 132 }} value={settings.periodTo} aria-label="Period to"
                onChange={(e) => update({ periodTo: e.target.value })} />
            </label>
            <select className="input compact" style={{ width: 88 }} aria-label="Display currency" value={settings.currency}
              onChange={(e) => update({ currency: e.target.value as Currency })}>
              {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <button className="btn icon sm ghost" aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
              onClick={() => update({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })}>
              {resolvedTheme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>
        <main className="content" id="main" tabIndex={-1}>
          <div className="sr-only" role="status">{current?.label ?? ''}</div>
          <StorageWarning />
          {settings.firmName.trim() && <div className="print-brand" aria-hidden="true"><b>{settings.firmName.trim()}</b><span>{current?.label ?? ''} · printed {new Date().toLocaleDateString(undefined, { dateStyle: 'medium' })}</span></div>}
          {settings.periodFrom > settings.periodTo && (
            <div className="callout error" style={{ marginBottom: 16 }}>The reporting period start is after its end. Please correct the date range.</div>
          )}
          <TabHelpContext.Provider value={setTabHelp}>
            <Suspense fallback={<SkeletonCards n={4} />}><Outlet /></Suspense>
          </TabHelpContext.Provider>
          {current && <RelatedPages path={current.to} />}
          {current && (
            <div className="page-about">
              {tabHelp && <AboutBox title={`About: ${tabHelp.label}`} help={tabHelp.help} />}
              <AboutBox title={`About ${current.label}`} help={helpText?.SECTION_HELP[current.to]} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
