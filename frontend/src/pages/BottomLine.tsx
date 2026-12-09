import { Code2, FileSpreadsheet, FileText, ListChecks, Printer } from 'lucide-react';
import { nextSteps, plainWords, reportCharts, whatIf, yearOnYear } from '../lib/reportExtras';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Badge, Callout, Card, EmptyState, ErrorBox, Field, Kpi, PageHeader, Skeleton } from '../components/ui';
import { api } from '../lib/api';
import { buildBottomLine, bottomLineCsv, bottomLineHtml, bottomLineSheets, showValue, type ForensicIn, type ProfileIn, type RatioIn, type RatioSummaryIn } from '../lib/bottomLine';
import { toCompany, useCompanySources, type StatementData } from '../lib/company';
import { downloadFile } from '../lib/format';
import { loadRaw, save } from '../lib/storage';
import { useToast } from '../lib/toast';
import { useAsync } from '../lib/useApi';
import { downloadXlsx } from '../lib/xlsx';

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const lastIndex = (a: (number | null)[]) => { for (let i = a.length - 1; i >= 0; i--) if (isNum(a[i])) return i; return -1; };
const fileSafe = (s: string) => s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'company';

/** Bottom Line: every answer worked out for one uploaded or saved set of statements, on one page, ready to print or
 * download. The separate pages (Statements, Ratios, Red flags) stay for anyone who wants the detail. */
export function BottomLine() {
  const toast = useToast();
  const [params] = useSearchParams();
  const { sources } = useCompanySources();
  const real = (sources ?? []).filter((s) => !s.isExample);
  const fromUrl = params.get('file');
  const [id, setId] = useState<string>(() => (fromUrl ? `upload:${fromUrl}` : loadRaw('fis.dashboard.company', '')));
  const src = real.find((s) => s.id === id) ?? real[0];
  const [data, setData] = useState<StatementData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!src) return;
    setData(null); setLoadError(null);
    src.load().then(setData).catch((e) => setLoadError((e as Error).message));
  }, [src]);
  const pick = (v: string) => { setId(v); save('fis.dashboard.company', v); };

  const company = useMemo(() => (data ? toCompany(data) : null), [data]);
  const key = JSON.stringify(company);
  const prof = useAsync((signal) => api.post<ProfileIn>('/api/analysis/profile', company, { signal }), [key], !!company);
  const twoYears = (company?.periods.length ?? 0) >= 2;
  const fx = useAsync((signal) => api.post<ForensicIn>('/api/analysis/forensic', company, { signal }), [key], !!company && twoYears);
  const ratioBody = useMemo(() => {
    if (!company) return null;
    const out: Record<string, number> = {};
    for (const [k, vals] of Object.entries(company.items)) {
      const i = lastIndex(vals);
      if (i < 0) continue;
      out[k] = vals[i] as number;
      if (i > 0 && isNum(vals[i - 1])) out[`${k}_prior`] = vals[i - 1] as number;
    }
    return { data: out, period_days: 365, industry: loadRaw('fis.ratios.industry', 'general') };
  }, [company]);
  const rat = useAsync((signal) => api.post<{ ratios: RatioIn[]; summary?: RatioSummaryIn }>('/api/finance/ratios', ratioBody, { signal }), [JSON.stringify(ratioBody)], !!ratioBody);

  const name = data?.company || src?.name.replace(/ \((uploaded file|open on .*)\)$/, '') || 'Company';
  const waiting = !!company && (prof.loading || rat.loading || (twoYears && fx.loading));
  const bl = useMemo(() => (company && !waiting
    ? buildBottomLine(name, prof.data ?? null, rat.data?.ratios ?? null, rat.data?.summary ?? null, twoYears ? fx.data ?? null : null)
    : null), [company, waiting, name, prof.data, rat.data, fx.data, twoYears]);
  const extra = useMemo(() => {
    if (!bl) return null;
    const p = prof.data ?? null;
    const yoy = p ? yearOnYear(p) : [];
    return {
      plain: plainWords(bl, p), steps: nextSteps(bl), charts: p ? reportCharts(p).map((c) => c.svg) : [],
      yoy: yoy.map((y) => ({ label: y.label, now: showValue(y.now, y.unit), changeText: y.changeText, arrow: y.arrow })), yoyRaw: yoy,
    };
  }, [bl, prof.data]);
  const [salesPct, setSalesPct] = useState(0);
  const [costPct, setCostPct] = useState(0);
  const what = useMemo(() => (prof.data ? whatIf(prof.data, salesPct, costPct) : null), [prof.data, salesPct, costPct]);
  const sections = useMemo(() => (bl ? [...new Set(bl.rows.map((r) => r.section))] : []), [bl]);
  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const base = `bottom-line-${fileSafe(name)}`;

  const exportAs = (kind: 'xlsx' | 'csv' | 'html') => {
    if (!bl) return;
    if (kind === 'xlsx') downloadXlsx(`${base}.xlsx`, bottomLineSheets(bl));
    else if (kind === 'csv') downloadFile(`${base}.csv`, bottomLineCsv(bl));
    else downloadFile(`${base}.html`, bottomLineHtml(bl, today, extra ?? undefined), 'text/html;charset=utf-8');
    toast(`${kind === 'xlsx' ? 'Excel' : kind.toUpperCase()} file downloaded`);
  };

  if (!sources) return <div className="page"><Skeleton h={200} /></div>;
  if (!real.length) return (
    <div className="page">
      <PageHeader title="Bottom Line" subtitle="Every answer for your statements on one page, ready to print or download." />
      <EmptyState icon={<ListChecks size={22} />} title="Upload or save a company first" action={<Link className="btn primary" to="/upload">Upload a file</Link>}>
        Upload an annual report or statement file, or save a company on Financial Statements. Its results then appear here in one place.
      </EmptyState>
    </div>
  );

  return (
    <div className="page bottom-line">
      <div className="print-brand"><b>Finlight</b><span>Bottom Line · prepared {today}</span></div>
      <PageHeader title="Bottom Line" badge={<Badge tone="accent">All results</Badge>}
        subtitle="Every answer for one set of statements, gathered from Statements, Ratios and Red flags. Print it, save it as PDF, or download it as Excel, CSV or a web page."
        actions={<span className="row no-print" style={{ gap: 6 }}>
          <button className="btn primary" onClick={() => window.print()} disabled={!bl}><Printer size={15} />Print / PDF</button>
          <button className="btn" onClick={() => exportAs('xlsx')} disabled={!bl}><FileSpreadsheet size={15} />Excel</button>
          <button className="btn" onClick={() => exportAs('csv')} disabled={!bl}><FileText size={15} />CSV</button>
          <button className="btn" onClick={() => exportAs('html')} disabled={!bl}><Code2 size={15} />Web page</button>
        </span>} />

      <div className="row no-print" style={{ gap: 12, alignItems: 'flex-end', marginBottom: 14 }}>
        <Field label="Company or file">
          <select className="input" value={src?.id} onChange={(e) => pick(e.target.value)}>{real.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </Field>
        <span className="faint" style={{ fontSize: 13 }}>
          Want the detail? <Link to="/statements">Statements</Link> · <Link to="/ratios">Ratios</Link> · <Link to="/red-flags">Red flags</Link>
        </span>
      </div>

      {loadError && <ErrorBox error={loadError} />}
      {(prof.error || rat.error) && <ErrorBox error={(prof.error || rat.error) as string} />}
      {!loadError && !bl && <Skeleton h={260} />}
      {bl && <>
        <Callout tone={bl.rows.some((r) => r.tone === 'neg') ? 'warn' : 'info'}>
          <b>{bl.title}</b><br />{bl.verdict}
          <div className="faint" style={{ fontSize: 12.5, marginTop: 4 }}>{bl.subtitle} Figures come from the file given; check them before relying on them.</div>
        </Callout>
        {!twoYears && <Callout tone="info">Red-flag scores need at least two years of figures; this file has one, so that part is left out.</Callout>}
        {extra && <div className="bl-extras">
          <Card title="In plain words"><ul className="bl-plain">{extra.plain.map((t, i) => <li key={i}>{t}</li>)}</ul></Card>
          <Card title="What to do next"><ol className="bl-plain">{extra.steps.map((t, i) => <li key={i}>{t}</li>)}</ol></Card>
          {extra.charts.length > 0 && <Card title="Trends"><div className="bl-charts" aria-label="Trend charts">
            {extra.charts.map((svg, i) => <div key={i} dangerouslySetInnerHTML={{ __html: svg }} />)}
          </div></Card>}
          {extra.yoyRaw.length > 0 && <Card title="Change from the year before" flush><div className="table-wrap"><table className="table bl-table">
            <thead><tr><th>Item</th><th className="num">Before</th><th className="num">Now</th><th className="num">Change</th></tr></thead>
            <tbody>{extra.yoyRaw.map((y) => (
              <tr key={y.key}><td>{y.label}</td><td className="num">{showValue(y.prior, y.unit)}</td><td className="num">{showValue(y.now, y.unit)}</td>
                <td className={`num ${y.good === null ? '' : y.good ? 'bl-pos' : 'bl-neg'}`}><span aria-hidden="true">{y.arrow}</span> {y.changeText}<span className="sr-only">{y.good === null ? ', no real change' : y.good ? ', better' : ', worse'}</span></td></tr>
            ))}</tbody></table></div></Card>}
          {prof.data && what && (
            <div className="no-print"><Card title="What if?" subtitle="Move sales and costs to see what happens to the latest profit. Costs here mean everything between sales and profit, tax included.">
              <div className="grid cols-2">
                <label className="field"><span className="field-label">Sales change: {salesPct > 0 ? '+' : ''}{salesPct}%</span><input type="range" min={-30} max={30} step={1} value={salesPct} onChange={(e) => setSalesPct(Number(e.target.value))} aria-label="Sales change in percent" /></label>
                <label className="field"><span className="field-label">Costs change: {costPct > 0 ? '+' : ''}{costPct}%</span><input type="range" min={-30} max={30} step={1} value={costPct} onChange={(e) => setCostPct(Number(e.target.value))} aria-label="Costs change in percent" /></label>
              </div>
              <div className="grid cols-3">
                <Kpi label="Sales" value={showValue(what.revenue, 'amount')} />
                <Kpi label="Profit" value={showValue(what.profit, 'amount')} hint={`${what.profitChange >= 0 ? '+' : ''}${showValue(what.profitChange, 'amount')} from now`} />
                <Kpi label="Profit margin" value={showValue(what.margin, '%')} />
              </div>
              <button className="btn sm mt" onClick={() => { setSalesPct(0); setCostPct(0); }}>Reset</button>
            </Card></div>
          )}
        </div>}
        <nav className="bl-jump no-print" aria-label="Sections on this page">
          {sections.map((s, i) => <a key={s} href={`#bl-${i}`}>{s}</a>)}
        </nav>
        {sections.map((s, i) => (
          <div key={s} id={`bl-${i}`} className="bl-section"><Card title={s}>
            <div className="table-wrap">
              <table className="table bl-table">
                <thead><tr><th>Item</th><th className="num">Value</th><th>What it means</th></tr></thead>
                <tbody>
                  {bl.rows.filter((r) => r.section === s).map((r, j) => (
                    <tr key={j} className={r.tone ? `bl-${r.tone}` : undefined}>
                      <td>{r.item}</td><td className="num">{r.value}</td><td>{r.meaning}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card></div>
        ))}
      </>}
    </div>
  );
}
