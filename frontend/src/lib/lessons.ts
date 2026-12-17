/** Short, plain money lessons: myths and facts, scam tips, a 30-day challenge, basics guides, and lessons that use your own figures. General education, not advice. */
import { monthSummary, type Txn } from './ledger';

export const CHECKED = '2026-07';
export const NOT_ADVICE = 'General information, not personal financial, tax or legal advice. Rules and rates change: check official sources for decisions that matter.';

export const MYTHS: { myth: string; fact: string }[] = [
  { myth: 'I only need to save what is left at the end of the month.', fact: 'Little is usually left. Move a fixed amount to savings first, on pay day, and spend the rest.' },
  { myth: 'Paying only the minimum on a credit card is fine.', fact: 'The unpaid balance is charged interest at a high rate, so the debt can grow while you pay. Pay the full bill if you can.' },
  { myth: 'A loan EMI is cheap if the monthly amount is small.', fact: 'Compare the total you will pay back, not the monthly amount. A longer loan lowers the EMI but raises the total interest.' },
  { myth: 'Insurance is an investment.', fact: 'Pure cover (term insurance for life, health insurance) protects against a loss. Mixing cover and investing in one product often gives you less of both.' },
  { myth: 'I will start saving when I earn more.', fact: 'The habit matters more than the amount. A small amount saved every month grows into a habit that survives a raise.' },
  { myth: 'Gold or property can never fall in price.', fact: 'Any asset can fall or be hard to sell when you need it. Keep money you may need soon somewhere safe and easy to reach.' },
  { myth: 'A budget means no fun.', fact: 'A budget is a plan that includes fun money, so you spend on it without guilt.' },
  { myth: 'Checking my spending will make me feel worse.', fact: 'Most people find that knowing the numbers relieves worry. Start with one week of honest logging.' },
];

export const SCAMS: { title: string; tip: string }[] = [
  { title: 'Someone asks for your UPI PIN or OTP', tip: 'You never need a PIN or OTP to receive money. Anyone asking for them is trying to take money from you.' },
  { title: '"Collect request" to receive a refund', tip: 'Approving a collect request sends money out. Receiving money never needs your approval.' },
  { title: 'Fake loan apps', tip: 'Apps that ask for your contacts, photos or an upfront fee before giving a loan, or threaten you, are a trap. Use only lenders registered with the RBI.' },
  { title: 'A call claiming to be your bank', tip: 'Hang up and call the number printed on your card or the bank\'s official site. Banks do not ask for passwords or OTPs.' },
  { title: 'Prizes, lotteries and "too good" returns', tip: 'If you must pay a fee to claim a prize, or returns are promised that are far above normal, it is a scam.' },
  { title: 'Links in messages', tip: 'Do not tap links in unexpected messages to update KYC or avoid a block. Open the app yourself.' },
  { title: 'Screen-sharing apps', tip: 'Never install a screen-sharing app because a caller asks. It lets them see your banking app and OTPs.' },
  { title: 'Pay first, goods later', tip: 'On second-hand sale sites, be careful with buyers who send a QR code for you to scan: scanning pays them.' },
];

export const CHALLENGE: string[] = [
  'Write down everything you spend today.', 'Log yesterday too. Notice anything surprising?', 'List your fixed bills and when each is due.', 'Find one subscription you do not use and cancel or plan to cancel it.',
  'Check your bank or UPI balance and write it down.', 'Set a limit for your biggest spending category.', 'Do a no-spend day (only essentials).', 'Cook or pack one meal instead of buying it.',
  'Write one money goal for this year.', 'Move a small amount to savings right now.', 'Check what you spent on eating out this week.', 'Put one want on a 30-day wishlist instead of buying it.',
  'Look at last month: what was the biggest surprise?', 'Learn one thing: read a lesson on this page.', 'Make a list of who owes you money and who you owe.', 'Send one polite reminder for money owed to you.',
  'Check your insurance: do you know what is covered?', 'Write down your emergency fund target (3 to 6 months of costs).', 'Do another no-spend day.', 'Review your streak and your logging habit.',
  'Compare the price of one regular purchase in two shops.', 'Check your net worth: assets minus debts.', 'List your debts with their interest rates.', 'Choose which debt to pay first and why.',
  'Set up a reminder for a bill you sometimes forget.', 'Back up your data from the My data page.', 'Tell one person you trust about your money goal.', 'Plan next month: income, bills, savings, fun money.',
  'Do a monthly review on the Money habits page.', 'Choose one habit from this month to keep.',
];

export interface Guide { key: string; title: string; points: string[] }
export const GUIDES: Guide[] = [
  { key: 'first-salary', title: 'Your first salary', points: ['Split pay on day one: bills first, then savings, then spending.', 'Build an emergency fund of at least three months of costs before taking risks.', 'Keep your payslip and bank statements: you will need them for tax and loans.', 'Avoid buying on credit just because you now have a salary.', 'Start a small automatic monthly saving, even if it is tiny.'] },
  { key: 'first-job-tax', title: 'Tax in your first job', points: ['Your employer may deduct tax from your salary (TDS) and gives you a form showing it.', 'Check that the tax deducted shows against your PAN on the official portal.', 'Choose between tax regimes carefully each year; the better one depends on your deductions.', 'Keep proof of any deduction you plan to claim.', 'If unsure, ask a qualified professional. Rules change every year.'] },
  { key: 'small-business', title: 'Small business basics', points: ['Keep business money apart from personal money, even if it is only a second account.', 'Write down every sale and every cost the same day.', 'Know your margin on each product before you give a discount.', 'Chase late payments politely and early.', 'Keep a cash cushion for slow months and tax dates.'] },
  { key: 'kids', title: 'Kids and money', points: ['Give a small regular allowance so they practise choosing.', 'Let them save for something they want: waiting is the lesson.', 'Split money into spend, save and share jars.', 'Talk about prices when you shop.', 'Let them make small mistakes while the amounts are small.'] },
  { key: 'retirement', title: 'Retirement basics', points: ['Start early: time matters more than the amount.', 'Estimate yearly spending and multiply to get a rough target, then check it against inflation.', 'Keep some money in safer things as you get closer to retiring.', 'Do not withdraw retirement savings early without a strong reason.', 'Review the plan once a year.'] },
  { key: 'insurance', title: 'Insurance basics', points: ['Health insurance first: one illness can wipe out savings.', 'Term life insurance only if someone depends on your income.', 'Read what is not covered, waiting periods and limits.', 'Tell the insurer the truth on forms; wrong answers can cancel a claim.', 'Keep the policy papers where family can find them.'] },
  { key: 'credit-score', title: 'Credit score basics', points: ['Your credit score reflects how you repay loans and cards.', 'Pay every bill on time: this matters most.', 'Using a small part of your card limit is better than using all of it.', 'Many loan enquiries in a short time can lower the score.', 'You can get your own report from the credit bureaus; Finlight does not look it up.'] },
];

export interface Hit { kind: 'Myth' | 'Scam' | 'Guide'; title: string; text: string }
/** Searches the lessons on this device, so questions can be answered with no internet. */
export function searchHelp(q: string): Hit[] {
  const n = q.trim().toLowerCase();
  if (n.length < 3) return [];
  const words = n.split(/\s+/).filter((w) => w.length > 2);
  const has = (s: string) => words.length > 0 && words.every((w) => s.toLowerCase().includes(w));
  const out: Hit[] = [];
  for (const m of MYTHS) if (has(`${m.myth} ${m.fact}`)) out.push({ kind: 'Myth', title: m.myth, text: m.fact });
  for (const s of SCAMS) if (has(`${s.title} ${s.tip}`)) out.push({ kind: 'Scam', title: s.title, text: s.tip });
  for (const g of GUIDES) if (has(`${g.title} ${g.points.join(' ')}`)) out.push({ kind: 'Guide', title: g.title, text: g.points.find((p) => words.some((w) => p.toLowerCase().includes(w))) ?? g.points[0] });
  return out;
}

export interface Lesson { title: string; text: string; guide?: string }
/** Lessons that use your own month: savings rate, biggest category, eating out, and a missing emergency fund hint. */
export function personalLessons(txns: Txn[], ym: string): Lesson[] {
  const s = monthSummary(txns, ym);
  const out: Lesson[] = [];
  if (s.income > 0) {
    const r = Math.round(s.savingsRatePct);
    if (r < 10) out.push({ title: `You kept ${r}% of your income`, text: 'Many people aim for 20%, but even 10% is a good start. Try moving a fixed amount to savings on pay day, before you spend.', guide: 'first-salary' });
    else if (r < 20) out.push({ title: `You kept ${r}% of your income`, text: 'That is a solid base. If you can, raise it by one percentage point each month.' });
    else out.push({ title: `You kept ${r}% of your income`, text: 'Well done. Make sure the saved money has a job: an emergency fund first, then goals.' });
  }
  const top = s.categories[0];
  if (top && s.spending > 0 && top.pct >= 40) out.push({ title: `${top.name} took ${Math.round(top.pct)}% of your spending`, text: 'When one category is this large, a small saving there makes a bigger difference than cutting many small things.' });
  const eat = s.categories.find((c) => /eat|food|dining|restaurant/i.test(c.name));
  if (eat && s.income > 0 && eat.total / s.income > 0.2) out.push({ title: `${eat.name} was ${Math.round((eat.total / s.income) * 100)}% of your income`, text: 'Eating out and food delivery add up fast. A weekly limit for it is easier to follow than a monthly one.' });
  if (s.count === 0) out.push({ title: 'No entries this month yet', text: 'Lessons that use your own figures appear once you log a few entries.' });
  return out;
}
