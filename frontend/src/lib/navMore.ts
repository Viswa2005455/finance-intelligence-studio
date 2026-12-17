/** Menu helpers: hide pages, fold groups, related pages, counts on menu items and quick actions for the command palette. */
import { upcoming, type Bill } from './bills';
import { stateOf, type Invoice } from './invoices';

export interface Page { to: string; label: string; group: string }

/** Pages left after hiding some. Overview, All tools and Settings can never be hidden, so nothing is lost for good. */
export const NEVER_HIDE = ['/', '/all', '/settings'];
export function visiblePages<T extends Page>(pages: T[], hidden: string[]): T[] {
  return pages.filter((p) => NEVER_HIDE.includes(p.to) || !hidden.includes(p.to));
}
export function toggle(list: string[], key: string): string[] { return list.includes(key) ? list.filter((k) => k !== key) : [...list, key]; }

/** Groups with their pages, in menu order, for a sitemap. */
export function byGroup<T extends Page>(pages: T[]): { group: string; pages: T[] }[] {
  const out: { group: string; pages: T[] }[] = [];
  for (const p of pages) { const g = out.find((x) => x.group === p.group); if (g) g.pages.push(p); else out.push({ group: p.group, pages: [p] }); }
  return out;
}

/** Pages that go together, shown as a "related pages" box at the end of a page. */
export const RELATED: Record<string, string[]> = {
  '/money-log': ['/budget-vs-actual', '/review', '/monthly-report', '/bills'],
  '/budget-vs-actual': ['/money-log', '/review', '/goals'],
  '/bills': ['/money-log', '/today', '/holdings'],
  '/goals': ['/money-log', '/holdings', '/net-worth'],
  '/invoices': ['/tax-folder', '/business-tools', '/bookkeeping'],
  '/tax-folder': ['/invoices', '/world-tax', '/holdings'],
  '/holdings': ['/net-worth', '/goals', '/borrowing'],
  '/household': ['/money-log', '/shared', '/goals'],
  '/review': ['/money-log', '/monthly-report', '/budget-vs-actual'],
  '/calcs': ['/goals', '/borrowing', '/net-worth'],
  '/life': ['/goals', '/money-log', '/lessons'],
  '/shop': ['/invoices', '/business-tools', '/bookkeeping'],
  '/habits': ['/money-log', '/goals', '/review'],
  '/today': ['/money-log', '/bills', '/review'],
  '/net-worth': ['/holdings', '/goals'],
  '/shared': ['/household', '/money-log'],
};
export function relatedFor<T extends Page>(path: string, pages: T[]): T[] {
  return (RELATED[path] ?? []).map((to) => pages.find((p) => p.to === to)).filter((p): p is T => !!p);
}

/** Small numbers shown next to menu items: bills due within 3 days or late, invoices late. */
export function navCounts(bills: Bill[], invoices: Invoice[], todayISO: string): Record<string, number> {
  const out: Record<string, number> = {};
  const b = upcoming(bills, todayISO, 3).filter((x) => x.status !== 'later').length;
  const i = invoices.filter((x) => stateOf(x, todayISO, 3) === 'overdue').length;
  if (b) out['/bills'] = b;
  if (i) out['/invoices'] = i;
  return out;
}

/** Things to do, not only places to go, for the command palette. */
export const ACTIONS: { label: string; to: string; words: string }[] = [
  { label: 'Add a Money log entry', to: '/money-log?add=1', words: 'add spend expense income entry log quick' },
  { label: 'Add a bill', to: '/bills', words: 'add bill reminder due' },
  { label: 'New invoice', to: '/invoices', words: 'new invoice bill customer' },
  { label: 'New savings goal', to: '/goals', words: 'new goal save' },
  { label: 'See this year in review', to: '/review', words: 'year review wrapped report' },
  { label: 'Download a backup', to: '/device-data', words: 'backup download export data' },
];
export function matchActions(q: string) {
  const n = q.trim().toLowerCase();
  if (n.length < 2) return [];
  return ACTIONS.filter((a) => a.label.toLowerCase().includes(n) || a.words.split(' ').some((w) => w.startsWith(n)));
}
