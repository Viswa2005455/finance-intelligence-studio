import { AlertTriangle, ChevronDown, ClipboardCopy, Copy, GraduationCap, HelpCircle, Info, Share2, CheckCircle2, XCircle, Construction } from 'lucide-react';
import { cloneElement, createContext, isValidElement, memo, useContext, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { problemLog } from '../lib/api';
import { glossify } from '../lib/glossary';
import { readingAsText, shareReadingCard } from '../lib/shareCard';
import { useToast } from '../lib/toast';
import type { Level, Reading } from '../lib/readings'; // types only: the wording itself loads with the pages that use it
import { isNum, parseInputNumber } from '../lib/format';
import { useMaybeSettings, useSettings, useT } from '../lib/settings';

export function PageHeader({ title, subtitle, actions, badge }: { title: string; subtitle?: ReactNode; actions?: ReactNode; badge?: ReactNode }) {
  const t = useT();
  return (
    <header className="page-header">
      <div>
        <div className="row">
          <h1>{t(title)}</h1>
          {badge}
        </div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, subtitle, actions, children, className = '', flush }: {
  title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string; flush?: boolean;
}) {
  return (
    <section className={`card ${flush ? 'flush' : ''} ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <div className="card-sub">{subtitle}</div>}
          </div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Value that briefly highlights when it changes (KPI updates after assumption changes). */
export function FlashValue({ value, className = '' }: { value: string; className?: string }) {
  const [flash, setFlash] = useState(false);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current !== value) {
      prev.current = value;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 500);
      return () => clearTimeout(t);
    }
  }, [value]);
  return <div className={`${className} ${flash ? 'flash' : ''}`}>{value}</div>;
}

/** Text with finance terms (WACC, DSO, terminal value...) explained on hover or keyboard focus. */
export function Glossed({ text }: { text: string }) {
  return <>{glossify(text).map((p, i) => (typeof p === 'string' ? p : <span key={i} className="gloss" tabIndex={0} data-def={p.def} aria-label={`${p.term}: ${p.def}`}>{p.term}</span>))}</>;
}

export function Kpi({ label, value, delta, deltaTone, hint, spark, how }: { label: string; value: string; delta?: ReactNode; deltaTone?: 'pos' | 'neg' | 'muted'; hint?: string; spark?: ReactNode; how?: ReactNode }) {
  const depth = useMaybeSettings()?.depth;
  const [showHow, setShowHow] = useState(depth === 'expert');
  return (
    <div className="card kpi" title={hint}>
      <div className="kpi-label">{label}{how && <button type="button" className="kpi-how" aria-expanded={showHow} aria-label={`Show how ${label} is calculated`} onClick={() => setShowHow((v) => !v)}><HelpCircle size={14} /></button>}</div>
      <div className="kpi-top">
        <FlashValue className="kpi-value" value={value} />
        {spark && <div className="kpi-spark">{spark}</div>}
      </div>
      {delta && <div className={`kpi-delta ${deltaTone ?? 'muted'}`}>{delta}</div>}
      {how && showHow && <div className="kpi-how-panel">{how}</div>}
    </div>
  );
}

/** Label + control. A single <input>/<select>/<textarea> child is linked to the label automatically. */
export function Field({ label, hint, children, htmlFor }: { label: ReactNode; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  const autoId = useId();
  let id = htmlFor;
  let control = children;
  if (!id && isValidElement(children) && typeof children.type === 'string' && ['input', 'select', 'textarea'].includes(children.type)) {
    const own = (children.props as { id?: string }).id;
    id = own ?? autoId;
    if (!own) control = cloneElement(children as ReactElement<{ id?: string }>, { id });
  }
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      {control}
      {hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}

/**
 * Numeric input. With `percent`, the user types 12.5 and the component reports 0.125.
 * Empty input reports null — it is never silently turned into zero.
 */
/**
 * The most a length of time can sensibly be. Calculators step through every month or year, so a mistyped
 * 999999999999 years would freeze the tab. Money and other amounts have no ceiling.
 */
export function periodCeiling(label: unknown): number | undefined {
  if (typeof label !== 'string') return undefined;
  if (/\bdays\b/i.test(label)) return 36500;
  // "Year 1" is which year, not how many; a lone "Year" is a calendar year; revenue is money.
  if (/^year$|\b(year|month) \d|\brevenue\b/i.test(label)) return undefined;
  return /(^|\()(years?|months?)\b|\b(years|months)\)|\b(loan|repayment|how many|warranty|new loan:) (years|months)\b|number of (payments|instal?lments|instalments)|\b(years|months)$|\bperiods\b/i.test(label) && !/₹|\bsales\b|\bprice\b/i.test(label) ? 1200 : undefined;
}

export function NumberField({ label, value, onChange, percent, suffix, hint, min, max, required, compact, ariaLabel }: {
  label?: ReactNode; value: number | null; onChange: (v: number | null) => void; percent?: boolean; suffix?: string;
  hint?: ReactNode; min?: number; max?: number; required?: boolean; compact?: boolean; ariaLabel?: string;
}) {
  const id = useId();
  const toText = (v: number | null) => (isNum(v) ? String(Number((percent ? v * 100 : v).toPrecision(12))) : '');
  const [text, setText] = useState(toText(value));
  const lastEmitted = useRef<number | null>(value);

  useEffect(() => {
    if (value !== lastEmitted.current) {
      setText(toText(value));
      lastEmitted.current = value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, percent]);

  const ceiling = periodCeiling(label) ?? periodCeiling(ariaLabel);
  const parsed = parseInputNumber(text);
  const shown = parsed;
  const tooLong = ceiling !== undefined && parsed !== null && Math.abs(parsed) > ceiling;
  const invalid = tooLong || (text.trim() !== '' && parsed === null) || (required && parsed === null) ||
    (shown !== null && ((min !== undefined && shown < min) || (max !== undefined && shown > max)));

  const input = (
    <div className="input-wrap">
      <input
        id={id}
        className={`input ${compact ? 'compact' : ''} ${invalid ? 'invalid' : ''}`}
        inputMode="decimal"
        value={text}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        onChange={(e) => {
          setText(e.target.value);
          const typed = parseInputNumber(e.target.value);
          const p = typed !== null && ceiling !== undefined && Math.abs(typed) > ceiling ? null : typed;
          const out = p === null ? null : percent ? p / 100 : p;
          lastEmitted.current = out;
          onChange(out);
        }}
      />
      {(percent || suffix) && <span className="suffix">{percent ? '%' : suffix}</span>}
    </div>
  );
  if (!label) return input;
  return <Field label={label} hint={tooLong ? `Use ${ceiling} or less` : hint} htmlFor={id}>{input}</Field>;
}

type TabHelp = { what: string; why: string };
/** Lets a page's main tabs tell the layout which section is open, so its "About" box can explain that section at the end of the page. */
export const TabHelpContext = createContext<((h: { label: string; help: TabHelp } | null) => void) | null>(null);

export function Tabs<T extends string>({ value, onChange, options, label, help }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string; help?: Record<string, TabHelp> }) {
  const tipId = useId();
  const [tip, setTip] = useState<{ v: T; top: number; left: number } | null>(null);
  const report = useContext(TabHelpContext);
  const current = options.find((o) => o.value === value);
  const currentLabel = typeof current?.label === 'string' ? current.label : String(value);
  useEffect(() => {
    if (!help || !report) return;
    const h = help[value];
    report(h ? { label: currentLabel, help: h } : null);
  }, [value, help, report, currentLabel]);
  useEffect(() => () => { if (help && report) report(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const show = (el: HTMLElement, v: T) => {
    if (!help?.[v]) return;
    const r = el.getBoundingClientRect();
    setTip({ v, top: r.bottom + 8, left: Math.max(8, Math.min(r.left, window.innerWidth - 310)) });
  };
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    const list = listRef.current;
    if (el && list && list.scrollWidth > list.clientWidth) list.scrollTo({ left: el.offsetLeft - 12, behavior: 'smooth' });
  }, [value]);
  const tipHelp = tip && help ? help[tip.v] : undefined;
  const tipLabel = tip ? options.find((o) => o.value === tip.v)?.label : null;
  return (
    <>
    <div className="tabs" role="tablist" aria-label={label} ref={listRef}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" className="tab" aria-selected={value === o.value} onClick={() => { setTip(null); onChange(o.value); }}
          aria-describedby={tip?.v === o.value ? tipId : undefined}
          onMouseEnter={(e) => show(e.currentTarget, o.value)} onMouseLeave={() => setTip(null)} onFocus={(e) => show(e.currentTarget, o.value)} onBlur={() => setTip(null)}>
          {o.label}
        </button>
      ))}
      {tip && tipHelp && (
        <div id={tipId} role="tooltip" className="nav-tip" style={{ top: tip.top, left: tip.left }}>
          <b>{tipLabel}</b>
          <p>{tipHelp.what}</p>
          <p className="nav-tip-why"><span>Why:</span> {tipHelp.why}</p>
        </div>
      )}
    </div>
    {help?.[value] && <p className="tab-hint">{help[value].what}</p>}
    </>
  );
}

export function Badge({ children, tone }: { children: ReactNode; tone?: 'accent' | 'pos' | 'warn' | 'neg' | 'info' | 'sample' }) {
  return <span className={`badge ${tone ?? ''}`}>{children}</span>;
}

export function SampleBadge({ text = 'Sample data' }: { text?: string }) {
  return <Badge tone="sample">{text}</Badge>;
}

export function Callout({ tone = 'info', title, children }: { tone?: 'info' | 'warn' | 'error' | 'success'; title?: ReactNode; children?: ReactNode }) {
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'error' ? XCircle : tone === 'success' ? CheckCircle2 : Info;
  return (
    <div className={`callout ${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon size={17} />
      <div>
        {title && <div style={{ fontWeight: 600 }}>{title}</div>}
        {children}
      </div>
    </div>
  );
}

export function Warnings({ items }: { items?: string[] | null }) {
  if (!items?.length) return null;
  return (
    <Callout tone="warn" title={items.length === 1 ? 'Check this' : `${items.length} things to check`}>
      <ul>{items.map((w) => <li key={w}>{w}</li>)}</ul>
    </Callout>
  );
}

export function Formula({ children }: { children: ReactNode }) {
  const s = useMaybeSettings();
  if (s?.depth === 'simple') return null;
  return <div className="formula">{children}</div>;
}

export function Disclosure({ title, children, open, icon }: { title: ReactNode; children: ReactNode; open?: boolean; icon?: ReactNode }) {
  return (
    <details className="disclosure" open={open}>
      <summary>{icon}{title}<ChevronDown size={16} className="chev" /></summary>
      <div className="body">{children}</div>
    </details>
  );
}

/** Formula explanation panel shown when Learning mode is on (Settings). */
export function LearnBox({ title, children }: { title: string; children: ReactNode }) {
  const { settings } = useSettings();
  if (!settings.learningMode || settings.depth === 'simple') return null;
  return <Disclosure title={<span>Learn: {title}</span>} icon={<GraduationCap size={16} className="pos" />}>{children}</Disclosure>;
}

export function Skeleton({ h = 16, w = '100%' }: { h?: number; w?: number | string }) {
  return <div className="skeleton" style={{ height: h, width: w }} />;
}

export function SkeletonCards({ n = 4 }: { n?: number }) {
  return (
    <div className={`grid cols-${n}`}>
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card"><Skeleton h={12} w="40%" /><div className="mt-sm"><Skeleton h={26} w="70%" /></div></div>
      ))}
    </div>
  );
}

/** Short heading for an error, chosen from what the message says, so people see what kind of problem it is. */
export function errorTitle(error: string): string {
  if (/not answering|still starting/i.test(error)) return 'The server is not ready yet';
  if (/went wrong on our side/i.test(error)) return 'Something went wrong on our side';
  if (/inputs need attention/i.test(error)) return 'Check your inputs';
  if (/too large/i.test(error)) return 'That is too large';
  if (/too many/i.test(error)) return 'Slow down for a moment';
  if (/did not answer within/i.test(error)) return 'This is taking too long';
  return 'That did not work';
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const [copied, setCopied] = useState(false);
  const details = problemLog.get(error);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${error}\n\n${details ?? ''}\nPage: ${window.location.pathname}`.trim());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: the details stay visible below */ }
  };
  return (
    <Callout tone="error" title={errorTitle(error)}>
      <div>{error}</div>
      <div className="row mt-sm" style={{ gap: 8, flexWrap: 'wrap' }}>
        {onRetry && <button className="btn sm" onClick={onRetry}>Retry</button>}
        {details && <button className="btn sm ghost" onClick={copy}><Copy size={14} />{copied ? 'Copied' : 'Copy details'}</button>}
      </div>
      {details && <details className="faint" style={{ fontSize: 12, marginTop: 6 }}><summary>Technical details</summary><pre style={{ whiteSpace: 'pre-wrap', margin: '4px 0 0' }}>{details}</pre></details>}
    </Callout>
  );
}

const LEVEL_LABEL: Record<Level, string> = { strong: 'Strong', good: 'Healthy', watch: 'Watch', concern: 'Concern', info: 'Context' };
const READING_TONE = { strong: 'pos', good: 'accent', watch: 'warn', concern: 'neg', info: 'info' } as const;

/** "In plain English": what a page's result means, wording only: the numbers come from the engines. */
export function ReadingCard({ reading, title = 'In plain English', showNext = true }: { reading: Reading | null | undefined; title?: string; showNext?: boolean }) {
  const { settings } = useSettings();
  const toast = useToast();
  if (!reading) return null;
  const firm = settings.firmName.trim() || undefined;
  const copy = async () => {
    try { await navigator.clipboard.writeText(readingAsText(reading, title, LEVEL_LABEL[reading.level], firm)); toast('Copied. Paste it into an email or message.'); }
    catch { toast('Could not copy here. Select the text and copy it instead.', 'error'); }
  };
  const share = async () => {
    const how = await shareReadingCard(reading, title, LEVEL_LABEL[reading.level], firm);
    if (how === 'downloaded') toast('Saved as a picture.');
  };
  return (
    <Card title={title} subtitle="A reading of the figures below, using stated rules of thumb"
      actions={<span className="row" style={{ gap: 6 }}>
        <button type="button" className="btn sm ghost no-print" aria-label="Copy this reading as text for a client" title="Copy as text for a client" onClick={copy}><ClipboardCopy size={14} /></button>
        <button type="button" className="btn sm ghost no-print" aria-label="Share this reading as a picture" title="Share as a picture (or save it)" onClick={share}><Share2 size={14} /></button>
        <Badge tone={READING_TONE[reading.level]}>{LEVEL_LABEL[reading.level]}</Badge>
      </span>}>
      <div className={`insight ${reading.level}`} style={{ marginTop: 0 }}>
        <b style={{ fontSize: 14 }}><Glossed text={reading.headline} /></b>
        <ul className="summary-list">{reading.points.map((p) => <li key={p}><Glossed text={p} /></li>)}</ul>
        {reading.caution && <p className="faint" style={{ fontSize: 12 }}><b>Watch out:</b> <Glossed text={reading.caution} /></p>}
        {showNext && reading.next && reading.next.length > 0 && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <span className="faint" style={{ fontSize: 12 }}>Next:</span>
            {reading.next.map((n) => <Link key={n.to} to={n.to} className="btn sm">{n.label}</Link>)}
          </div>
        )}
      </div>
    </Card>
  );
}

/** A collapsible block for a page's inputs, so the results can come first. Closed by default on small
 * screens is handled by the caller via `open`. The summary line shows the current key settings. */
export function Setup({ title, summary, open, children }: { title: ReactNode; summary?: ReactNode; open?: boolean; children: ReactNode }) {
  return (
    <details className="setup card" open={open}>
      <summary>
        <span className="setup-title">{title}</span>
        {summary && <span className="setup-summary faint">{summary}</span>}
        <ChevronDown size={16} className="chev" />
      </summary>
      <div className="setup-body">{children}</div>
    </details>
  );
}

export function EmptyState({ icon, title, children, action, heading: Heading = 'h3' }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode; heading?: 'h1' | 'h3' }) {
  return (
    <div className="empty">
      <div className="icon-ring">{icon}</div>
      <Heading>{title}</Heading>
      <div style={{ maxWidth: 520, margin: '0 auto' }}>{children}</div>
      {action && <div className="mt">{action}</div>}
    </div>
  );
}

export function UnderDevelopment({ title, phase, summary, planned, available }: {
  title: string; phase: string; summary: string; planned: string[]; available?: { to: string; label: string }[];
}) {
  return (
    <div className="page">
      <PageHeader title={title} badge={<Badge tone="warn">Under development · {phase}</Badge>} subtitle={summary} />
      <div className="grid cols-2">
        <Card title="Planned for this module" subtitle="Not implemented yet. Nothing on this page is a working calculation.">
          <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>{planned.map((p) => <li key={p}>{p}</li>)}</ul>
        </Card>
        <Card title="What you can use today">
          <EmptyState icon={<Construction size={22} />} title="This module is being built">
            Related features that already work:
          </EmptyState>
          <div className="row" style={{ justifyContent: 'center' }}>
            {available?.map((a) => <Link key={a.to} className="btn sm" to={a.to}>{a.label}</Link>)}
          </div>
        </Card>
      </div>
    </div>
  );
}

/** Renders `render()` again only when one of `deps` changes (compared with Object.is). Wrap charts and
 * large result tables in it so typing in an input does not redraw them before the new result arrives. */
export const Stable = memo(
  function Stable({ render }: { deps: readonly unknown[]; render: () => ReactNode }) { return <>{render()}</>; },
  (a, b) => a.deps.length === b.deps.length && a.deps.every((d, i) => Object.is(d, b.deps[i])),
);

/** "What it is / Why use it", shown at the end of a page or tool so nobody has to guess what a section is for. */
export function AboutBox({ title, help }: { title: string; help: { what: string; why: string } | undefined }) {
  const t = useT();
  if (!help) return null;
  return (
    <section className="about-box no-print" aria-label={title}>
      <div className="about-box-title"><Info size={15} aria-hidden="true" />{title}</div>
      <dl>
        <div><dt>{t('What it is')}</dt><dd>{help.what}</dd></div>
        <div><dt>{t('Why use it')}</dt><dd>{help.why}</dd></div>
      </dl>
    </section>
  );
}
