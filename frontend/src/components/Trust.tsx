import { FileSpreadsheet, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { checkAssumption, type AssumptionKind, type MoneyProfile } from '../lib/money';
import { hasOwnProfile, loadProfile } from '../lib/profile';
import { reviewedLabel, ruleById } from '../lib/rules';
import { useSettings } from '../lib/settings';
import { useToast } from '../lib/toast';

/** A short note under a rate the user typed when it looks hopeful or gloomy against long-run ranges. */
export function AssumptionNote({ kind, value }: { kind: AssumptionKind; value: number | null }) {
  const cur = useSettings().settings.currency;
  const n = checkAssumption(kind, value, cur);
  if (!n || n.level === 'ok') return null;
  return <div className={`assume-note ${n.level}`} role="note"><b>{n.level === 'optimistic' ? 'Looks hopeful:' : 'Looks cautious:'}</b> {n.text}</div>;
}

/** Several assumption notes at once, shown under a group of inputs. */
export function AssumptionNotes({ items }: { items: [AssumptionKind, number | null][] }) {
  return <>{items.map(([k, v], i) => <AssumptionNote key={`${k}-${i}`} kind={k} value={v} />)}</>;
}

/** The public calculators page (and its embedded copies) has no profile and no app pages to link to. */
const onPublicPage = () => typeof window !== 'undefined' && window.location.pathname === '/free';

/** Fills a tool's inputs from the money profile in My Money, so nothing is typed twice. */
export function UseProfileButton({ onUse }: { onUse: (p: MoneyProfile) => void }) {
  const toast = useToast();
  if (onPublicPage()) return null;
  return (
    <button type="button" className="btn sm" onClick={() => {
      onUse(loadProfile());
      toast(hasOwnProfile() ? 'Filled in from your profile' : 'Filled in from the example profile; enter your own in My Money');
    }}><UserRound size={14} />Use my profile</button>
  );
}

export function ExcelButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="btn sm" onClick={onClick}><FileSpreadsheet size={14} />Excel with formulas</button>;
}

/** "Rule of thumb · reviewed Dec 2026", with the rule and its source on hover and for screen readers. */
export function RuleNote({ id }: { id: string }) {
  const r = ruleById(id);
  if (!r) return null;
  return (
    <p className="rule-note faint" title={`${r.rule} Source: ${r.source}`}>
      <span className="cap">{r.kind}</span> · {r.rule} <span className="sr-only">Source: {r.source}.</span> Reviewed {reviewedLabel(r.reviewed)}.{!onPublicPage() && <> <Link to="/self-check#rules">All rules</Link></>}
    </p>
  );
}
