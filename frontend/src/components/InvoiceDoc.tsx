import { useState } from 'react';
import { Card, Field, NumberField } from './ui';
import { downloadFile, fmtMoney } from '../lib/format';
import type { Invoice } from '../lib/invoices';
import { docHtml, yearEndCsv, type DocKind } from '../lib/invoicePlus';
import { useSettings } from '../lib/settings';
import { usePersisted } from '../lib/usePersisted';

const KINDS: DocKind[] = ['Invoice', 'Proforma invoice', 'Quotation', 'Credit note'];

/** A print-ready page with your logo, bank details, terms, round-off, advance and the amount in words. Plus a year-end list for the accountant. */
export function InvoiceDoc() {
  const cur = useSettings().settings.currency;
  const fmt = (v: number) => fmtMoney(v, cur, 2);
  const [list] = usePersisted<Invoice[]>('invoices.list', []);
  const [from] = usePersisted<string>('invoices.from', '');
  const [bank, setBank] = usePersisted<string>('invoices.bank', '');
  const [terms, setTerms] = usePersisted<string>('invoices.terms', '');
  const [logo, setLogo] = usePersisted<string>('invoices.logo', '');
  const [upi, setUpi] = usePersisted<string>('invoices.upi', '');
  const [kind, setKind] = useState<DocKind>('Invoice');
  const [pick, setPick] = useState('');
  const [round, setRound] = useState(true); const [words, setWords] = useState(true);
  const [advance, setAdvance] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const inv = list.find((i) => i.id === pick) ?? list[0];
  const fy = (() => { const y = new Date().getFullYear(); return new Date().getMonth() >= 3 ? y : y - 1; })();
  const loadLogo = (f?: File) => { if (!f) return; if (f.size > 300_000) { setMsg('That logo is large. Use one under 300 KB.'); return; } const r = new FileReader(); r.onload = () => { setLogo(String(r.result)); setMsg('Logo saved on this device.'); }; r.readAsDataURL(f); };
  const print = () => { if (!inv) return; const w = window.open('', '_blank'); if (w) { w.document.write(docHtml(inv, { kind, from, bank, terms, upi, logo, roundOffOn: round, wordsOn: words, advance: advance ?? 0 }, fmt)); w.document.close(); w.focus(); w.print(); } };

  return (
    <Card title="Print-ready invoice" subtitle="Pick a document type and what to include. Your logo, bank details and terms are saved once on this device.">
      {list.length === 0 ? <p className="faint">Add an invoice above first.</p> : (
        <>
          <div className="grid cols-2">
            <Field label="Invoice"><select className="input" aria-label="Invoice to print" value={inv?.id} onChange={(e) => setPick(e.target.value)}>{list.map((i) => <option key={i.id} value={i.id}>{i.ref || 'No number'} · {i.customer}</option>)}</select></Field>
            <Field label="Document type"><select className="input" aria-label="Document type" value={kind} onChange={(e) => setKind(e.target.value as DocKind)}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
            <NumberField label="Advance already received" value={advance} min={0} onChange={setAdvance} />
            <Field label="UPI ID shown on the page"><input className="input" aria-label="UPI ID on document" value={upi} onChange={(e) => setUpi(e.target.value)} /></Field>
          </div>
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={round} onChange={(e) => setRound(e.target.checked)} /> Round off to the nearest rupee</label>
          <label className="row" style={{ gap: 6 }}><input type="checkbox" checked={words} onChange={(e) => setWords(e.target.checked)} /> Show the amount in words</label>
          <Field label="Bank details (saved once)"><textarea className="input" rows={3} aria-label="Bank details" value={bank} onChange={(e) => setBank(e.target.value)} placeholder="Account name, bank, IFSC. Never put a password or PIN here." /></Field>
          <Field label="Terms and notes (saved once)"><textarea className="input" rows={3} aria-label="Terms and notes" value={terms} onChange={(e) => setTerms(e.target.value)} /></Field>
          <Field label="Your logo (optional)"><input type="file" accept="image/*" aria-label="Logo file" onChange={(e) => loadLogo(e.target.files?.[0])} /></Field>
          {logo && <button className="btn sm ghost" onClick={() => setLogo('')}>Remove logo</button>}
          <div className="row" style={{ gap: 8 }}>
            <button className="btn" onClick={print}>Print or save as PDF</button>
            <button className="btn" onClick={() => downloadFile(`invoices-${fy}-${fy + 1}.csv`, yearEndCsv(list, fy), 'text/csv')}>Year-end list for the accountant</button>
          </div>
        </>)}
      {msg && <p role="status">{msg}</p>}
      <p className="faint">Proforma and quotation pages say so on them. Only a registered business can issue a GST tax invoice; check the rules for your case.</p>
    </Card>
  );
}
