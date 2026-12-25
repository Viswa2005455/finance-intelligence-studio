const r2 = (x: number) => Math.round(x * 100) / 100;

// ---------------------------------------------------------------- journal and trial balance
export interface JLine { account: string; debit: number; credit: number }
export interface JEntry { date: string; memo: string; lines: JLine[] }
export function entryTotals(lines: JLine[]) {
  const debit = r2(lines.reduce((s, l) => s + Math.max(0, l.debit), 0));
  const credit = r2(lines.reduce((s, l) => s + Math.max(0, l.credit), 0));
  return { debit, credit, balanced: debit > 0 && debit === credit };
}
export function trialBalance(entries: JEntry[]) {
  const m = new Map<string, number>();
  for (const e of entries) for (const l of e.lines) if (l.account.trim()) m.set(l.account.trim(), (m.get(l.account.trim()) ?? 0) + l.debit - l.credit);
  const rows = [...m.entries()].map(([account, net]) => ({ account, debit: net > 0 ? r2(net) : 0, credit: net < 0 ? r2(-net) : 0 })).sort((a, b) => a.account.localeCompare(b.account));
  const debit = r2(rows.reduce((s, r) => s + r.debit, 0)), credit = r2(rows.reduce((s, r) => s + r.credit, 0));
  return { rows, debit, credit, balanced: debit === credit };
}

// ---------------------------------------------------------------- depreciation
/** The longest schedule worked out, in rows. A mistyped 999999999999 years or payments would otherwise freeze the page. */
export const MAX_ROWS = 1200;
const count = (n: number) => Math.min(MAX_ROWS, Math.max(1, Math.round(n) || 1));

export type DepMethod = 'straight' | 'declining';
export function depreciation(cost: number, salvage: number, years: number, method: DepMethod) {
  const n = count(years);
  const base = Math.max(0, cost - salvage);
  const rows: { year: number; expense: number; accumulated: number; bookValue: number }[] = [];
  let acc = 0;
  for (let y = 1; y <= n; y++) {
    let exp: number;
    if (method === 'straight') exp = base / n;
    else {
      const open = cost - acc;
      exp = y === n ? open - salvage : Math.min(open * 2 / n, open - salvage);
    }
    exp = Math.max(0, exp);
    acc += exp;
    rows.push({ year: y, expense: r2(exp), accumulated: r2(acc), bookValue: r2(cost - acc) });
  }
  return rows;
}

// ---------------------------------------------------------------- prepayments and accruals
export function prepaymentSchedule(total: number, months: number) {
  const n = count(months);
  const each = total / n;
  return Array.from({ length: n }, (_, i) => ({ month: i + 1, expense: r2(each), remaining: r2(total - each * (i + 1)) }));
}
/** Journal for an expense accrued at period end, with the reversing entry on day one of the next period. */
export function accrualEntries(expenseAccount: string, liabilityAccount: string, amount: number): { accrue: JEntry; reverse: JEntry } {
  return {
    accrue: { date: 'Period end', memo: `Accrue ${expenseAccount}`, lines: [{ account: expenseAccount, debit: amount, credit: 0 }, { account: liabilityAccount, debit: 0, credit: amount }] },
    reverse: { date: 'Next period, day 1', memo: `Reverse accrual of ${expenseAccount}`, lines: [{ account: liabilityAccount, debit: amount, credit: 0 }, { account: expenseAccount, debit: 0, credit: amount }] },
  };
}

// ---------------------------------------------------------------- petty cash (imprest)
export function pettyCash(float: number, vouchers: number[], cashCounted: number) {
  const spent = r2(vouchers.reduce((s, v) => s + Math.max(0, v), 0));
  const expected = r2(float - spent);
  return { spent, expected, difference: r2(cashCounted - expected), topUp: spent };
}

// ---------------------------------------------------------------- lease accounting
export function lease(i: { payment: number; annualRatePct: number; years: number; paymentsPerYear: number; advance: boolean; initialCosts: number }) {
  const perYear = Math.max(1, i.paymentsPerYear);
  const n = count(i.years * perYear);
  const r = i.annualRatePct / 100 / perYear;
  const pv = r === 0 ? i.payment * n : i.payment * (1 - Math.pow(1 + r, -n)) / r * (i.advance ? 1 + r : 1);
  const rows: { period: number; payment: number; interest: number; principal: number; liability: number }[] = [];
  let bal = pv;
  for (let p = 1; p <= n; p++) {
    let interest: number, principal: number;
    if (i.advance) { principal = i.payment - (p === 1 ? 0 : bal * r); interest = p === 1 ? 0 : bal * r; bal -= i.payment - interest; }
    else { interest = bal * r; principal = i.payment - interest; bal -= principal; }
    rows.push({ period: p, payment: i.payment, interest: r2(interest), principal: r2(principal), liability: r2(Math.max(0, bal)) });
  }
  return { liability: r2(pv), rightOfUse: r2(pv + i.initialCosts), rows, totalInterest: r2(i.payment * n - pv) };
}

// ---------------------------------------------------------------- payroll journal
export function payrollEntry(i: { gross: number; employeeTax: number; employeeDeductions: number; employerCost: number }): JEntry {
  const net = i.gross - i.employeeTax - i.employeeDeductions;
  const lines: JLine[] = [
    { account: 'Salaries expense', debit: i.gross, credit: 0 },
    { account: 'Employer contributions expense', debit: i.employerCost, credit: 0 },
    { account: 'Tax payable', debit: 0, credit: i.employeeTax },
    { account: 'Deductions payable', debit: 0, credit: i.employeeDeductions },
    { account: 'Employer contributions payable', debit: 0, credit: i.employerCost },
    { account: 'Bank', debit: 0, credit: net },
  ];
  return { date: 'Pay date', memo: 'Payroll', lines: lines.filter((l) => l.debit > 0 || l.credit > 0) };
}

// ---------------------------------------------------------------- chart of accounts starter
const CORE: [string, string][] = [
  ['1000', 'Cash and bank'], ['1100', 'Accounts receivable'], ['1500', 'Equipment'], ['1590', 'Accumulated depreciation'],
  ['2000', 'Accounts payable'], ['2100', 'Tax payable'], ['2500', 'Loans'], ['3000', 'Owner’s equity'], ['3100', 'Retained earnings'],
  ['4000', 'Sales'], ['5000', 'Cost of goods sold'], ['6000', 'Salaries'], ['6100', 'Rent'], ['6200', 'Utilities'], ['6900', 'Depreciation expense'],
];
export const CHARTS: Record<string, [string, string][]> = {
  'Shop or retailer': [...CORE, ['1200', 'Inventory'], ['4100', 'Sales returns'], ['6300', 'Shop supplies'], ['6400', 'Card and payment fees']],
  'Service business': [...CORE, ['1250', 'Work in progress'], ['4100', 'Consulting fees'], ['6300', 'Software and subscriptions'], ['6400', 'Travel']],
  'Freelancer': [...CORE.filter(([c]) => !['5000', '2500'].includes(c)), ['4100', 'Client fees'], ['6300', 'Software and tools'], ['6400', 'Home office'], ['2150', 'Tax set aside']],
  'Restaurant or food': [...CORE, ['1200', 'Food inventory'], ['5100', 'Food cost'], ['5200', 'Drink cost'], ['6300', 'Kitchen supplies'], ['6400', 'Delivery commissions']],
  'Manufacturer': [...CORE, ['1200', 'Raw materials'], ['1210', 'Finished goods'], ['5100', 'Direct labour'], ['5200', 'Factory overheads'], ['6300', 'Repairs and maintenance']],
};
export const chartCsv = (kind: string) => ['Code,Account', ...CHARTS[kind].slice().sort((a, b) => a[0].localeCompare(b[0])).map(([c, n]) => `${c},"${n}"`)].join('\r\n');

export const CLOSE_STEPS = [
  'All bank accounts reconciled to the statements', 'Customer invoices for the period issued', 'Supplier bills entered', 'Prepayments and accruals booked',
  'Depreciation for the period booked', 'Payroll and payroll taxes booked', 'Loan interest booked', 'Stock counted and adjusted',
  'Tax and sales-tax accounts agree to returns', 'Trial balance checked: debits equal credits', 'Unusual movements explained', 'Reports saved and period locked',
];
