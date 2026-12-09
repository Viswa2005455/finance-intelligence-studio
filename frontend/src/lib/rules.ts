/** Every rule of thumb and threshold the app judges you by, in one list with where it comes from and when it was last
 * reviewed. A rule shown without a date cannot be trusted to be current, so each one carries its own. */
export type RuleKind = 'rule of thumb' | 'lending practice' | 'maths';
export interface Rule { id: string; name: string; kind: RuleKind; rule: string; source: string; reviewed: string; usedIn: string }

export const RULES: Rule[] = [
  { id: 'emergency', name: 'Emergency fund', kind: 'rule of thumb', rule: 'Keep 6 months of living costs and loan instalments in cash or a liquid fund.',
    source: 'Common financial-planning guidance; 3 months for very secure jobs, 12 for the self-employed.', reviewed: '2026-12', usedIn: 'My Money: health score and runway' },
  { id: 'emi-share', name: 'Loan burden', kind: 'lending practice', rule: 'Loan instalments at 30% of income or less are comfortable; above 50% is a strain.',
    source: 'Lenders’ fixed-obligation-to-income limits, usually 40 to 55% of take-home pay.', reviewed: '2026-12', usedIn: 'My Money: health score' },
  { id: 'saving-rate', name: 'Saving rate', kind: 'rule of thumb', rule: 'Investing 20% of income each month earns full marks.',
    source: 'The “50/30/20” budgeting rule.', reviewed: '2026-12', usedIn: 'My Money: health score' },
  { id: 'life-cover', name: 'Life cover', kind: 'rule of thumb', rule: 'Term cover of about 10 times yearly income when others depend on you.',
    source: 'Common insurance guidance; the needs-based calculation in Investing Tools is more exact.', reviewed: '2026-12', usedIn: 'My Money: health score' },
  { id: 'health-cover', name: 'Health cover', kind: 'rule of thumb', rule: 'Health cover worth at least 6 months of living costs.',
    source: 'A simple floor so one hospital stay does not empty savings; city hospital costs may need more.', reviewed: '2026-12', usedIn: 'My Money: health score' },
  { id: 'lender', name: 'How a lender sees you', kind: 'lending practice', rule: 'Green when DSCR ≥ 1.5, current ratio ≥ 1.33, debt to equity ≤ 2, interest cover ≥ 3, collection ≤ 60 days and net margin ≥ 5%.',
    source: 'Typical bank credit-appraisal norms; each lender sets its own limits.', reviewed: '2026-12', usedIn: 'Calculators: How a lender sees you' },
  { id: 'lender-person', name: 'How a lender sees a person', kind: 'lending practice', rule: 'Green when instalments are 40% of take-home pay or less, cash covers 6 months and loans owed are at most 3 times yearly income; new borrowing sized so instalments stay at half of pay.',
    source: 'Typical bank and housing-finance limits on fixed obligations to income (FOIR), usually 40 to 55%.', reviewed: '2026-12', usedIn: 'Calculators: How a lender sees you' },
  { id: 'concentration', name: 'Customer concentration', kind: 'rule of thumb', rule: 'High when the largest customer is over 30% of sales or the top three over 60%; worth watching above 15% and 40%.',
    source: 'Common due-diligence and lending practice.', reviewed: '2026-12', usedIn: 'Calculators: Customer concentration' },
  { id: 'returns', name: 'Expected returns', kind: 'rule of thumb', rule: 'Long-run returns above about 12% a year (9% outside India) are flagged as hopeful; above 15% as very high.',
    source: 'Long-run results of broad share indices, before fees and tax.', reviewed: '2026-12', usedIn: 'Assumption checks under rate inputs' },
  { id: 'inflation', name: 'Inflation', kind: 'rule of thumb', rule: 'Below 4% (2% outside India) is flagged as hopeful for long plans; above 10% (7%) as a stress test.',
    source: 'Long-run consumer price inflation.', reviewed: '2026-12', usedIn: 'Assumption checks under rate inputs' },
  { id: 'scam', name: 'Too good to be true', kind: 'rule of thumb', rule: 'A promised return over 3 times a safe rate, or any of the listed warning signs, is a danger sign.',
    source: 'Regulators’ investor warnings about Ponzi and pyramid schemes.', reviewed: '2026-12', usedIn: 'Protect My Money' },
  { id: 'true-rate', name: 'True loan rate', kind: 'maths', rule: 'The monthly rate that makes the money received equal to the instalments, times 12 (Excel’s RATE).',
    source: 'Standard internal-rate-of-return maths; APR rules differ slightly by country.', reviewed: '2026-12', usedIn: 'Protect My Money: Loan offer decoder' },
];

export const ruleById = (id: string) => RULES.find((r) => r.id === id);

/** "Dec 2026" from "2026-12". */
export function reviewedLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, 1)).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}
