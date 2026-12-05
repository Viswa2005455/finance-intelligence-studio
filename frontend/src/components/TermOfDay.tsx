import { BookOpen } from 'lucide-react';
import { Link } from 'react-router-dom';
import { GLOSSARY } from '../lib/glossary';
import { Card } from './ui';

/** The glossary term for today: the same for everyone on a given day, a different one tomorrow. */
export function termForDay(date: Date): [string, string] {
  const terms = Object.keys(GLOSSARY).sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  const t = terms[((day % terms.length) + terms.length) % terms.length];
  return [t, GLOSSARY[t]];
}

export function TermOfDay() {
  const [term, def] = termForDay(new Date());
  return (
    <div className="mt">
      <Card title={<span className="row" style={{ gap: 8 }}><BookOpen size={16} className="pos" />Term of the day: {term}</span>}>
        <p style={{ margin: 0 }}>{def} <Link to="/glossary">See all terms</Link></p>
      </Card>
    </div>
  );
}
