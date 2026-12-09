import { ExternalLink, Globe } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Badge, Callout, Card, Field, Kpi, NumberField, PageHeader } from '../components/ui';
import { usePersisted } from '../lib/usePersisted';
import { COUNTRIES, countryByCode, money, worldTax } from '../lib/worldTax';

const pctText = (v: number) => `${(v * 100).toFixed(1).replace(/\.0$/, '')}%`;

/** Tax around the world: estimate income tax on a salary in 20 large countries, and see how and when to file. */
export function WorldTax() {
  const [code, setCode] = usePersisted('worldtax.country', 'US');
  const [incomes, setIncomes] = usePersisted<Record<string, number | null>>('worldtax.income', {});
  const [others, setOthers] = usePersisted<Record<string, number | null>>('worldtax.other', {});
  const c = countryByCode(code) ?? COUNTRIES[0];
  const income = incomes[c.code] ?? null;
  const other = others[c.code] ?? null;
  const r = useMemo(() => (income === null ? null : worldTax(c, income, other ?? 0)), [c, income, other]);
  const m = (v: number) => money(v, c.currency, c.code);

  return (
    <div className="page">
      <PageHeader title="Tax around the world" badge={<Badge tone="accent">20 countries</Badge>}
        subtitle="Estimate income tax on a salary in the world’s most populous countries and largest economies, and see when and where to file. For India in full detail, use the Income Tax page." />

      <div className="grid cols-3">
        <Card title="Your income">
          <div className="stack" style={{ gap: 10 }}>
            <Field label="Country" htmlFor="wt-country">
              <select id="wt-country" className="input" value={c.code} onChange={(e) => setCode(e.target.value)}>
                {COUNTRIES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
              </select>
            </Field>
            <NumberField label={`Yearly salary before tax (${c.currency})`} value={income} min={0}
              onChange={(v) => setIncomes({ ...incomes, [c.code]: v })} />
            {c.bands && <NumberField label={`Other deductions you can claim (${c.currency} a year)`} value={other} min={0}
              hint="For example social insurance, pension or allowed reliefs. Leave empty if unsure."
              onChange={(v) => setOthers({ ...others, [c.code]: v })} />}
            <p className="faint" style={{ fontSize: 12.5, margin: 0 }}>
              {c.year}. About {c.people} people. Last reviewed {c.reviewed}.{' '}
              {c.checked ? 'Rates checked against the source below.' : 'Some figures are from the law as we know it: check them on the official site.'}
            </p>
            {c.code === 'IN' && <Link className="btn sm" to="/income-tax">Full Indian tax computation</Link>}
          </div>
        </Card>

        <div className="span-2 wt-main">
          {!c.bands && (
            <Callout tone="info" title={`${c.name}: filing guide only`}>
              The tax in {c.name} depends on personal facts (household, region, yearly limits) too much to estimate fairly here. The guide below
              says how the tax works and where to calculate and file it officially.
            </Callout>
          )}
          {c.bands && income === null && <Callout tone="info">Enter a yearly salary to see the tax, the take-home pay and each band.</Callout>}
          {r && <>
            <div className="grid cols-4">
              <Kpi label="Estimated income tax" value={m(r.total)} />
              <Kpi label="Take-home a year" value={m(r.takeHome)} hint={`${m(r.takeHome / 12)} a month`} />
              <Kpi label="Average rate" value={pctText(r.effective)} hint="Tax as a share of salary" />
              <Kpi label="Top band reached" value={pctText(r.marginal)} hint="Rate on the next unit earned" />
            </div>
            <Card title="How the tax is worked out">
              <div className="table-wrap">
                <table className="table">
                  <tbody>
                    <tr><td>Salary</td><td className="num">{m(r.gross)}</td></tr>
                    {r.allowance > 0 && <tr><td>Less: {c.allowance?.label}</td><td className="num">−{m(r.allowance)}</td></tr>}
                    {r.other > 0 && <tr><td>Less: other deductions you entered</td><td className="num">−{m(r.other)}</td></tr>}
                    <tr><td><b>Taxable income</b></td><td className="num"><b>{m(r.taxable)}</b></td></tr>
                  </tbody>
                </table>
              </div>
              <div className="table-wrap" style={{ marginTop: 10 }}>
                <table className="table">
                  <thead><tr><th>Band{c.period === 'month' ? ' (yearly equivalent)' : ''}</th><th className="num">Rate</th><th className="num">Income in band</th><th className="num">Tax</th></tr></thead>
                  <tbody>
                    {r.rows.map((b, i) => (
                      <tr key={i} className={b.amount > 0 ? undefined : 'faint'}>
                        <td>{b.to === null ? `Above ${m(b.from)}` : `${m(b.from)} to ${m(b.to)}`}</td>
                        <td className="num">{pctText(b.rate)}</td><td className="num">{m(b.amount)}</td><td className="num">{m(b.tax)}</td>
                      </tr>
                    ))}
                    {r.adjustments.map((a) => <tr key={a.label}><td colSpan={3}>{a.label}</td><td className="num">{a.amount < 0 ? `−${m(-a.amount)}` : m(a.amount)}</td></tr>)}
                    <tr><td colSpan={3}><b>Estimated income tax</b></td><td className="num"><b>{m(r.total)}</b></td></tr>
                  </tbody>
                </table>
              </div>
            </Card>
          </>}
          <Card title={`How to file in ${c.name}`}>
            <dl className="wt-guide">
              <div><dt>Deadline</dt><dd>{c.filing.deadline}</dd></div>
              <div><dt>Who must file</dt><dd>{c.filing.who}</dd></div>
              <div><dt>How</dt><dd>{c.filing.how}</dd></div>
              <div><dt>Where</dt><dd><a href={c.filing.url} target="_blank" rel="noopener noreferrer">{c.filing.portal} <ExternalLink size={12} aria-hidden="true" /></a></dd></div>
            </dl>
            <ul className="faint" style={{ fontSize: 13, margin: '10px 0 0', paddingLeft: 18 }}>
              {c.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
            <p className="faint" style={{ fontSize: 12.5, marginTop: 8 }}>
              Source: <a href={c.source.url} target="_blank" rel="noopener noreferrer">{c.source.name}</a>. This is an estimate for one employed person with no other income, not tax advice; always confirm on the official site before filing.
            </p>
          </Card>
        </div>
      </div>

      <Card title="Filing deadlines and official websites" subtitle="Every country in this page, largest population first.">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Country</th><th>Deadline</th><th>File at</th><th>Estimate here</th></tr></thead>
            <tbody>
              {COUNTRIES.map((x) => (
                <tr key={x.code}>
                  <td><button type="button" className="linklike" onClick={() => setCode(x.code)}>{x.name}</button></td>
                  <td>{x.filing.deadline}</td>
                  <td><a href={x.filing.url} target="_blank" rel="noopener noreferrer">{x.filing.portal}</a></td>
                  <td>{x.bands ? 'Yes' : <span className="faint"><Globe size={12} aria-hidden="true" /> Guide only</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
