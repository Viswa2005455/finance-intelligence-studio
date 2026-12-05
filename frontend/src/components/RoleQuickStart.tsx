import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePersisted } from '../lib/usePersisted';
import { Card } from './ui';

type Role = 'student' | 'accountant' | 'finance' | 'founder';
const ROLES: { value: Role; label: string }[] = [
  { value: 'student', label: 'Student' }, { value: 'accountant', label: 'Accountant or CA' }, { value: 'finance', label: 'Finance team or CFO' }, { value: 'founder', label: 'Founder or business owner' },
];
const LINKS: Record<Role, [string, string, string][]> = {
  student: [['/self-check', 'Self-check', 'See the engine agree with textbook answers'], ['/glossary', 'Glossary', 'Every term in plain English'], ['/dcf', 'DCF valuation', 'Value a company step by step'], ['/ratios', 'Ratio analysis', 'Readings that explain each ratio']],
  accountant: [['/advisory', 'Project report & DSCR', 'Term-loan projections for a client'], ['/calendar', 'Compliance calendar', 'Income-tax and GST dates'], ['/advisory', 'Bank reconciliation', 'Match bank against books'], ['/upload', 'Upload a client file', 'Messy files are fine']],
  finance: [['/budgeting', 'Budgeting', 'Plan the year'], ['/variance', 'Variance analysis', 'Explain budget against actual'], ['/cash-flow', 'Cash budget', 'Will cash run short?'], ['/close', 'Month-end close', 'Tick off the close']],
  founder: [['/advisory', 'Startup valuation', 'VC, scorecard and Berkus methods'], ['/advisory', 'Cap table', 'See dilution round by round'], ['/advisory', 'Unit economics', 'Is each customer worth it?'], ['/calculators', 'Calculators', 'Pricing, hiring, break-even']],
};

/** Asks once what kind of user this is, then puts the four most useful starting points first. */
export function RoleQuickStart() {
  const [role, setRole] = usePersisted<Role | ''>('role', '');
  if (!role) {
    return (
      <div className="mt">
        <Card title="What best describes you?" subtitle="We'll put the tools you need most at the top. You can change this any time.">
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {ROLES.map((r) => <button key={r.value} className="btn" onClick={() => setRole(r.value)}>{r.label}</button>)}
          </div>
        </Card>
      </div>
    );
  }
  return (
    <div className="mt">
      <Card title={<span className="row" style={{ gap: 8 }}><Sparkles size={16} className="pos" />Start here</span>} subtitle={`Picked for you: ${ROLES.find((r) => r.value === role)?.label}`}
        actions={<button className="btn sm ghost" onClick={() => setRole('')}>Change</button>}>
        <div className="grid cols-4">
          {LINKS[role].map(([to, title, hint]) => (
            <Link key={title} to={to} className="card" style={{ textDecoration: 'none', padding: 14 }} aria-label={`${title}: ${hint}`}>
              <b style={{ color: 'var(--heading)' }}>{title} <ArrowRight size={14} style={{ verticalAlign: -2 }} /></b>
              <div className="faint" style={{ fontSize: 12.5, marginTop: 4 }}>{hint}</div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
