/** Facts the About page shows: version, what changed, what the app does not do, and known issues. Kept in one place so they are easy to keep honest. */
export const VERSION = '0.14.0';
export const RULES_CHECKED = '2026-07';

export interface Change { when: string; items: string[] }
export const CHANGELOG: Change[] = [
  { when: 'December 2026', items: [
    'Reports from your Money log: year in review, 12-month trends, comparisons, any dates and a 60-day cash forecast.',
    'Household page, Holdings and debts, Shop book, and more alerts on the Today page.',
    'Safer data: weekly backup reminder, health check, restore or clear one tool, hide amounts.',
    'All pages list with hide-from-menu, related pages and back-to-top.',
  ] },
  { when: 'Earlier in 2026', items: [
    'Money log, Budget vs actual, Bills, Savings goals, Invoices, Tax folder and Today page.',
    'Eleven languages for menus and headings, text size and contrast settings.',
  ] },
];

export const NOT_DOING = [
  'It does not connect to your bank or ask for bank passwords, card numbers or one-time codes.',
  'It does not trade, invest, or move money for you.',
  'It does not file tax or GST returns. It prepares figures you can take to a professional or the official portal.',
  'It does not give personal investment, tax or legal advice.',
  'It does not sync between devices yet, and does not work offline yet.',
];

export const KNOWN_ISSUES = [
  'Long explanations are in English only; menus and headings are translated into eleven other languages.',
  'Categories in the Money log are guessed from words in the note and can be wrong. Correct one and add a rule so it is remembered.',
  'Pictures kept on the device (goal photos, logos) are limited to a few hundred KB each to protect browser storage.',
  'Clearing your browser\u2019s site data deletes your figures. Make a backup from My data now and then.',
  'Phone use over your home Wi-Fi without HTTPS cannot be installed as an app.',
];

export const SOURCES: { name: string; url: string; for: string }[] = [
  { name: 'Income Tax Department (India)', url: 'https://www.incometax.gov.in', for: 'Income-tax rules, forms and due dates' },
  { name: 'GST portal (India)', url: 'https://www.gst.gov.in', for: 'GST returns and notifications' },
  { name: 'IRS (USA)', url: 'https://www.irs.gov', for: 'US tax rules' },
];

/** The year a rule set was last checked against official sources. */
export const rulesNote = `Tax rules in this app were last checked against official sources in ${RULES_CHECKED.replace('-', '/')}. Rates and dates can change by notification: confirm important ones on the official site.`;
