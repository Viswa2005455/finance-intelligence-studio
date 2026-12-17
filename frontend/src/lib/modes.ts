/** "Who are you?" presets that hide pages most people in that situation never use. Hidden pages stay in All pages and search. */
export interface Mode { key: string; title: string; about: string; show: string[] }
export const CORE = ['/', '/all', '/settings', '/sitemap', '/today', '/money-log', '/about', '/lessons', '/calcs', '/life', '/device-data'];
export const MODES: Mode[] = [
  { key: 'everyone', title: 'Everything', about: 'Show every page.', show: [] },
  { key: 'person', title: 'Just me and my money', about: 'Money log, budgets, bills, goals, reports and basics.', show: ['/budget-vs-actual', '/bills', '/goals', '/review', '/monthly-report', '/net-worth', '/holdings', '/habits', '/borrowing', '/tax-folder'] },
  { key: 'family', title: 'Family', about: 'Everything personal plus household and shared costs.', show: ['/budget-vs-actual', '/bills', '/goals', '/review', '/household', '/shared', '/net-worth', '/holdings', '/habits', '/tax-folder'] },
  { key: 'shop', title: 'Shop owner', about: 'Shop book, invoices, GST and bookkeeping.', show: ['/shop', '/invoices', '/gst', '/bookkeeping', '/business-tools', '/bills', '/review', '/tax-folder'] },
  { key: 'freelancer', title: 'Freelancer', about: 'Invoices, tax folder and income tax, with goals and habits.', show: ['/invoices', '/tax-folder', '/income-tax', '/gst', '/goals', '/habits', '/review', '/business-tools'] },
  { key: 'student', title: 'Student or first job', about: 'Money log, goals, habits and lessons.', show: ['/goals', '/habits', '/budget-vs-actual', '/bills', '/practice', '/glossary'] },
  { key: 'senior', title: 'Senior', about: 'A short menu: money log, bills, household and help.', show: ['/bills', '/household', '/net-worth', '/review'] },
];
/** The pages to hide for a mode: every page not in CORE or the mode's own list. Returns [] for the "Everything" mode. */
export function hiddenFor(modeKey: string, allPaths: string[]): string[] {
  const m = MODES.find((x) => x.key === modeKey);
  if (!m || m.key === 'everyone') return [];
  const keep = new Set([...CORE, ...m.show]);
  return allPaths.filter((p) => !keep.has(p));
}
