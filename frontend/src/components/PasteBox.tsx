import { ClipboardPaste } from 'lucide-react';
import { PhotoReader } from './PhotoReader';
import { ocrLinesToRows } from '../lib/ocr';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { detectPaste, type PasteKind } from '../lib/planTools';
import { save } from '../lib/storage';
import { Card } from './ui';

/** Where each kind of pasted data goes: the tool's remembered input and the tab to open. */
const TARGET: Record<Exclude<PasteKind, 'unknown'>, { key: string; tabKey: string; tab: string }> = {
  flows: { key: 'fis.inv.xirr', tabKey: 'fis.inv.tab', tab: 'xirr' },
  ageing: { key: 'fis.calc.ageing', tabKey: 'fis.calc.tab', tab: 'ageing' },
  journal: { key: 'fis.acct.journal', tabKey: 'fis.acct.tab', tab: 'journal' },
  customers: { key: 'fis.calc.conc.text', tabKey: 'fis.calc.tab', tab: 'conc' },
};

/** Paste rows copied from Excel, a bank statement or an email; the right tool opens with them already filled in. */
export function PasteBox() {
  const [text, setText] = useState('');
  const nav = useNavigate();
  const guess = text.trim() ? detectPaste(text) : null;
  const open = () => {
    if (!guess) return;
    if (guess.kind !== 'unknown') {
      const t = TARGET[guess.kind];
      save(t.key, text);
      save(t.tabKey, t.tab);
    }
    nav(guess.to);
  };
  return (
    <Card title={<span className="row" style={{ gap: 8 }}><ClipboardPaste size={16} aria-hidden="true" />Paste anything</span>}
      subtitle="Rows from Excel, a statement or an email, or a photo of one. Dated amounts, invoices by customer, journal lines or sales by customer: the right tool opens with them filled in."
      actions={<PhotoReader onText={(t) => setText(ocrLinesToRows(t) || t)} />}>
      <textarea className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} aria-label="Paste your data here"
        placeholder={'2025-01-05, -5000\n2025-02-05, -5000\n2026-01-05, 64000'} />
      {guess && (
        <div className="row" style={{ gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
          <span className="faint" style={{ fontSize: 13 }}>
            {guess.kind === 'unknown' ? 'Not sure what this is. Upload the file instead and it will be read for you.' : `Looks like data for ${guess.label} (${guess.lines} line${guess.lines === 1 ? '' : 's'}).`}
          </span>
          <button type="button" className="btn primary sm" onClick={open}>{guess.kind === 'unknown' ? 'Go to upload' : `Open ${guess.label}`}</button>
        </div>
      )}
    </Card>
  );
}
