/** A small money quiz. Answers include a short reason so a wrong pick still teaches something. */
export type Topic = 'Basics' | 'Borrowing' | 'Investing' | 'Business';
export const TOPICS: Topic[] = ['Basics', 'Borrowing', 'Investing', 'Business'];
export interface Question { id: string; topic: Topic; q: string; options: string[]; answer: number; why: string }

export const QUESTIONS: Question[] = [
  { id: 'b1', topic: 'Basics', q: 'Using the rule of 72, about how long does money take to double at 8% a year?', options: ['6 years', '9 years', '12 years', '16 years'], answer: 1, why: '72 ÷ 8 = 9 years. It is a quick estimate, not an exact figure.' },
  { id: 'b2', topic: 'Basics', q: '1,000 grows at 10% a year with interest added each year. What is it after 2 years?', options: ['1,200', '1,100', '1,210', '1,220'], answer: 2, why: 'Year 1 gives 1,100. Year 2 earns 10% on 1,100, which is 110, so 1,210. Interest on interest is compounding.' },
  { id: 'b3', topic: 'Basics', q: 'A common guide for an emergency fund is…', options: ['One week of expenses', '3 to 6 months of expenses', 'One year of salary', 'Whatever is left over'], answer: 1, why: '3 to 6 months of essential expenses covers most job gaps or medical surprises. Freelancers often keep more.' },
  { id: 'b4', topic: 'Basics', q: 'Prices rise 6% a year and your savings earn 4%. Over time your money…', options: ['Buys more', 'Buys the same', 'Buys less', 'Cannot be compared'], answer: 2, why: 'The real return is about −2% a year, so each rupee or dollar buys a little less every year.' },
  { id: 'b5', topic: 'Basics', q: 'In the 50/30/20 guide, the 50 is for…', options: ['Needs such as rent and food', 'Wants such as dining out', 'Savings', 'Debt only'], answer: 0, why: '50% needs, 30% wants, 20% savings and extra debt repayment. It is a starting point, not a rule.' },
  { id: 'l1', topic: 'Borrowing', q: 'You borrow 100,000 at 12% simple interest for 2 years. How much interest do you pay?', options: ['12,000', '24,000', '25,440', '120,000'], answer: 1, why: 'Simple interest = 100,000 × 12% × 2 = 24,000.' },
  { id: 'l2', topic: 'Borrowing', q: 'Same rate and amount. Which usually costs the least in total interest?', options: ['A longer loan', 'A shorter loan', 'They cost the same', 'Depends on the bank name'], answer: 1, why: 'A shorter loan has bigger payments but you owe the money for less time, so total interest is lower.' },
  { id: 'l3', topic: 'Borrowing', q: 'If you pay only the minimum on a credit card, then…', options: ['The debt clears quickly', 'Most of the payment can go to interest', 'Interest stops', 'The limit rises for free'], answer: 1, why: 'Minimums are set low. Early on, much of each payment is interest, so the balance falls slowly.' },
  { id: 'l4', topic: 'Borrowing', q: 'A loan advertised at a 10% "flat" rate has a true yearly rate that is…', options: ['Lower than 10%', 'Exactly 10%', 'Higher than 10%', 'Zero'], answer: 2, why: 'Flat interest is charged on the full amount even as you repay it, so the effective rate on the shrinking balance is higher.' },
  { id: 'i1', topic: 'Investing', q: 'Spreading money across many investments mainly reduces…', options: ['Risk tied to any single one', 'All market risk', 'Taxes', 'Fees'], answer: 0, why: 'Diversification limits the damage from one failure. It cannot remove risk that hits the whole market.' },
  { id: 'i2', topic: 'Investing', q: 'Someone promises a guaranteed 3% a month. Compounded, that is about…', options: ['3.6% a year', '36% a year', '43% a year', '300% a year'], answer: 2, why: '1.03 to the power 12 is about 1.426, so roughly 43% a year. Guaranteed high returns are a classic scam sign.' },
  { id: 'i3', topic: 'Investing', q: 'Investing a fixed amount every month (a SIP) helps because…', options: ['It guarantees profit', 'It averages your purchase price over time', 'It removes fees', 'Prices never fall'], answer: 1, why: 'You buy more units when prices are low and fewer when high. It builds the habit but does not guarantee profit.' },
  { id: 'i4', topic: 'Investing', q: 'Over 25 years, a fund charging 2% a year compared with one charging 0.5% will usually…', options: ['Leave you with less', 'Leave you with more', 'Make no difference', 'Pay you back the fee'], answer: 0, why: 'Fees come out every year and also stop that money compounding, so a 1.5% gap adds up to a large sum.' },
  { id: 'u1', topic: 'Business', q: 'Sales are 500 and total costs are 450. What is the profit margin?', options: ['5%', '10%', '50%', '90%'], answer: 1, why: 'Profit is 50, and 50 ÷ 500 = 10%.' },
  { id: 'u2', topic: 'Business', q: 'Fixed costs 10,000, price 50, variable cost 30 per unit. How many units to break even?', options: ['200', '333', '500', '1,000'], answer: 2, why: 'Each unit adds 20 toward fixed costs. 10,000 ÷ 20 = 500 units.' },
  { id: 'u3', topic: 'Business', q: 'You make a big sale on credit. This month your…', options: ['Cash and profit both rise', 'Profit rises but cash may not', 'Cash rises but profit does not', 'Neither changes'], answer: 1, why: 'The sale counts as profit when made, but the cash only arrives when the customer pays. Profit is not cash.' },
  { id: 'u4', topic: 'Business', q: 'Gross margin is…', options: ['(Sales − cost of goods) ÷ sales', 'Sales ÷ cost of goods', 'Profit after tax ÷ assets', 'Cash ÷ sales'], answer: 0, why: 'It shows what is left from each sale after the direct cost of what you sold, before running costs.' },
];

export function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Picks up to n questions (all topics if topic is null), in a repeatable shuffled order for a seed. */
export function pickQuiz(topic: Topic | null, n: number, seed: number): Question[] {
  const pool = QUESTIONS.filter((q) => !topic || q.topic === topic);
  const r = mulberry(seed), a = [...pool];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, Math.max(0, Math.min(n, a.length)));
}

export function score(qs: Question[], answers: (number | null)[]) {
  const correct = qs.reduce((s, q, i) => s + (answers[i] === q.answer ? 1 : 0), 0);
  const pct = qs.length ? Math.round((correct / qs.length) * 100) : 0;
  const level = pct >= 90 ? 'Excellent' : pct >= 70 ? 'Solid' : pct >= 50 ? 'Getting there' : 'Worth a revisit';
  return { correct, total: qs.length, pct, level, missed: qs.filter((q, i) => answers[i] !== q.answer).map((q) => q.id) };
}

export interface Stats { attempts: number; best: Record<string, number>; last: Record<string, number> }
export const EMPTY_STATS: Stats = { attempts: 0, best: {}, last: {} };
export function record(s: Stats, topic: Topic | null, pct: number): Stats {
  const k = topic ?? 'Mixed';
  return { attempts: s.attempts + 1, best: { ...s.best, [k]: Math.max(s.best[k] ?? 0, pct) }, last: { ...s.last, [k]: pct } };
}
