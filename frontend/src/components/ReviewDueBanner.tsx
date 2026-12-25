import { NotebookPen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { loadRaw, save } from '../lib/storage';
import { Callout } from './ui';
import { localToday } from '../lib/localDate';

interface Entry { id: string; title: string; reviewOn: string; reviewedOn?: string }

/** On the Overview: money decisions from the journal in My Money whose review date has come. Silent when none are due. */
export function ReviewDueBanner() {
  const today = localToday();
  const due = loadRaw<Entry[]>('fis.journal', []).filter((d) => !d.reviewedOn && d.reviewOn <= today);
  if (!due.length) return null;
  return (
    <div className="mt" data-testid="review-due">
      <Callout tone="info" title={<><NotebookPen size={15} style={{ verticalAlign: -2 }} /> {due.length} money {due.length === 1 ? 'decision is' : 'decisions are'} due for a look back</>}>
        Compare what you expected with what happened: {due.slice(0, 3).map((d) => d.title).join(', ')}{due.length > 3 ? '…' : '.'}{' '}
        <Link to="/my-money" onClick={() => save('fis.mm.tab', 'journal')}>Open the decision journal</Link>
      </Callout>
    </div>
  );
}
