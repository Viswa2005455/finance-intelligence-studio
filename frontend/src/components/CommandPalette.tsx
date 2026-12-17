import { Calculator, CornerDownLeft, FileText, Keyboard, LogOut, Mic, Moon, Search, Settings as SettingsIcon, Bookmark, type LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { NAV } from '../nav';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtMoney, fmtNum } from '../lib/format';
import { resolveLang } from '../lib/i18n';
import type { QuickAnswer } from '../lib/money';
import { useSettings } from '../lib/settings';
import { ACTIONS } from '../lib/navMore';

/** Extra words people search by, so "npv" finds Investment Appraisal and "wacc" finds DCF Valuation. */
const KEYWORDS: Record<string, string> = {
  '/': 'home dashboard summary', '/projects': 'folders saved models history', '/upload': 'import file csv excel pdf word text json messy data',
  '/budgeting': 'budget phasing zero based flexible', '/forecasting': 'forecast trend smoothing cagr projection', '/variance': 'budget actual favourable adverse',
  '/costing': 'cvp break even marginal absorption standard cost', '/statements': 'income statement balance sheet cash flow screener import',
  '/ratios': 'liquidity profitability leverage margin roe roce dupont interpretation', '/cash-flow': 'working capital runway dso dpo dio',
  '/accounting': 'lease bond depreciation eps deferred tax materiality journal', '/red-flags': 'beneish altman piotroski forensic fraud manipulation',
  '/peers': 'compare benchmark companies', '/scenarios': 'base optimistic pessimistic', '/sensitivity': 'tornado heatmap break even what if',
  '/dcf': 'valuation wacc capm terminal value fcff monte carlo reverse', '/investment': 'npv irr mirr payback project appraisal capital budgeting',
  '/investments': 'bond duration option black scholes portfolio sharpe', '/markets': 'share price quote risk var volatility beta',
  '/calcs': 'calculator sip fd rd gratuity discount split bill safe to spend runway what if emi', '/life': 'life event wedding festival school baby moving job loss checklist help faq', '/income-tax': 'itr tax regime 87a form 16 3cd audit', '/bottom-line': 'final results output summary all answers download pdf csv excel html', '/borrowing': 'loan true cost apr fees eligibility fixed floating balance transfer consolidation bnpl pay later overdraft', '/everyday': 'split bill tip unit price rent share flatmates friend loan convert currency', '/protection': 'insurance policy renewal life cover health term endowment nominee will family sheet', '/life-stages': 'wedding baby moving first job car cost job loss retirement fire early retire', '/bookkeeping': 'journal trial balance depreciation prepaid accrual petty cash lease payroll chart of accounts year end close', '/analysis-lab': 'break even simulator monte carlo covenant credit risk dupont common size cash bridge working capital days fraud', '/growth-tools': 'customer lifetime value cac funnel seasonal supplier reorder eoq staff cost new shop branch loan equity projection price test product profit', '/device-data': 'backup restore export import encrypt passphrase wipe delete device data privacy', '/practice': 'quiz practice learn test questions score', '/money-log': 'expenses income transactions log track spending categories csv bank import recurring subscriptions sinking fund mileage', '/budget-vs-actual': 'budget limit actual overspend category safe to spend daily allowance', '/monthly-report': 'monthly report summary month review print share spending income', '/bills': 'bills reminders due date rent phone insurance autopay calendar ics overdue', '/net-worth': 'net worth assets liabilities debts snapshot history trend wealth', '/invoices': 'invoices receivables owed customers payment overdue reminder chase debtors', '/tax-folder': 'tax folder deductions receipts insurance medical donation claim accountant year end', '/goals': 'goals savings target deadline emergency fund trip phone deposit progress', '/shared': 'shared expenses split trip flat roommates group settle up owe friends', '/today': 'today dashboard alerts overdue due attention search everything', '/holdings': 'investments holdings shares mutual fund sip gold fd xirr rebalance allocation debt loan emi snowball avalanche prepay credit card lent borrowed', '/household': 'family kids pocket money jar chores grocery prices shop maid driver salary leave advance gas cylinder fuel mileage warranty appliance inventory medicines school fees festival wedding gifts couples allowance', '/review': 'year in review wrapped trends compare months years date range report merchant weekend forecast cash flow lowest balance', '/sitemap': 'all pages list index hide menu sitemap', '/shop': 'shop sales stock udhaar credit book supplier cash drawer price list salary slip margin discount', '/habits': 'habits streak monthly review rules wishlist wait 30 days hours of work yearly goals', '/lessons': 'lessons learn myths facts scam upi fraud challenge first salary kids insurance credit score retirement guide', '/about': 'about version changelog known issues what is new does not do sources', '/insights': 'chart heatmap calendar sankey flow waterfall anomaly unusual forecast trend biggest changes picture', '/business-tools': 'invoice payroll team cost cash runway loan ready discount vat gst sales tax small business', '/planner': 'debt snowball avalanche credit card emergency fund education raise freelancer net worth subscriptions plan', '/world-tax': 'country tax usa uk china pakistan bangladesh indonesia nigeria brazil mexico japan how to file income tax abroad', '/gst': 'gstr 3b gstr 1 2b reconciliation return', '/model-check': 'excel errors formulas audit',
  '/assistant': 'ai chat claude ask', '/ai-health': 'model status provider', '/reports': 'export pack word pdf excel', '/learn': 'methodology formulas help learn',
  '/investing': 'investing tools xirr sip mutual fund returns retirement corpus rent or buy home loan real return inflation life insurance cover bond price yield duration dividend discount model comparable companies multiples ev ebitda pe',
  '/accountant': 'accountant toolkit cash flow statement indirect method journal entries trial balance payables ageing creditors inventory fifo weighted average audit sample size materiality standard costing variances',
  '/advisory': 'advisory toolkit project report dpr dscr term loan working capital limit mpbf turnover method startup valuation vc method scorecard berkus cap table dilution esop unit economics ltv cac churn currency forex exposure bank reconciliation brs',
  '/calculators': 'calculators loan emi prepayment savings goal pricing price hire cost break even working capital gstin check receivables ageing overdue invoices',
  '/glossary': 'glossary terms definitions meaning what is wacc dso margin',
  '/self-check': 'self check test known answers verify engine textbook',
  '/all': 'all tools every section tiles home menu list',
  '/calendar': 'compliance calendar due dates deadlines gst return filing reminder tax audit',
  '/close': 'month end close checklist reconcile sign off accounting period',
  '/my-money': 'my money profile health score emergency fund runway stress test life event job loss marriage child home retirement windfall decision journal statement spending subscriptions budget household',
  '/protect': 'protect scam ponzi fraud too good to be true guaranteed return fees expense ratio hidden charges loan offer flat rate apr true interest processing fee',
  '/settings': 'password theme dark light export delete account currency background motion',
};

/** Where each kind of saved model opens. */
const SAVED_ROUTE: Record<string, string> = {
  dcf: '/dcf', scenarios: '/scenarios', budget: '/budgeting', statements: '/statements', cash_budget: '/cash-flow', variance: '/variance', ratios: '/ratios',
  forecast: '/forecasting', investment: '/investment', costing: '/costing', accounting: '/accounting', investments: '/investments', income_tax: '/income-tax', gst: '/gst', checklist: '/close',
};

interface Entry { id: string; label: string; hint: string; icon: LucideIcon; search: string; run: () => void; section: 'Pages' | 'Files' | 'Saved models' | 'Actions' }

/** Browser speech recognition, where the phone or computer offers it (Chrome, Edge, Safari). */
type Recog = { lang: string; interimResults: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void };
const SpeechRec = typeof window !== 'undefined' ? ((window as unknown as { SpeechRecognition?: new () => Recog; webkitSpeechRecognition?: new () => Recog }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Recog }).webkitSpeechRecognition) : undefined;
const SPEECH_LOCALE: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN', bn: 'bn-IN', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ar: 'ar-SA', zh: 'zh-CN', ja: 'ja-JP' };

const matches = (text: string, q: string) => q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => text.includes(t));

/** Jump to any page, recent file or saved model from the keyboard: Ctrl/Cmd + K (or "/"), type a few letters, Enter. */
export function CommandPalette({ open, onClose, onHelp }: { open: boolean; onClose: () => void; onHelp: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { update, resolvedTheme, settings } = useSettings();
  const [answer, setAnswer] = useState<QuickAnswer | null>(null);
  const [listening, setListening] = useState(false);
  const spoken = useRef(false);
  const recog = useRef<Recog | null>(null);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [files, setFiles] = useState<{ id: string; name: string; summary: string }[]>([]);
  const [saved, setSaved] = useState<{ id: string; name: string; kind: string }[]>([]);

  // Recent files and saved models are fetched each time the palette opens, so they are never stale.
  useEffect(() => {
    if (!open) return;
    let alive = true;
    api.get<{ uploads: { id: string; name: string; summary: string }[] }>('/api/uploads').then((r) => alive && setFiles(r.uploads.slice(0, 8))).catch(() => undefined);
    api.get<{ items: { id: string; name: string; kind: string }[] }>('/api/saved').then((r) => alive && setSaved(r.items.slice(0, 8))).catch(() => undefined);
    return () => { alive = false; };
  }, [open]);

  const entries = useMemo<Entry[]>(() => {
    const go = (to: string) => () => { onClose(); navigate(to); };
    const pages: Entry[] = NAV.map((n) => ({ id: `p:${n.to}`, label: n.label, hint: n.group + (n.ready ? '' : ' (in development)'), icon: n.icon, search: `${n.label} ${n.group} ${KEYWORDS[n.to] ?? ''}`.toLowerCase(), run: go(n.to), section: 'Pages' }));
    const fileEntries: Entry[] = files.map((f) => ({ id: `f:${f.id}`, label: f.name, hint: f.summary, icon: FileText, search: `${f.name} file upload ${f.summary}`.toLowerCase(), run: go(`/upload?file=${f.id}`), section: 'Files' }));
    const savedEntries: Entry[] = saved.map((s) => ({ id: `s:${s.id}`, label: s.name, hint: `Saved ${s.kind.replace('_', ' ')}`, icon: Bookmark, search: `${s.name} saved model ${s.kind}`.toLowerCase(), run: go(`${SAVED_ROUTE[s.kind] ?? '/projects'}?saved=${s.id}`), section: 'Saved models' }));
    const actions: Entry[] = [
      { id: 'a:theme', label: resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode', hint: 'Action', icon: Moon, search: 'theme dark light mode switch', run: () => { onClose(); update({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' }); }, section: 'Actions' },
      { id: 'a:keys', label: 'Show keyboard shortcuts', hint: 'Action', icon: Keyboard, search: 'keyboard shortcuts help keys', run: () => { onClose(); onHelp(); }, section: 'Actions' },
      { id: 'a:settings', label: 'Open settings', hint: 'Action', icon: SettingsIcon, search: 'settings preferences background motion', run: go('/settings'), section: 'Actions' },
      ...ACTIONS.map((a, i) => ({ id: `q:${i}`, label: a.label, hint: 'Quick action', icon: CornerDownLeft, search: `${a.label} ${a.words}`.toLowerCase(), run: go(a.to), section: 'Actions' as const })),
      { id: 'a:out', label: 'Sign out', hint: 'Action', icon: LogOut, search: 'sign out logout', run: () => { onClose(); void logout(); }, section: 'Actions' },
    ];
    return [...pages, ...fileEntries, ...savedEntries, ...actions];
  }, [files, saved, navigate, onClose, onHelp, logout, update, resolvedTheme]);

  const results = useMemo(() => {
    const hits = entries.filter((e) => matches(e.search, q));
    if (!q) return [...hits.filter((e) => e.section === 'Pages'), ...hits.filter((e) => e.section === 'Files').slice(0, 3), ...hits.filter((e) => e.section === 'Saved models').slice(0, 3), ...hits.filter((e) => e.section === 'Actions')];
    const rank = (e: Entry) => (e.label.toLowerCase().startsWith(q.toLowerCase()) ? 0 : e.label.toLowerCase().includes(q.toLowerCase()) ? 1 : 2);
    return hits.sort((a, b) => rank(a) - rank(b));
  }, [entries, q]);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setQ(''); setActive(0); d.showModal(); requestAnimationFrame(() => input.current?.focus()); }
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => setActive(0), [q]);
  // Typed or spoken sums ("emi 50 lakh 9% 20y") are answered at the top. The parser loads only when needed.
  useEffect(() => {
    if (q.trim().length < 4 || !/\d/.test(q)) { setAnswer(null); return; }
    let alive = true;
    void import('../lib/money').then((m) => { if (alive) setAnswer(m.quickAnswer(q)); });
    return () => { alive = false; };
  }, [q]);
  const answerText = answer ? (answer.unit === 'money' ? fmtMoney(answer.answer, settings.currency) : answer.unit === 'percent' ? `${fmtNum(answer.answer, 2)}%` : `${fmtNum(answer.answer, 1)} years`) : '';
  useEffect(() => {
    if (!spoken.current || !answer || typeof speechSynthesis === 'undefined') return;
    spoken.current = false;
    const u = new SpeechSynthesisUtterance(`${answer.title}: ${answerText}`);
    u.lang = SPEECH_LOCALE[resolveLang(settings.language).code] ?? 'en-IN';
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }, [answer, answerText, settings.language]);
  useEffect(() => { if (!open) recog.current?.stop(); }, [open]);
  const listen = () => {
    if (!SpeechRec) return;
    if (listening) { recog.current?.stop(); return; }
    const r = new SpeechRec();
    r.lang = SPEECH_LOCALE[resolveLang(settings.language).code] ?? 'en-IN';
    r.interimResults = false;
    r.onresult = (e) => { const t = e.results[0]?.[0]?.transcript ?? ''; spoken.current = true; setQ(t); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recog.current = r;
    setListening(true);
    r.start();
  };
  useEffect(() => { document.getElementById(`palette-opt-${active}`)?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); results[active].run(); }
  };

  return (
    <dialog ref={ref} className="palette" aria-label="Go to a page" onClose={onClose} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {open && (
        <div onKeyDown={onKey}>
          <div className="palette-input">
            <Search size={17} aria-hidden="true" />
            <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, or type a sum: emi 50 lakh 9% 20y"
              role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={results[active] ? `palette-opt-${active}` : undefined} aria-label="Search pages" />
            {SpeechRec && <button type="button" className={`btn icon sm palette-mic ${listening ? 'on' : ''}`} onClick={listen} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Speak your search or sum'}><Mic size={16} /></button>}
            <kbd>Esc</kbd>
          </div>
          {answer && (
            <div className="palette-answer" role="status" aria-live="polite">
              <Calculator size={18} aria-hidden="true" />
              <div><div className="faint" style={{ fontSize: 12.5 }}>{answer.title}</div><b className="palette-answer-value">{answerText}</b><div className="faint" style={{ fontSize: 12.5 }}>{answer.detail}</div></div>
            </div>
          )}
          <ul id="palette-list" role="listbox" className="palette-list">
            {results.map((n, i) => (
              <li key={n.id} id={`palette-opt-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''}
                onMouseMove={() => setActive(i)} onClick={() => n.run()}>
                <n.icon size={16} aria-hidden="true" />
                <span className="grow truncate">{n.label}</span>
                <span className="faint truncate" style={{ maxWidth: '40%' }}>{n.section === 'Pages' ? n.hint : `${n.section}${n.hint && n.section !== 'Actions' ? ` · ${n.hint}` : ''}`}</span>
                {i === active && <CornerDownLeft size={14} aria-hidden="true" />}
              </li>
            ))}
            {results.length === 0 && <li className="palette-empty">Nothing matches “{q}”. Try a topic such as tax, budget or valuation.</li>}
          </ul>
        </div>
      )}
    </dialog>
  );
}
