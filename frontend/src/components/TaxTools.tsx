/** Tax calculators and paperwork helpers for the Tax folder. They only use figures typed here; nothing is filed or sent. */
import { csvCell } from '../lib/format';
import { Copy, Download, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { Invoice } from '../lib/invoices';
import { toCsv as invoiceCsv } from '../lib/invoices';
import { toCsv as ledgerCsv, type Txn } from '../lib/ledger';
import { EXPLAINERS, RULES_CHECKED, gain, gstForMonth, holdingTerm, hraExemption, isStale, presumptive, rentReceipts, salarySlip, setAside, taxCalendar, tdsGaps, zip, type Tds } from '../lib/taxMore';
import { usePersisted } from '../lib/usePersisted';
import { Callout, Card, Field, NumberField } from './ui';

const id = () => Math.random().toString(36).slice(2, 10);
type N = number | null;

export function TaxTools({ today, fmt, fyStart, folderCsv, yearLabel }: { today: string; fmt: (n: number) => string; fyStart: number; folderCsv: string; yearLabel: string }) {
  const [txns] = usePersisted<Txn[]>('ledger.txns', []);
  const [invoices] = usePersisted<Invoice[]>('invoices.list', []);
  const [hra, setHra] = usePersisted<{ basic: N; hra: N; rent: N; metro: boolean }>('taxtools.hra', { basic: null, hra: null, rent: null, metro: true });
  const [slip, setSlip] = usePersisted<{ name: string; monthly: number }[]>('taxtools.slip', [{ name: 'Basic', monthly: 0 }, { name: 'HRA', monthly: 0 }, { name: 'Special allowance', monthly: 0 }]);
  const [cg, setCg] = useState({ buy: '', sell: today, kind: 'equity' as 'equity' | 'other', bp: null as N, sp: null as N, units: null as N });
  const [tds, setTds] = usePersisted<Tds[]>('taxtools.tds', []);
  const [nt, setNt] = useState({ payer: '', deducted: null as N, credited: null as N });
  const [pr, setPr] = useState({ kind: 'profession' as 'profession' | 'business', receipts: null as N, cash: null as N });
  const [inputTax, setInputTax] = useState<N>(null);
  const [pct, setPct] = usePersisted<N>('taxtools.setaside', 10);
  const [rent, setRent] = useState({ tenant: '', landlord: '', address: '', rent: null as N, from: `${fyStart}-04`, to: `${fyStart + 1}-03`, pan: '' });
  const [receipts, setReceipts] = useState<string[]>([]);
  const ym = today.slice(0, 7);
  const h = (hra.basic ?? 0) > 0 && hra.hra !== null && hra.rent !== null ? hraExemption(hra.basic!, hra.hra, hra.rent, hra.metro) : null;
  const s = salarySlip(slip);
  const term = cg.buy && cg.sell ? holdingTerm(cg.buy, cg.sell, cg.kind) : null;
  const g = cg.bp !== null && cg.sp !== null && (cg.units ?? 0) > 0 ? gain(cg.bp, cg.sp, cg.units!) : null;
  const gaps = tdsGaps(tds);
  const p = (pr.receipts ?? 0) > 0 ? presumptive(pr.kind, pr.receipts!, pr.cash ?? 0) : null;
  const gst = gstForMonth(invoices, ym, inputTax ?? 0);
  const sa = setAside(txns, ym, pct ?? 0);
  const cal = taxCalendar(fyStart);
  const nextDate = cal.find((c) => c.date >= today);

  const pack = () => {
    const files = [{ name: `tax-folder-${yearLabel}.csv`, text: folderCsv }];
    if (txns.length) files.push({ name: 'money-log.csv', text: ledgerCsv(txns) });
    if (invoices.length) files.push({ name: 'invoices.csv', text: invoiceCsv(invoices, today) });
    if (tds.length) files.push({ name: 'tds.csv', text: ['payer,deducted,credited', ...tds.map((t) => `${csvCell(t.payer)},${t.deducted},${t.credited ?? ''}`)].join('\n') });
    files.push({ name: 'README.txt', text: `Year-end pack made by Finlight on ${today}.\nFigures are as typed by the user. Check them before filing.` });
    const blob = new Blob([zip(files) as BlobPart], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `finlight-year-end-${yearLabel}.zip` });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      {isStale(today) && <Callout tone="warn">The rules behind these calculators were last checked in {RULES_CHECKED}. They may be out of date. Check current rules before relying on them.</Callout>}
      <div className="grid cols-2">
        <Card title="Tax calendar" subtitle={`India, financial year ${fyStart}-${String(fyStart + 1).slice(2)}. Dates can be extended; check official notices.`}>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{cal.map((c) => <li key={c.date} style={{ fontWeight: c === nextDate ? 600 : 400 }}>{c.date}: {c.what}{c === nextDate ? ' (next)' : ''}</li>)}</ul>
        </Card>
        <Card title="Year-end pack" subtitle="One ZIP file with the tax folder, Money log, invoices and TDS list as CSV, for your accountant.">
          <button className="btn primary" onClick={pack}><Download size={14} aria-hidden="true" /> Download year-end pack (.zip)</button>
          <h4 style={{ margin: '14px 0 4px' }}>Set aside for tax</h4>
          <NumberField label="Share of income to set aside, %" value={pct} min={0} onChange={setPct} />
          <p style={{ fontSize: 14, margin: '6px 0 0' }}>Income logged this month: {fmt(sa.income)}. Put aside <strong>{fmt(sa.aside)}</strong>.</p>
        </Card>
      </div>
      <div className="grid cols-2">
        <Card title="HRA exemption (old regime)" subtitle="Yearly figures. Salary here means basic plus dearness allowance.">
          <div className="grid cols-3">
            <NumberField label="Basic + DA a year" value={hra.basic} min={0} onChange={(v) => setHra({ ...hra, basic: v })} />
            <NumberField label="HRA received a year" value={hra.hra} min={0} onChange={(v) => setHra({ ...hra, hra: v })} />
            <NumberField label="Rent paid a year" value={hra.rent} min={0} onChange={(v) => setHra({ ...hra, rent: v })} />
          </div>
          <label className="row mt" style={{ gap: 8, fontSize: 14 }}><input type="checkbox" checked={hra.metro} onChange={(e) => setHra({ ...hra, metro: e.target.checked })} /> I live in Delhi, Mumbai, Kolkata or Chennai</label>
          {h && <p role="status" style={{ fontSize: 14 }}>Tax-free HRA: <strong>{fmt(h.exempt)}</strong> (limited by {h.which}). Taxable HRA: {fmt(h.taxable)}. The three figures were {fmt(h.limits.actual)}, {fmt(h.limits.rentLess10)} and {fmt(h.limits.pctSalary)}.</p>}
        </Card>
        <Card title="Salary slip" subtitle="Type each part of your monthly pay to see the year and the shares.">
          {slip.map((x, k) => (
            <div key={k} className="row" style={{ gap: 6, marginBottom: 6 }}>
              <input className="input" aria-label={`Pay part ${k + 1} name`} value={x.name} onChange={(e) => setSlip(slip.map((y, i) => (i === k ? { ...y, name: e.target.value } : y)))} style={{ flex: 1 }} />
              <NumberField label="" compact ariaLabel={`Pay part ${k + 1} a month`} value={x.monthly || null} min={0} onChange={(v) => setSlip(slip.map((y, i) => (i === k ? { ...y, monthly: v ?? 0 } : y)))} />
              <button className="btn sm ghost" aria-label={`Remove pay part ${k + 1}`} onClick={() => setSlip(slip.filter((_, i) => i !== k))}><Trash2 size={14} aria-hidden="true" /></button>
            </div>))}
          <button className="btn sm" onClick={() => setSlip([...slip, { name: '', monthly: 0 }])}><Plus size={14} aria-hidden="true" /> Add a part</button>
          {s.monthly > 0 && <p style={{ fontSize: 14 }}>{fmt(s.monthly)} a month, <strong>{fmt(s.yearly)} a year</strong>. {s.parts.map((x) => `${x.name} ${x.share}%`).join(', ')}.</p>}
        </Card>
      </div>
      <div className="grid cols-2">
        <Card title="Capital gains notes" subtitle="Short or long term for listed shares and equity funds. Other assets follow other rules.">
          <div className="grid cols-3">
            <Field label="Bought on"><input className="input" type="date" aria-label="Bought on" value={cg.buy} onChange={(e) => setCg({ ...cg, buy: e.target.value })} /></Field>
            <Field label="Sold on"><input className="input" type="date" aria-label="Sold on" value={cg.sell} onChange={(e) => setCg({ ...cg, sell: e.target.value })} /></Field>
            <Field label="What"><select className="input" aria-label="Asset kind" value={cg.kind} onChange={(e) => setCg({ ...cg, kind: e.target.value as 'equity' | 'other' })}><option value="equity">Shares or equity fund</option><option value="other">Something else</option></select></Field>
            <NumberField label="Buy price" value={cg.bp} min={0} onChange={(v) => setCg({ ...cg, bp: v })} />
            <NumberField label="Sell price" value={cg.sp} min={0} onChange={(v) => setCg({ ...cg, sp: v })} />
            <NumberField label="Units" value={cg.units} min={0} onChange={(v) => setCg({ ...cg, units: v })} />
          </div>
          {term && <p style={{ fontSize: 14 }}>Held {term.months} months. {term.note}{g !== null ? ` ${g >= 0 ? 'Gain' : 'Loss'}: ${fmt(Math.abs(g))}.` : ''}</p>}
        </Card>
        <Card title="TDS tracker" subtitle="Tax deducted by each payer against what shows in your Form 26AS or AIS.">
          <div className="grid cols-3">
            <Field label="Payer"><input className="input" aria-label="TDS payer" value={nt.payer} onChange={(e) => setNt({ ...nt, payer: e.target.value })} /></Field>
            <NumberField label="Deducted" value={nt.deducted} min={0} onChange={(v) => setNt({ ...nt, deducted: v })} />
            <NumberField label="Shown in 26AS" value={nt.credited} min={0} onChange={(v) => setNt({ ...nt, credited: v })} />
          </div>
          <button className="btn mt" disabled={!nt.payer.trim() || !((nt.deducted ?? 0) > 0)} onClick={() => { setTds([...tds, { id: id(), payer: nt.payer.trim(), deducted: nt.deducted!, credited: nt.credited }]); setNt({ payer: '', deducted: null, credited: null }); }}><Plus size={14} aria-hidden="true" /> Add TDS</button>
          {tds.length > 0 && <ul style={{ fontSize: 14, margin: '8px 0 0', paddingLeft: 18 }}>{tds.map((t) => <li key={t.id}>{t.payer}: {fmt(t.deducted)} deducted, {t.credited === null ? 'not checked yet' : `${fmt(t.credited)} shown`} <button className="btn sm ghost" aria-label={`Remove TDS ${t.payer}`} onClick={() => setTds(tds.filter((x) => x.id !== t.id))}><Trash2 size={12} aria-hidden="true" /></button></li>)}</ul>}
          {gaps.length > 0 && <p style={{ fontSize: 14, color: 'var(--neg, #b91c1c)' }}>To follow up: {gaps.map((x) => `${x.payer} ${x.gap === null ? '(not checked)' : `${fmt(x.gap)} missing`}`).join(', ')}.</p>}
        </Card>
      </div>
      <div className="grid cols-2">
        <Card title="Freelancer or small business estimate" subtitle="Presumptive income: an estimate only. Limits and conditions apply.">
          <div className="grid cols-3">
            <Field label="Type"><select className="input" aria-label="Presumptive type" value={pr.kind} onChange={(e) => setPr({ ...pr, kind: e.target.value as 'profession' | 'business' })}><option value="profession">Profession (freelance)</option><option value="business">Business</option></select></Field>
            <NumberField label="Receipts in the year" value={pr.receipts} min={0} onChange={(v) => setPr({ ...pr, receipts: v })} />
            {pr.kind === 'business' && <NumberField label="Of which in cash" value={pr.cash} min={0} onChange={(v) => setPr({ ...pr, cash: v })} />}
          </div>
          {p && <p style={{ fontSize: 14 }}>Income counted: <strong>{fmt(p.income)}</strong>. {p.note}</p>}
          <h4 style={{ margin: '14px 0 4px' }}>GST this month</h4>
          <NumberField label="Input tax on your purchases this month" value={inputTax} min={0} onChange={setInputTax} />
          <p style={{ fontSize: 14, margin: '6px 0 0' }}>Tax on invoices with line items: {fmt(gst.output)}. Payable about <strong>{fmt(gst.payable)}</strong>{gst.carry > 0 ? `, ${fmt(gst.carry)} to carry forward` : ''}. An estimate; your return decides.</p>
        </Card>
        <Card title="Rent receipts" subtitle="Monthly receipts from your own details, to print and get signed.">
          <div className="grid cols-2">
            <Field label="Tenant name"><input className="input" aria-label="Tenant name" value={rent.tenant} onChange={(e) => setRent({ ...rent, tenant: e.target.value })} /></Field>
            <Field label="Landlord name"><input className="input" aria-label="Landlord name" value={rent.landlord} onChange={(e) => setRent({ ...rent, landlord: e.target.value })} /></Field>
            <Field label="Address rented"><input className="input" aria-label="Address rented" value={rent.address} onChange={(e) => setRent({ ...rent, address: e.target.value })} /></Field>
            <NumberField label="Rent a month" value={rent.rent} min={0} onChange={(v) => setRent({ ...rent, rent: v })} />
            <Field label="From month"><input className="input" type="month" aria-label="Receipts from month" value={rent.from} onChange={(e) => setRent({ ...rent, from: e.target.value })} /></Field>
            <Field label="To month"><input className="input" type="month" aria-label="Receipts to month" value={rent.to} onChange={(e) => setRent({ ...rent, to: e.target.value })} /></Field>
            <Field label="Landlord PAN (needed above a yearly rent limit)"><input className="input" aria-label="Landlord PAN" value={rent.pan} onChange={(e) => setRent({ ...rent, pan: e.target.value.toUpperCase() })} /></Field>
          </div>
          <button className="btn mt" disabled={!rent.tenant.trim() || !rent.landlord.trim() || !((rent.rent ?? 0) > 0) || !/^\d{4}-\d{2}$/.test(rent.from) || !/^\d{4}-\d{2}$/.test(rent.to)} onClick={() => setReceipts(rentReceipts({ tenant: rent.tenant, landlord: rent.landlord, address: rent.address, rent: rent.rent!, fromYm: rent.from, toYm: rent.to, landlordPan: rent.pan }, fmt))}>Make receipts</button>
          {receipts.length > 0 && <>
            <p style={{ fontSize: 14 }}>{receipts.length} receipt{receipts.length === 1 ? '' : 's'} ready.</p>
            <div className="row" style={{ gap: 6 }}>
              <button className="btn sm" onClick={() => void navigator.clipboard?.writeText(receipts.join('\n\n---\n\n'))}><Copy size={14} aria-hidden="true" /> Copy all</button>
              <button className="btn sm" onClick={() => { const w = window.open('', '_blank'); if (!w) return; w.document.title = 'Rent receipts'; const pre = w.document.createElement('div'); receipts.forEach((r) => { const el = w.document.createElement('pre'); el.textContent = r; el.style.cssText = 'font:14px/1.5 sans-serif;white-space:pre-wrap;page-break-after:always;padding:24px'; pre.appendChild(el); }); w.document.body.appendChild(pre); w.print(); }}>Print</button>
            </div></>}
        </Card>
      </div>
      <Card title="What each deduction means" subtitle="Plain-language notes. Limits change; check current rules.">
        <dl style={{ margin: 0, fontSize: 14 }}>{EXPLAINERS.map((e) => <div key={e.name} style={{ marginBottom: 6 }}><dt style={{ fontWeight: 600, display: 'inline' }}>{e.name}: </dt><dd style={{ display: 'inline', margin: 0 }}>{e.text}</dd></div>)}</dl>
      </Card>
    </>
  );
}
