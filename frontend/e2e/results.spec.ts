import { expect, test, type Page } from '@playwright/test';
import { AUTH_FILE } from './global-setup';

// Bottom Line (all results in one place), tax around the world, the lender view from the profile, reading a photo of
// a statement, and translating the detailed text on this device.
test.use({ storageState: AUTH_FILE });

const STATEMENT = [
  'Item,FY2024,FY2025',
  'Revenue,5000,5600', 'Cost of goods sold,3100,3400', 'Gross profit,1900,2200', 'Operating income,620,700', 'Interest expense,95,90', 'Net income,390,450',
  'Total assets,6200,6700', 'Current assets,2100,2300', 'Current liabilities,1300,1350', 'Total equity,2900,3250', 'Total debt,1600,1500',
  'Receivables,800,900', 'Inventory,700,720', 'Cash from operations,520,610', 'Capital expenditure,-200,-240',
].join('\n');

test('an uploaded file gets a Bottom Line page with every answer, ready to download', async ({ page }) => {
  await page.goto('/upload');
  await page.locator('input[type=file]').setInputFiles({ name: 'bottom-line-co.csv', mimeType: 'text/csv', buffer: Buffer.from(STATEMENT) });
  await page.getByRole('button', { name: /bottom-line-co\.csv/ }).first().click();
  await page.getByRole('link', { name: /See the Bottom Line/ }).click();
  await expect(page).toHaveURL(/\/bottom-line\?file=/);
  await expect(page.getByRole('heading', { name: 'Bottom Line', level: 1 })).toBeVisible();
  for (const s of ['Short answer', 'Key figures (FY2025)', 'Red flags and scores']) await expect(page.getByRole('heading', { name: s })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('heading', { name: /^Ratios: / }).first()).toBeVisible();
  await expect(page.getByText(/Unknown statement items/)).toHaveCount(0);  // lines the ratio engine has no use for are left out
  for (const [button, ext] of [['Excel', 'xlsx'], ['CSV', 'csv'], ['Web page', 'html']] as const) {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: button, exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(new RegExp(`^bottom-line-.+\\.${ext}$`));
  }
  for (const h of ['In plain words', 'What to do next', 'Trends', 'Change from the year before', 'What if?']) await expect(page.getByRole('heading', { name: h })).toBeVisible();
  await expect(page.getByRole('img', { name: /Revenue by period/ })).toBeVisible();
  const whatIfCard = page.locator('.card').filter({ has: page.getByRole('heading', { name: 'What if?' }) });
  const before = await whatIfCard.textContent();
  await page.getByLabel('Sales change in percent').fill('10');
  await expect(whatIfCard).not.toHaveText(before ?? '');
  const html = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Web page', exact: true }).click();
  const file = await (await html).createReadStream();
  const text = await new Promise<string>((res) => { let t = ''; file.on('data', (d) => { t += d; }); file.on('end', () => res(t)); });
  expect(text).toContain('In plain words');
  expect(text).toContain('<svg');
  // the separate sections are still there for detail
  await expect(page.getByRole('link', { name: 'Red flags', exact: true })).toBeVisible();
});

test('tax around the world estimates a salary and says how to file', async ({ page }) => {
  await page.goto('/world-tax');
  await page.getByLabel('Country').selectOption('PK');
  await page.getByLabel(/Yearly salary before tax/).fill('3000000');
  await expect(page.getByText('PKR 276,000').first()).toBeVisible();
  await expect(page.getByText('How to file in Pakistan')).toBeVisible();
  await expect(page.getByRole('link', { name: 'FBR IRIS' }).first()).toHaveAttribute('href', 'https://iris.fbr.gov.pk');
  await page.getByLabel('Country').selectOption('DE');
  await expect(page.getByText('Germany: filing guide only')).toBeVisible();
});

test('the lender view of a person fills in from the money profile', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('tab', { name: 'How a lender sees you' }).click();
  await page.getByRole('button', { name: 'Use my profile' }).last().click();
  await expect(page.getByText('Room for a new instalment')).toBeVisible();
  await expect(page.getByText(/^As a borrower:/)).toBeVisible();
});

async function statementPhoto(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 1100, height: 260 });
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#000'; g.font = '34px Arial';
    ['02/04/2026 GROCERY MART 1,250.00', '05/04/2026 ELECTRICITY BILL 2,400.00', '09/04/2026 SALARY CREDIT 85,000.00 Cr'].forEach((t, i) => g.fillText(t, 30, 70 + i * 70));
    return c.toDataURL('image/png');
  });
  return Buffer.from(url.split(',')[1], 'base64');
}

test('a photo of a statement is read on the device into rows', async ({ page }) => {
  test.setTimeout(120000);
  await page.goto('/my-money');
  await page.getByRole('tab', { name: 'Spending from a statement' }).click();
  await page.locator('.photo-reader input[type=file]').setInputFiles({ name: 'statement.png', mimeType: 'image/png', buffer: await statementPhoto(page) });
  const box = page.locator('textarea').first();
  await expect(box).toHaveValue(/GROCERY MART, -1250/i, { timeout: 90000 });
  await expect(box).toHaveValue(/SALARY CREDIT, 85000/i);
});

test('choosing a language translates the detailed text on this device', async ({ page }) => {
  // A stand-in for the browser's built-in translator, so the test does not depend on a downloaded language model.
  await page.addInitScript(() => {
    (self as unknown as { Translator: unknown }).Translator = {
      availability: async () => 'available',
      create: async () => ({ translate: async (t: string) => `[hi] ${t}`, destroy() {} }),
    };
  });
  await page.goto('/settings');
  await page.getByLabel('Language', { exact: true }).selectOption('hi');
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await expect(page.getByText(/^\[hi\] /).first()).toBeVisible();
  await page.getByLabel('Language', { exact: true }).selectOption('auto');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByText(/^\[hi\] /)).toHaveCount(0);
});

test('the money planner clears debts, finds a hidden subscription and values a raise', async ({ page }) => {
  await page.goto('/planner');
  await expect(page.getByRole('heading', { name: 'Money planner', level: 1 })).toBeVisible();
  await expect(page.getByText('Avalanche: highest interest first')).toBeVisible();
  await expect(page.getByText('Debt-free in').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Hidden subscriptions' }).click();
  await page.getByLabel('Statement lines').fill('2026-01-05, NETFLIX, -649\n2026-02-05, NETFLIX, -649\n2026-03-06, NETFLIX, -649');
  await expect(page.getByRole('cell', { name: 'netflix' })).toBeVisible();
  await page.getByRole('tab', { name: 'Worth of a raise' }).click();
  await expect(page.getByText('Share you keep')).toBeVisible();
});

test('business tools make an invoice, spot a cash shortfall and score loan readiness', async ({ page }) => {
  await page.goto('/business-tools');
  await expect(page.getByRole('heading', { name: 'Business tools', level: 1 })).toBeVisible();
  await page.getByLabel('Line 1 unit price').fill('2500');
  await expect(page.getByLabel('Invoice preview').getByText('Total due')).toBeVisible();
  const csv = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV', exact: true }).click();
  expect((await csv).suggestedFilename()).toMatch(/\.csv$/);
  await page.getByRole('tab', { name: 'Cash runway' }).click();
  await expect(page.getByText('Cash runs out in')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Line chart of cash by month' })).toBeVisible();
  await page.getByRole('tab', { name: 'Ready to borrow?' }).click();
  await expect(page.getByText(/out of 100/)).toBeVisible();
});

test('charts and insights draw a calendar, a flow, a waterfall and a forecast, and save a picture', async ({ page }) => {
  await page.goto('/insights');
  await expect(page.getByRole('heading', { name: 'Charts and insights', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Use an example' }).click();
  await page.getByRole('button', { name: /^2026-03-22/ }).click();
  await expect(page.getByText(/2026-03-22: .*9,800.* spent/)).toBeVisible();
  await page.getByRole('tab', { name: 'Where income goes' }).click();
  await expect(page.getByRole('img', { name: /Flow chart/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Unusual spending' }).click();
  await expect(page.getByText('2026-03').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Profit waterfall' }).click();
  await expect(page.getByRole('img', { name: /Waterfall chart/ })).toBeVisible();
  const png = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save as picture' }).click();
  expect((await png).suggestedFilename()).toBe('profit-waterfall.png');
  await page.getByRole('tab', { name: 'Trend and forecast' }).click();
  await expect(page.getByText('Next period')).toBeVisible();
  await page.getByRole('tab', { name: 'Biggest changes' }).click();
  await expect(page.getByRole('cell', { name: 'Travel' })).toBeVisible();
});

test('borrowing tools show the real cost of a loan and everyday helpers settle a bill', async ({ page }) => {
  await page.goto('/borrowing');
  await expect(page.getByRole('heading', { name: 'Borrowing tools', level: 1 })).toBeVisible();
  await expect(page.getByText(/costs less overall/)).toBeVisible();
  await expect(page.getByText('Real yearly cost').first()).toBeVisible();
  await page.getByRole('tab', { name: 'Buy now, pay later' }).click();
  await expect(page.getByText('Real yearly rate', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Merge my debts' }).click();
  await expect(page.getByText(/Merging (saves|costs)/)).toBeVisible();
  await page.goto('/everyday');
  await expect(page.getByRole('heading', { name: 'Everyday helpers', level: 1 })).toBeVisible();
  await expect(page.getByText(/Ben.* pays .*Asha/)).toBeVisible();
  await page.getByRole('tab', { name: 'Which pack is cheaper' }).click();
  await expect(page.getByText('Best value')).toBeVisible();
  await page.getByRole('tab', { name: 'Loan to a friend' }).click();
  const csv = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV', exact: true }).click();
  expect((await csv).suggestedFilename()).toBe('repayment-plan.csv');
});

test('protection and life stages tools work', async ({ page }) => {
  await page.goto('/protection');
  await expect(page.getByRole('heading', { name: 'Insurance and protection', level: 1 })).toBeVisible();
  await page.getByRole('tab', { name: 'Life cover needed' }).click();
  await expect(page.getByText('Cover still missing')).toBeVisible();
  await page.getByRole('tab', { name: 'Term or endowment' }).click();
  await expect(page.getByText(/comes out ahead/)).toBeVisible();
  await page.getByRole('tab', { name: 'Nominees and papers' }).click();
  await expect(page.getByText('0 of 10 done')).toBeVisible();
  await page.goto('/life-stages');
  await expect(page.getByRole('heading', { name: 'Life stages', level: 1 })).toBeVisible();
  await expect(page.getByText('Still to pay')).toBeVisible();
  await page.getByRole('tab', { name: 'Buying a car' }).click();
  await expect(page.getByText('True cost a month')).toBeVisible();
  await page.getByRole('tab', { name: 'Retire early' }).click();
  await expect(page.getByText('Number you need', { exact: true })).toBeVisible();
});

test('bookkeeping tools post a balanced entry and show the trial balance', async ({ page }) => {
  await page.goto('/bookkeeping');
  await expect(page.getByRole('heading', { name: 'Bookkeeping tools', level: 1 })).toBeVisible();
  await page.getByLabel('Line 1 account').fill('Rent');
  await page.getByLabel('Line 1 debit').fill('500');
  await page.getByLabel('Line 2 account').fill('Bank');
  await page.getByLabel('Line 2 credit').fill('500');
  await expect(page.getByText(/· Balanced/)).toBeVisible();
  await page.getByRole('button', { name: 'Post entry' }).click();
  await expect(page.getByRole('cell', { name: 'Rent' }).first()).toBeVisible();
  await expect(page.getByText('Posted entries (1)')).toBeVisible();
  await page.getByRole('tab', { name: 'Leases' }).click();
  await expect(page.getByText('Right-of-use asset', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Year-end checklist' }).click();
  await expect(page.getByText('0 of 12 done')).toBeVisible();
});

test('analysis lab shows break-even, a simulation and a covenant status', async ({ page }) => {
  await page.goto('/analysis-lab');
  await expect(page.getByRole('heading', { name: 'Analysis lab', level: 1 })).toBeVisible();
  await expect(page.getByText('Break-even units', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: /Revenue and cost lines/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Profit simulator' }).click();
  await expect(page.getByText('Chance of a loss')).toBeVisible();
  await page.getByRole('tab', { name: 'Loan covenants' }).click();
  await expect(page.getByText(/Tight/)).toBeVisible();
  await page.getByRole('tab', { name: 'Cash bridge' }).click();
  await expect(page.getByText('Closing cash', { exact: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Fraud-risk check' }).click();
  await expect(page.getByText('Low exposure')).toBeVisible();
});

test('growth tools value a customer, find the funnel leak and rank products', async ({ page }) => {
  await page.goto('/growth-tools');
  await expect(page.getByRole('heading', { name: 'Growth tools', level: 1 })).toBeVisible();
  await expect(page.getByText('Lifetime value', { exact: true })).toBeVisible();
  await expect(page.getByText('Cheapest', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Sales funnel' }).click();
  await expect(page.getByText(/Biggest leak/)).toBeVisible();
  await page.getByRole('tab', { name: 'Seasons' }).click();
  await expect(page.getByRole('img', { name: 'Seasonal index by month' })).toBeVisible();
  await page.getByRole('tab', { name: 'New shop' }).click();
  await expect(page.getByText('Pays back in', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Product profit' }).click();
  await expect(page.getByText('Ranked by profit')).toBeVisible();
});

test('device data page backs up, restores and wipes what you typed', async ({ page }) => {
  await page.goto('/protection');
  await page.getByRole('tab', { name: 'Family sheet' }).click();
  await page.getByLabel('Your name').fill('Backup Tester');
  await page.goto('/device-data');
  await expect(page.getByRole('heading', { name: 'My data on this device', level: 1 })).toBeVisible();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toMatch(/^finlight-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await file.path();
  await page.getByLabel('Type DELETE to confirm').fill('DELETE');
  await page.getByRole('button', { name: 'Wipe everything on this device' }).click();
  await expect(page.getByText(/Removed \d+ entries/)).toBeVisible();
  await page.getByLabel('Backup file').setInputFiles(path);
  await expect(page.getByText('ready to restore')).toBeVisible();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText(/Restored \d+ entries/)).toBeVisible();
  await page.goto('/protection');
  await page.getByRole('tab', { name: 'Family sheet' }).click();
  await expect(page.getByLabel('Your name')).toHaveValue('Backup Tester');
});

test('an encrypted backup needs its passphrase', async ({ page }) => {
  await page.goto('/device-data');
  await page.locator('input[type=password]').first().fill('long passphrase');
  await page.locator('input[type=password]').nth(1).fill('long passphrase');
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const path = await (await dl).path();
  await page.getByLabel('Backup file').setInputFiles(path);
  await expect(page.getByText('encrypted, enter the passphrase')).toBeVisible();
  await page.getByLabel('Passphrase', { exact: true }).fill('wrong passphrase');
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.getByText(/Wrong passphrase/)).toBeVisible();
});

test('practice quiz explains each answer and shows a score', async ({ page }) => {
  await page.goto('/practice');
  await expect(page.getByRole('heading', { name: 'Practice quiz', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Start Basics quiz' }).click();
  for (let i = 0; i < 5; i++) {
    await expect(page.getByText(`Question ${i + 1} of 5`)).toBeVisible();
    await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    await expect(page.getByText(/Correct|Not quite/).first()).toBeVisible();
    await page.getByRole('button', { name: /Next question|See my score/ }).click();
  }
  await expect(page.getByText('Percent', { exact: true })).toBeVisible();
  await expect(page.getByText('Rounds played', { exact: true })).toBeVisible();
});

test('money log adds entries, summarises the month and imports a bank file', async ({ page }) => {
  await page.goto('/money-log');
  await expect(page.getByRole('heading', { name: 'Money log', level: 1 })).toBeVisible();
  await page.getByLabel('Note').fill('Weekly groceries');
  await page.getByLabel('Amount', { exact: true }).fill('1200');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByText('Weekly groceries')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Food', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Month summary' }).click();
  await expect(page.getByText('Where the money went')).toBeVisible();
  await expect(page.getByText('Money out', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Import and export' }).click();
  await page.getByLabel('Bank CSV file').setInputFiles({ name: 'bank.csv', mimeType: 'text/csv', buffer: Buffer.from('Date,Description,Amount\n2026-01-02,Uber ride,-250\n2026-01-03,Salary,40000\nnot a date,x,1\n') });
  await expect(page.getByText(/Added 2 entries/)).toBeVisible();
  await page.getByRole('tab', { name: 'Savings goals and mileage' }).click();
  await expect(page.getByText('Mileage claim')).toBeVisible();
});

test('budget vs actual compares limits with the money log', async ({ page }) => {
  await page.goto('/money-log');
  await page.getByLabel('Note').fill('Dinner out');
  await page.getByLabel('Amount', { exact: true }).fill('900');
  await page.getByLabel('Category', { exact: true }).selectOption('Food');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByText('Dinner out')).toBeVisible();
  await page.goto('/budget-vs-actual');
  await expect(page.getByRole('heading', { name: 'Budget vs actual', level: 1 })).toBeVisible();
  await page.getByLabel('Food', { exact: true }).fill('1000');
  await expect(page.getByText('Nearly used', { exact: true })).toBeVisible();
  await page.getByLabel('Food', { exact: true }).fill('500');
  await expect(page.getByText('Over', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Food used' })).toBeVisible();
});

test('monthly report summarises the money log and offers a text version', async ({ page }) => {
  await page.goto('/money-log');
  await page.getByLabel('Note').fill('Report test rent');
  await page.getByLabel('Amount', { exact: true }).fill('7000');
  await page.getByLabel('Category', { exact: true }).selectOption('Rent');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByText('Report test rent')).toBeVisible();
  await page.goto('/monthly-report');
  await expect(page.getByRole('heading', { name: 'Monthly report', level: 1 })).toBeVisible();
  await expect(page.getByText('Money in', { exact: true })).toBeVisible();
  await expect(page.getByText('Biggest expenses', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Report text')).toContainText('Rent');
  await expect(page.getByRole('button', { name: 'Print / PDF' })).toBeVisible();
});

test('bills move to the next date when paid, log the payment and export a calendar', async ({ page }) => {
  await page.goto('/bills');
  await expect(page.getByRole('heading', { name: 'Bills and reminders', level: 1 })).toBeVisible();
  await page.getByLabel('Bill name').fill('Broadband');
  await page.getByLabel('Amount', { exact: true }).fill('999');
  await page.getByRole('button', { name: 'Add bill' }).click();
  await expect(page.getByRole('cell', { name: 'Today', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mark Broadband paid' }).click();
  await expect(page.getByText(/Broadband marked paid\. Next due \d{4}-\d{2}-\d{2}/)).toBeVisible();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download calendar file/ }).click();
  const file = await dl;
  expect(file.suggestedFilename()).toBe('finlight-bills.ics');
  const text = (await import('fs')).readFileSync((await file.path())!, 'utf8');
  expect(text.startsWith('BEGIN:VCALENDAR')).toBe(true);
  expect(text).toContain('RRULE:FREQ=MONTHLY');
  await page.goto('/money-log');
  await expect(page.getByText('Broadband')).toBeVisible();
});

test('net worth history saves snapshots and shows the change between them', async ({ page }) => {
  await page.goto('/net-worth');
  await expect(page.getByRole('heading', { name: 'Net worth history', level: 1 })).toBeVisible();
  await page.getByLabel('Bank accounts balance').fill('100000');
  await page.getByLabel('Snapshot month').fill('2026-01');
  await page.getByRole('button', { name: 'Save snapshot' }).click();
  await expect(page.getByRole('img', { name: 'Net worth by month' })).toBeVisible();
  await expect(page.getByText(/Save a second snapshot/)).toBeVisible();
  await page.getByLabel('Bank accounts balance').fill('150000');
  await page.getByLabel('Snapshot month').fill('2026-04');
  await page.getByRole('button', { name: 'Save snapshot' }).click();
  await expect(page.getByText('Change over 3 months', { exact: true })).toBeVisible();
  await expect(page.getByText('Average a month', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Delete snapshot 2026-01' }).click();
  await expect(page.getByText(/Save a second snapshot/)).toBeVisible();
});

test('invoices track part payments, show who is late and write a reminder', async ({ page }) => {
  await page.goto('/invoices');
  await expect(page.getByRole('heading', { name: 'Invoices: who owes me', level: 1 })).toBeVisible();
  await page.getByLabel('Customer', { exact: true }).fill('Asha Traders');
  await page.getByLabel('Invoice number').fill('INV-7');
  await page.getByLabel('Amount', { exact: true }).fill('1000');
  await page.getByLabel('Invoice date').fill('2020-01-01');
  await page.getByRole('button', { name: 'Add invoice' }).click();
  await expect(page.getByText(/days late/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Record a part payment from Asha Traders' }).click();
  await page.getByLabel('Payment received from Asha Traders').fill('400');
  await page.getByRole('button', { name: 'Save payment from Asha Traders' }).click();
  await expect(page.getByText(/600.* still owed/)).toBeVisible();
  await page.getByRole('button', { name: 'Write a reminder to Asha Traders' }).click();
  await expect(page.getByLabel('Reminder message')).toHaveValue(/already received/);
  await page.getByRole('button', { name: 'Firm' }).click();
  await expect(page.getByLabel('Reminder message')).toHaveValue(/within 7 days/);
  await page.getByRole('button', { name: /Mark Asha Traders INV-7 paid in full/ }).click();
  await expect(page.getByText('Asha Traders has paid in full.')).toBeVisible();
  await expect(page.getByText('Nothing is owed. Every invoice is paid.')).toBeVisible();
});

test('tax folder totals by type, tracks limits and missing receipts', async ({ page }) => {
  await page.goto('/tax-folder');
  await expect(page.getByRole('heading', { name: 'Tax folder', level: 1 })).toBeVisible();
  await page.getByLabel('Entry type').selectOption('Medical');
  await page.getByLabel('Amount', { exact: true }).fill('6000');
  await page.getByLabel('I have the receipt or proof').uncheck();
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByText('1 without receipt', { exact: true })).toBeVisible();
  await page.getByLabel('Limit for Medical').fill('5000');
  await expect(page.getByText(/1,?000.* over/)).toBeVisible();
  await page.getByLabel(/Receipt kept for Medical on/).check();
  await expect(page.getByText('100%', { exact: true })).toBeVisible();
});

test('savings goals show progress and the monthly amount needed', async ({ page }) => {
  await page.goto('/goals');
  await expect(page.getByRole('heading', { name: 'Savings goals', level: 1 })).toBeVisible();
  await page.getByLabel('Goal name').fill('Phone');
  await page.getByLabel('Target amount').fill('10000');
  await page.getByRole('button', { name: 'Add goal' }).click();
  await page.getByRole('button', { name: 'Put money towards Phone' }).click();
  await page.getByLabel('Amount to add to Phone').fill('2500');
  await page.getByRole('button', { name: 'Save deposit to Phone' }).click();
  await expect(page.getByText(/7,?500.* to go/).first()).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Phone progress' })).toHaveAttribute('aria-valuenow', '25');
});

test('shared expenses split to the cent and say who pays whom', async ({ page }) => {
  await page.goto('/shared');
  await expect(page.getByRole('heading', { name: 'Shared expenses', level: 1 })).toBeVisible();
  for (const n of ['Asha', 'Ravi', 'Meena']) {
    await page.getByLabel('Person name').fill(n);
    await page.getByRole('button', { name: 'Add person' }).click();
  }
  await page.getByLabel('Expense for').fill('Dinner');
  await page.getByLabel('Amount', { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByText(/Ravi.* pays .*Asha.*33\.33/).first()).toBeVisible();
  await expect(page.getByLabel('Settle-up summary')).toHaveValue(/Meena pays Asha/);
  await page.getByRole('button', { name: 'Remove Asha' }).click();
  await expect(page.getByText(/Asha is in an expense/)).toBeVisible();
  await page.getByRole('button', { name: 'Delete expense Dinner' }).click();
  await page.getByRole('button', { name: 'Remove Asha' }).click();
  await expect(page.getByRole('button', { name: 'Remove Asha' })).toHaveCount(0);
});

test('pages share entries: invoice payments reach the money log and the tax folder finds medical spending', async ({ page }) => {
  await page.goto('/invoices');
  await page.getByLabel('Customer', { exact: true }).fill('Kiran');
  await page.getByLabel('Invoice number').fill('INV-9');
  await page.getByLabel('Amount', { exact: true }).fill('500');
  await page.getByRole('button', { name: 'Add invoice' }).click();
  await page.getByRole('button', { name: /Mark Kiran INV-9 paid in full/ }).click();
  await page.goto('/money-log');
  await expect(page.getByText('Invoice INV-9 from Kiran').first()).toBeVisible();
  await page.evaluate(() => {
    const k = 'fis.ledger.txns';
    const list = JSON.parse(localStorage.getItem(k) || '[]');
    list.push({ id: 'med1', date: new Date().toISOString().slice(0, 10), kind: 'out', amount: 1200, category: 'Health', note: 'clinic visit' });
    localStorage.setItem(k, JSON.stringify(list));
  });
  await page.goto('/tax-folder');
  await expect(page.getByRole('heading', { name: 'Found in your Money log' })).toBeVisible();
  await page.getByRole('button', { name: 'Add all to folder' }).click();
  await expect(page.getByText(/Added 1 from Money log/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Found in your Money log' })).toHaveCount(0);
});

test('shared expenses split by shares, record repayments and keep separate groups', async ({ page }) => {
  await page.goto('/shared');
  for (const n of ['Anu', 'Bala']) {
    await page.getByLabel('Person name').fill(n);
    await page.getByRole('button', { name: 'Add person' }).click();
  }
  await page.getByLabel('Expense for').fill('Hotel');
  await page.getByLabel('Amount', { exact: true }).fill('400');
  await page.getByRole('button', { name: 'Split by shares' }).click();
  await page.getByLabel('Shares for Bala').fill('3');
  await page.getByRole('button', { name: 'Add expense' }).click();
  await expect(page.getByText(/Bala.* pays .*Anu.*300/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Record that Bala paid Anu' }).click();
  await expect(page.getByText('Everyone is settled up.').first()).toBeVisible();
  await page.getByRole('button', { name: 'New group' }).click();
  await expect(page.getByText('Add at least two people to start.')).toBeVisible();
  await page.getByLabel('Choose a group').selectOption({ index: 0 });
  await expect(page.getByText('Repayment').first()).toBeVisible();
});

test('invoices repeat monthly, write off bad debts and send one reminder per customer', async ({ page }) => {
  await page.goto('/invoices');
  await page.getByLabel('Customer', { exact: true }).fill('Dev');
  await page.getByLabel('Invoice number').fill('R-01');
  await page.getByLabel('Amount', { exact: true }).fill('1000');
  await page.getByLabel(/Repeats every month/).check();
  await page.getByRole('button', { name: 'Add invoice' }).click();
  await page.getByRole('button', { name: /Mark Dev R-01 paid in full/ }).click();
  await expect(page.getByText(/Next month's invoice R-02 is added/)).toBeVisible();
  await page.getByLabel('Customer', { exact: true }).fill('Dev');
  await page.getByLabel('Invoice number').fill('X-1');
  await page.getByLabel('Amount', { exact: true }).fill('250');
  await page.getByLabel('Invoice date').fill('2020-01-01');
  await page.getByRole('button', { name: 'Add invoice' }).click();
  await page.getByRole('button', { name: 'Write a reminder to Dev' }).first().click();
  await page.getByLabel(/One message for all of Dev/).check();
  await expect(page.getByLabel('Reminder message')).toHaveValue(/R-02[\s\S]*X-1|X-1[\s\S]*R-02/);
  await page.getByRole('button', { name: 'Write off Dev X-1' }).click();
  await page.getByRole('button', { name: 'Confirm write off Dev X-1' }).click();
  await expect(page.getByText(/Wrote off .*250.* from Dev/)).toBeVisible();
  await expect(page.getByText('How customers usually pay')).toBeVisible();
});

test('today lists overdue items from other pages and searches everything', async ({ page }) => {
  await page.goto('/today');
  await expect(page.getByRole('heading', { name: 'Today', level: 1 })).toBeVisible();
  await expect(page.getByText(/Nothing here yet/)).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem('fis.bills.list', JSON.stringify([{ id: 'b1', name: 'Broadband', amount: 700, freq: 'monthly', due: '2020-01-05', autopay: false }]));
    localStorage.setItem('fis.ledger.txns', JSON.stringify([{ id: 't1', date: '2026-01-01', kind: 'out', amount: 90, category: 'Food', note: 'Goa lunch' }]));
  });
  await page.reload();
  await expect(page.getByRole('link', { name: /Broadband bill is .* overdue/ })).toBeVisible();
  await page.getByLabel('Search everything').fill('goa');
  await expect(page.getByText(/Goa lunch/)).toBeVisible();
  await page.getByRole('link', { name: /Broadband bill/ }).click();
  await expect(page).toHaveURL(/\/bills$/);
});

test('savings goals share out a lump sum by priority, celebrate milestones and pause', async ({ page }) => {
  await page.goto('/goals');
  for (const [n, amt] of [['Laptop', '4000'], ['Trip', '1000']]) {
    await page.getByLabel('Goal name').fill(n);
    await page.getByLabel('Target amount').fill(amt);
    await page.getByRole('button', { name: 'Add goal' }).click();
  }
  await page.getByText('What if, priority and interest').nth(1).click();
  await page.getByLabel('Priority for Trip').fill('1');
  await page.getByLabel('Amount to share out').fill('1500');
  await expect(page.getByText(/Trip: .*1,?000/)).toBeVisible();
  await page.getByRole('button', { name: 'Put it in these goals' }).click();
  await expect(page.getByText(/Shared .*1,?500.* across 2 goals/)).toBeVisible();
  await page.getByRole('button', { name: 'Put money towards Laptop' }).click();
  await page.getByLabel('Amount to add to Laptop').fill('1500');
  await page.getByRole('button', { name: 'Save deposit to Laptop' }).click();
  await expect(page.getByText(/50% of Laptop saved/)).toBeVisible();
  await page.getByRole('button', { name: 'Pause goal Laptop' }).click();
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();
});

test('tax folder plans instalments, ticks a checklist and keeps notes', async ({ page }) => {
  await page.goto('/tax-folder');
  await page.getByLabel('Tax expected for the year').fill('100000');
  await page.getByLabel('Already paid').fill('20000');
  await expect(page.getByRole('cell', { name: /45,?000.*45%/ })).toBeVisible();
  await page.getByLabel('Donation receipts').check();
  await expect(page.getByText(/1 of 10 collected/)).toBeVisible();
  await page.getByLabel('Note for Medical').fill('Mum hospital bills');
  await page.reload();
  await expect(page.getByLabel('Note for Medical')).toHaveValue('Mum hospital bills');
  await expect(page.getByLabel('Donation receipts')).toBeChecked();
});

test('money log tags, searches, edits and undoes a delete', async ({ page }) => {
  await page.goto('/money-log');
  for (const [note, amt] of [['Dinner #goa', '800'], ['Taxi #goa', '300'], ['Groceries', '1500']]) {
    await page.getByLabel('Note').fill(note);
    await page.getByLabel('Amount', { exact: true }).fill(amt);
    await page.getByRole('button', { name: 'Add entry' }).click();
  }
  await page.getByLabel('Tag', { exact: true }).selectOption('goa');
  await expect(page.getByText('2 matching entries', { exact: false })).toBeVisible();
  await expect(page.getByText(/#goa overall: 2 entries/)).toBeVisible();
  await page.getByLabel('Tag', { exact: true }).selectOption('');
  await page.getByLabel('Search entries').fill('taxi');
  await page.getByRole('button', { name: /Edit Taxi #goa/ }).click();
  await page.getByLabel('Edit amount').fill('350');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('cell', { name: /350\.00/ })).toBeVisible();
  await page.getByRole('button', { name: /Delete Taxi #goa/ }).click();
  await expect(page.getByText('Entry deleted.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('cell', { name: 'Taxi #goa', exact: true })).toBeVisible();
});

test('monthly report shows tag and weekday sections that can be switched off', async ({ page }) => {
  await page.goto('/money-log');
  await page.getByLabel('Note').fill('Lunch #work');
  await page.getByLabel('Amount', { exact: true }).fill('450');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await page.goto('/monthly-report');
  await expect(page.getByRole('cell', { name: '#work', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Spending by weekday' })).toBeVisible();
  await expect(page.getByLabel('Report text')).toHaveValue(/- #work:/);
  await page.getByLabel('Tags', { exact: true }).uncheck();
  await expect(page.getByRole('cell', { name: '#work', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Report text')).not.toHaveValue(/- #work:/);
});

test('today adds and removes sample data, shows a setup list and hides an alert', async ({ page }) => {
  await page.goto('/today');
  await expect(page.getByText('Get set up')).toBeVisible();
  await page.getByRole('button', { name: 'Try with sample data' }).click();
  await expect(page.getByText(/Sample data added/)).toBeVisible();
  await expect(page.getByText(/Phone recharge \(sample\) bill is due in 2 days/)).toBeVisible();
  await page.getByRole('button', { name: /Hide for 3 days: Phone recharge/ }).click();
  await expect(page.getByText(/Phone recharge \(sample\) bill is due/)).toHaveCount(0);
  await expect(page.getByText('1 hidden for now.')).toBeVisible();
  await page.getByRole('button', { name: 'Remove sample data' }).first().click();
  await expect(page.getByText(/Sample data removed/)).toBeVisible();
  await page.goto('/money-log');
  await expect(page.getByText(/\(sample\)/)).toHaveCount(0);
});

test('money log keeps accounts, transfers, rules, repeats, splits and quick adds', async ({ page }) => {
  await page.goto('/money-log');
  await page.getByRole('tab', { name: 'Accounts, rules, repeats' }).click();
  for (const [n, o] of [['Bank', '10000'], ['Cash', '0']]) {
    await page.getByLabel('Account name').fill(n);
    await page.getByLabel('Starting balance').fill(o);
    await page.getByRole('button', { name: 'Add account' }).click();
  }
  await page.getByLabel('Transfer from').selectOption({ label: 'Bank' });
  await page.getByLabel('Transfer to').selectOption({ label: 'Cash' });
  await page.getByLabel('Transfer amount').fill('2000');
  await page.getByRole('button', { name: 'Save transfer' }).click();
  await expect(page.getByRole('cell', { name: /8,?000/ })).toBeVisible();
  await page.getByLabel('Note contains').fill('zomato');
  await page.getByLabel('Use category').selectOption('Food');
  await page.getByRole('button', { name: 'Add rule' }).click();
  await page.getByRole('tab', { name: 'Add and list' }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByLabel('Note').fill('Zomato lunch');
    await page.getByLabel('Amount', { exact: true }).fill('300');
    await page.getByLabel('Account', { exact: true }).selectOption({ label: 'Cash' });
    await page.getByRole('button', { name: 'Add entry' }).click();
  }
  await expect(page.getByRole('cell', { name: 'Food' }).first()).toBeVisible();
  await page.getByRole('button', { name: /Quick add Zomato lunch/ }).click();
  await expect(page.getByRole('cell', { name: 'Zomato lunch', exact: true })).toHaveCount(3);
  await page.getByLabel('Note').fill('Big shop');
  await page.getByLabel('Amount', { exact: true }).fill('1000');
  await page.getByLabel('Split across categories').check();
  await page.getByLabel('Split part 1 amount').fill('600');
  await page.getByLabel('Split part 2 amount').fill('400');
  await page.getByRole('button', { name: 'Add entry' }).click();
  await expect(page.getByRole('cell', { name: 'Big shop (split)', exact: true })).toHaveCount(2);
  await page.getByRole('tab', { name: 'Accounts, rules, repeats' }).click();
  await expect(page.getByText(/Zomato lunch · .*300.* on/).first()).toBeVisible();
});

test('budgets start from a plan, explain an overspend, pause and track a tag', async ({ page }) => {
  await page.goto('/money-log');
  for (const [note, amt] of [['Hotel #goa', '3000'], ['Big dinner', '5000']]) {
    await page.getByLabel('Note').fill(note);
    await page.getByLabel('Amount', { exact: true }).fill(amt);
    await page.getByLabel('Category', { exact: true }).selectOption('Food');
    await page.getByRole('button', { name: 'Add entry' }).click();
  }
  await page.goto('/budget-vs-actual');
  await page.getByLabel('Monthly income').fill('40000');
  await page.getByRole('button', { name: 'Use this plan' }).click();
  await expect(page.getByText(/About 20% of income is left for saving/)).toBeVisible();
  await expect(page.getByLabel('Food', { exact: true })).toHaveValue(/4,?800/);
  await page.getByRole('button', { name: 'Why over?' }).click();
  await expect(page.getByText(/Biggest entries behind it: Big dinner/)).toBeVisible();
  await page.getByLabel('Budget tag').fill('goa');
  await page.getByLabel('Tag limit').fill('5000');
  await page.getByRole('button', { name: 'Add tag budget' }).click();
  await expect(page.getByText(/#goa: .*3,?000 of .*5,?000/)).toBeVisible();
  await page.getByRole('button', { name: 'Pause Food for this month' }).click();
  await expect(page.getByRole('button', { name: 'Food (resume)' })).toBeVisible();
});

test('bills handle kinds, variable amounts, shares, cancel plans and autopay', async ({ page }) => {
  await page.goto('/bills');
  await page.getByLabel('Bill name').fill('Electricity');
  await page.getByLabel('Amount', { exact: true }).fill('1200');
  await page.getByLabel('Amount changes each time').check();
  await page.getByLabel('Shared between (people)').fill('3');
  await page.getByRole('button', { name: 'Add bill' }).click();
  await expect(page.getByText(/your share .*400/)).toBeVisible();
  await page.getByRole('button', { name: 'Mark Electricity paid' }).click();
  await page.getByLabel('Amount paid for Electricity').fill('1500');
  await page.getByRole('button', { name: 'Save payment for Electricity' }).click();
  await expect(page.getByText(/Electricity marked paid\. Next due .*estimated/)).toBeVisible();
  await page.getByLabel('Bill name').fill('Music app');
  await page.getByLabel('Amount', { exact: true }).fill('100');
  await page.getByLabel('What kind').selectOption('subscription');
  await page.getByRole('button', { name: 'Add bill' }).click();
  await page.getByRole('button', { name: 'Plan to cancel Music app' }).click();
  await expect(page.getByText(/would save .*1,?200 a year/)).toBeVisible();
  await page.getByLabel('Bill name').fill('Internet');
  await page.getByLabel('Amount', { exact: true }).fill('700');
  await page.getByLabel('Next due date').fill('2020-01-05');
  await page.getByLabel(/Paid automatically/).check();
  await page.getByRole('button', { name: 'Add bill' }).click();
  await page.reload();
  await expect(page.getByText(/autopay payments? recorded/)).toBeVisible();
});

test('savings goals use ideas, inflation, family deposits, withdrawals and a trophy shelf', async ({ page }) => {
  await page.goto('/goals');
  await page.getByRole('button', { name: 'Holiday', exact: true }).click();
  await expect(page.getByLabel('Goal name')).toHaveValue('Holiday');
  await page.getByLabel('Target amount').fill('10000');
  await page.getByLabel('Goal deadline').fill(`${new Date().getFullYear() + 2}-01-01`);
  await page.getByLabel(/Prices rise each year/).fill('10');
  await expect(page.getByText(/aim for/)).toBeVisible();
  await page.getByLabel(/Prices rise each year/).fill('');
  await page.getByRole('button', { name: 'Add goal' }).click();
  await page.getByLabel('Who is adding money').fill('Asha');
  await page.getByRole('button', { name: 'Put money towards Holiday' }).click();
  await page.getByLabel('Amount to add to Holiday').fill('10000');
  await page.getByRole('button', { name: 'Save deposit to Holiday' }).click();
  await page.getByText('History and who added').click();
  await expect(page.getByText(/Added by: Asha/)).toBeVisible();
  await page.getByRole('button', { name: 'Take money out of Holiday' }).click();
  await page.getByLabel('Amount to take out of Holiday').fill('2000');
  await page.getByLabel('Reason').fill('Doctor');
  await page.getByRole('button', { name: 'Take out' }).click();
  await expect(page.getByText(/Took .*2,?000 out of Holiday/)).toBeVisible();
  await page.getByRole('button', { name: 'Put money towards Holiday' }).click();
  await page.getByLabel('Amount to add to Holiday').fill('2000');
  await page.getByRole('button', { name: 'Save deposit to Holiday' }).click();
  await page.getByRole('button', { name: 'Move Holiday to the trophy shelf' }).click();
  await expect(page.getByText('Trophy shelf')).toBeVisible();
});

test('invoices use line items, numbering, quotes, credit notes, statements and hours', async ({ page }) => {
  await page.goto('/invoices');
  await page.getByLabel('Customer', { exact: true }).fill('Asha');
  await page.getByRole('button', { name: 'Next number' }).click();
  await expect(page.getByLabel('Invoice number')).toHaveValue(/^INV-\d{4}-001$/);
  await page.getByLabel(/Use line items/).check();
  await page.getByLabel('Line 1 description').fill('Design');
  await page.getByLabel('Line 1 quantity').fill('2');
  await page.getByLabel('Line 1 rate').fill('500');
  await page.getByLabel('Line 1 tax %').fill('18');
  await expect(page.getByText(/Total .*1,?180/)).toBeVisible();
  await page.getByRole('button', { name: 'Add invoice' }).click();
  await page.getByRole('button', { name: /Credit note for Asha/ }).click();
  await page.getByLabel('Credit note amount for Asha').fill('180');
  await page.getByLabel('Credit note reason').fill('Discount');
  await page.getByRole('button', { name: 'Save credit' }).click();
  await expect(page.getByText(/Credit note of .*180.* added for Asha/)).toBeVisible();
  await page.getByLabel(/Use line items/).uncheck();
  await page.getByLabel('Customer', { exact: true }).fill('Ravi');
  await page.getByLabel('Amount', { exact: true }).fill('5000');
  await page.getByLabel(/This is a quote/).check();
  await page.getByRole('button', { name: 'Save quote' }).click();
  await page.getByRole('button', { name: 'Turn quote for Ravi into an invoice' }).click();
  await expect(page.getByText(/Quote for Ravi is now invoice INV-\d{4}-002/)).toBeVisible();
  await page.getByLabel('Statement customer').selectOption('Asha');
  await expect(page.getByText(/Closing balance: .*1,?000/)).toBeVisible();
  await page.getByLabel('Time client').fill('Meera');
  await page.getByLabel('Hours', { exact: true }).fill('3');
  await page.getByLabel('Rate an hour').fill('1000');
  await page.getByRole('button', { name: 'Log hours' }).click();
  await page.getByRole('button', { name: 'Bill hours for Meera' }).click();
  await expect(page.getByText(/made for Meera: .*3,?000/)).toBeVisible();
});

test('tax folder works out HRA, tracks TDS, makes rent receipts and a year-end zip', async ({ page }) => {
  await page.goto('/tax-folder');
  await page.getByLabel('Basic + DA a year').fill('600000');
  await page.getByLabel('HRA received a year').fill('300000');
  await page.getByLabel('Rent paid a year').fill('200000');
  await expect(page.getByText(/Tax-free HRA: .*1,40,000/)).toBeVisible();
  await page.getByLabel('TDS payer').fill('Bank');
  await page.getByLabel('Deducted', { exact: true }).fill('1000');
  await page.getByLabel('Shown in 26AS').fill('600');
  await page.getByRole('button', { name: 'Add TDS' }).click();
  await expect(page.getByText(/To follow up: Bank .*400 missing/)).toBeVisible();
  await page.getByLabel('Tenant name').fill('Asha');
  await page.getByLabel('Landlord name').fill('Ravi');
  await page.getByLabel('Rent a month').fill('15000');
  await page.getByLabel('Receipts from month').fill('2026-04');
  await page.getByLabel('Receipts to month').fill('2026-06');
  await page.getByRole('button', { name: 'Make receipts' }).click();
  await expect(page.getByText('3 receipts ready.')).toBeVisible();
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download year-end pack/ }).click();
  expect((await dl).suggestedFilename()).toMatch(/^finlight-year-end-.*\.zip$/);
});

test('holdings and debts show mix, rebalancing, payoff plans and money lent', async ({ page }) => {
  await page.goto('/holdings');
  await page.getByLabel('Holding name').fill('Index fund');
  await page.getByLabel(/How many/).fill('100');
  await page.getByLabel('Price paid each').fill('100');
  await page.getByLabel('Price now each').fill('120');
  await page.getByRole('button', { name: 'Add holding' }).click();
  await expect(page.getByText('+20%')).toBeVisible();
  await page.getByLabel('Mutual funds %').fill('60');
  await page.getByLabel('Shares %').fill('40');
  await expect(page.getByText(/Shares: add .*4,?800/)).toBeVisible();
  await page.getByRole('tab', { name: 'What I owe' }).click();
  await page.getByLabel('Debt name').fill('Card');
  await page.getByLabel('Debt kind').selectOption('card');
  await page.getByLabel('Owed now').fill('50000');
  await page.getByLabel('Interest a year, %').fill('36');
  await page.getByLabel(/Monthly payment/).fill('5000');
  await page.getByRole('button', { name: 'Add debt' }).click();
  await expect(page.getByText(/debt-free by/).first()).toBeVisible();
  await page.getByRole('button', { name: 'Prepay or refinance Card' }).click();
  await page.getByLabel('Pay a lump sum now').fill('10000');
  await expect(page.getByText(/months sooner and saves about/)).toBeVisible();
  await page.getByRole('tab', { name: 'Lent and borrowed' }).click();
  await page.getByLabel('Lent to').fill('Ravi');
  await page.getByLabel('Amount', { exact: true }).fill('500');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Record money back from Ravi' }).click();
  await page.getByLabel('Amount back from Ravi').fill('200');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/Ravi: .*300 left of/)).toBeVisible();
});

test('household keeps kids jars, grocery prices, staff pay, medicines and gifts', async ({ page }) => {
  await page.goto('/household');
  await page.getByLabel('Member name').fill('Riya');
  await page.getByLabel('Member role').selectOption('child');
  await page.getByRole('button', { name: 'Add member' }).click();
  await page.getByRole('button', { name: "Add to Riya's jar" }).click();
  await page.getByLabel('Jar amount for Riya').fill('100');
  await page.getByLabel('Jar reason').fill('Chore: dishes');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/Chores this month: .*100/)).toBeVisible();
  await page.getByRole('tab', { name: 'Home' }).click();
  for (const [shop, price] of [['A', '400'], ['B', '380']]) {
    await page.getByLabel('Grocery item').fill('Rice 5kg');
    await page.getByLabel('Shop', { exact: true }).fill(shop);
    await page.getByLabel('Grocery price').fill(price);
    await page.getByRole('button', { name: 'Save price' }).click();
  }
  await expect(page.getByText(/Cheapest: B at .*380/)).toBeVisible();
  await page.getByLabel('Staff name').fill('Lata');
  await page.getByLabel('Monthly salary').fill('8000');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Give an advance to Lata' }).click();
  await page.getByLabel('Advance for Lata').fill('2000');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/Pay due .*6,?000/)).toBeVisible();
  await page.getByRole('tab', { name: 'Care, school and car' }).click();
  await page.getByLabel('Medicine name').fill('BP tablet');
  await page.getByLabel('Tablets a day').fill('2');
  await page.getByLabel('Tablets in stock now').fill('8');
  await page.getByRole('button', { name: 'Add medicine' }).click();
  await expect(page.getByText(/BP tablet — 4 days left/)).toBeVisible();
  await page.getByRole('tab', { name: 'Events and gifts' }).click();
  await page.getByLabel('Gift person').fill('Meena');
  await page.getByLabel('Amount or value').fill('2000');
  await page.getByRole('button', { name: 'Add gift' }).click();
  await expect(page.getByText(/Meena: gave .*2,?000, received/)).toBeVisible();
});

test('money log reports show a year in review, comparisons, a date range and a cash forecast', async ({ page }) => {
  const now = new Date(), ym = now.toISOString().slice(0, 7), prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 10)).toISOString().slice(0, 10);
  await page.goto('/');
  await page.evaluate(([ym, prev]) => localStorage.setItem('fis.ledger.txns', JSON.stringify([
    { id: '1', date: `${ym}-01`, kind: 'in', amount: 50000, category: 'Salary', note: 'Pay' },
    { id: '2', date: `${ym}-02`, kind: 'out', amount: 3000, category: 'Food', note: 'Big Bazaar #home' },
    { id: '3', date: prev, kind: 'out', amount: 1000, category: 'Food', note: 'Big Bazaar' },
  ])), [ym, prev]);
  await page.goto('/review');
  await expect(page.getByText(/Your favourite place was “big bazaar”/)).toBeVisible();
  await page.getByRole('tab', { name: 'Compare' }).click();
  await expect(page.getByRole('table', { name: 'Comparison by category' }).getByRole('row', { name: /Food/ })).toContainText('+200%');
  await page.getByRole('tab', { name: 'Any dates' }).click();
  await page.getByLabel('Breakdown by').selectOption('tags');
  await expect(page.getByRole('cell', { name: '#home', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Looking ahead' }).click();
  await page.getByLabel('Money in the bank today').fill('5000');
  await expect(page.getByText(/Lowest point:/)).toBeVisible();
});

test('today shows alerts from the household page and lets you turn a kind off', async ({ page }) => {
  const d = new Date().toISOString().slice(0, 10);
  await page.goto('/');
  await page.evaluate((d) => localStorage.setItem('fis.household.meds', JSON.stringify([{ id: 'm', person: 'Dad', name: 'BP tablet', perDay: 2, stock: 4, counted: d, times: '' }])), d);
  await page.goto('/today');
  await expect(page.getByText(/Dad's BP tablet: 2 days of tablets left/)).toBeVisible();
  await page.getByText('Alert settings').click();
  await page.getByLabel('Household (medicines, fees, warranties)', { exact: true }).uncheck();
  await expect(page.getByText(/BP tablet: 2 days/)).toHaveCount(0);
});

test('all pages lists everything and hides a page from the menu', async ({ page }) => {
  await page.goto('/sitemap');
  const inMenu = page.locator('.nav').getByRole('link', { name: 'Household' });
  const group = page.locator('.nav').getByRole('button', { name: 'Personal', exact: true });
  await group.click();
  await expect(inMenu).toHaveCount(1);
  await page.getByLabel('Hide Household from the menu').click();
  await expect(page.getByText(/1 page is hidden from the menu/)).toBeVisible();
  await page.goto('/');
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(inMenu).toHaveCount(0);
  await page.goto('/sitemap');
  await page.getByRole('button', { name: 'Show all in the menu' }).click();
});

test('my data page checks health and warns about card numbers in notes', async ({ page }) => {
  await page.goto('/money-log');
  await page.getByLabel('Note', { exact: true }).fill('card 4111 1111 1111 1111');
  await expect(page.getByText(/looks like a card number/)).toBeVisible();
  await page.evaluate(() => localStorage.setItem('fis.ledger.txns', JSON.stringify([{ id: '1', date: 'bad', kind: 'out', amount: 5, category: 'Food', note: '' }])));
  await page.goto('/device-data');
  await page.getByRole('button', { name: 'Run a health check' }).click();
  await expect(page.getByText(/1 entry cannot be used/)).toBeVisible();
  await page.getByRole('button', { name: 'Remove the unusable entries' }).click();
  await expect(page.getByText(/Removed 1 unusable entries/)).toBeVisible();
});

test('shop book tracks sales, the cash drawer, credit book and supplier bills', async ({ page }) => {
  await page.goto('/shop');
  await page.getByLabel('Shop name').fill('Raj Stores');
  await page.getByLabel('Cash sales').fill('3000');
  await page.getByLabel('UPI sales').fill('1000');
  await page.getByRole('button', { name: 'Save the day' }).click();
  await page.getByLabel('Opening float').fill('500');
  await page.getByLabel('Cash counted in drawer').fill('3400');
  await expect(page.getByText(/The drawer is short by .*100/)).toBeVisible();
  await page.getByRole('tab', { name: 'Credit book' }).click();
  await page.getByLabel('Credit customer').fill('Ravi');
  await page.getByLabel('Credit amount').fill('300');
  await page.getByRole('button', { name: 'Save entry' }).click();
  await expect(page.getByText(/Ravi owes .*300/)).toBeVisible();
  await page.getByRole('tab', { name: 'Supplier bills' }).click();
  await page.getByLabel('Supplier name').fill('Agro Co');
  await page.getByLabel('Bill amount').fill('2000');
  await page.getByRole('button', { name: 'Add bill' }).click();
  await page.getByLabel('Paid to Agro Co').fill('500');
  await page.getByRole('button', { name: 'Save payment to Agro Co' }).click();
  await expect(page.getByRole('table', { name: 'Supplier bills' })).toContainText('1,500');
});

test('money habits keeps a wishlist wait, hours of work and a monthly review', async ({ page }) => {
  await page.goto('/habits');
  await page.getByLabel('Wish name').fill('Shoes');
  await page.getByLabel('Price', { exact: true }).first().fill('3000');
  await page.getByRole('button', { name: 'Add to wishlist' }).click();
  await expect(page.getByText(/30 days left to wait/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'I bought Shoes' })).toBeDisabled();
  await page.getByLabel('Take-home pay a month').fill('40000');
  await page.getByLabel('Price to check').fill('3000');
  await expect(page.getByText(/about 12 hours of work/)).toBeVisible();
  await page.getByLabel('Review question 1').fill('Lunch with friends');
  await page.getByLabel('Review question 2').fill('Impulse buys');
  await page.getByLabel('Review question 3').fill('None');
  await expect(page.getByText('Done', { exact: true })).toBeVisible();
});

test('money lessons answers a question offline and shows lessons from your figures', async ({ page }) => {
  const ym = new Date().toISOString().slice(0, 7);
  await page.goto('/');
  await page.evaluate((ym) => localStorage.setItem('fis.ledger.txns', JSON.stringify([
    { id: '1', date: `${ym}-01`, kind: 'in', amount: 50000, category: 'Salary', note: 'Pay' },
    { id: '2', date: `${ym}-02`, kind: 'out', amount: 48000, category: 'Rent', note: 'Rent' },
  ])), ym);
  await page.goto('/lessons');
  await expect(page.getByText(/You kept 4% of your income/)).toBeVisible();
  await page.getByLabel('Search lessons').fill('upi pin');
  await expect(page.getByText(/You never need a PIN or OTP to receive money/)).toBeVisible();
  await page.getByRole('tab', { name: '30-day challenge' }).click();
  await page.getByLabel(/^Day 1:/).check();
  await expect(page.getByText(/1 of 30 done/)).toBeVisible();
});

test('about page lists what the app does not do', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByText(/does not connect to your bank/)).toBeVisible();
  await expect(page.getByText(/Known issues/)).toBeVisible();
});

test('money log quick add reads a typed sentence and a pasted list', async ({ page }) => {
  await page.goto('/money-log');
  await page.getByLabel('Quick sentence').fill('tea 20 yesterday');
  await expect(page.getByText(/Money out · .*20\.00/)).toBeVisible();
  await page.getByRole('button', { name: 'Add this entry' }).click();
  await expect(page.getByText(/Added .*20\.00 to/)).toBeVisible();
  await page.getByText('Paste many lines').click();
  await page.getByLabel('Paste many entries').fill('rent 12000\nnonsense\nsalary 50k');
  await expect(page.getByText(/2 lines read, 1 could not be read \(line 2\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Add all readable lines' }).click();
  await expect(page.getByText(/Added 2 entries; 1 lines could not be read/)).toBeVisible();
  await page.getByText('Calculator for an amount').click();
  await page.getByLabel('Sum', { exact: true }).fill('250+80*2');
  await expect(page.getByText(/410\.00 — four hundred ten rupees/)).toBeVisible();
});

test('everyday calculators and life events work', async ({ page }) => {
  await page.goto('/calcs');
  await expect(page.getByText('Your lowest balance in the next 30 days').or(page.getByRole('tab', { name: 'Plan and what if' }))).toBeVisible();
  await page.getByRole('tab', { name: 'Shopping and splitting' }).click();
  await expect(page.getByText(/Each pays/)).toBeVisible();
  await page.getByRole('tab', { name: 'Plan and what if' }).click();
  await expect(page.getByText(/Runway/).first()).toBeVisible();
  await page.goto('/life');
  await page.getByLabel('Life event', { exact: true }).selectOption('wedding');
  await page.getByLabel('Agree a total with the family.').check();
  await expect(page.getByText('1 of 6 steps')).toBeVisible();
  await page.getByRole('tab', { name: 'Help and questions' }).click();
  await page.getByLabel('Search help').fill('new phone');
  await expect(page.getByText('How do I move to a new phone or computer?')).toBeVisible();
});

test('display choices apply at once and survive a reload', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Dyslexia-friendly font and spacing').check();
  await page.getByLabel('Sepia (warm paper) colours').check();
  await expect(page.locator('html')).toHaveAttribute('data-dyslexia', 'on');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-sepia', 'on');
  await page.getByRole('button', { name: 'Reset display choices' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-dyslexia', 'off');
});

test('a bank file with odd headers is mapped, previewed, imported and undone', async ({ page }) => {
  await page.goto('/money-log');
  await page.getByRole('tab', { name: 'Import and export' }).click();
  await page.getByLabel('Bank file to map').setInputFiles({ name: 'odd.csv', mimeType: 'text/csv', buffer: Buffer.from('Txn Date,Narration,Withdrawal Amt.,Deposit Amt.\n05/03/2026,UPI-SWIGGY,450.00,\n06/03/2026,SALARY,,50000.00\n') });
  await expect(page.getByText(/2 would be added/)).toBeVisible();
  await page.getByRole('button', { name: 'Import this file' }).click();
  await expect(page.getByText(/Added 2 entries/)).toBeVisible();
  await page.getByRole('button', { name: /Undo the last import \(2 entries\)/ }).click();
  await expect(page.getByText('Took back 2 entries.')).toBeVisible();
});

test('shared costs settle with the fewest payments and the menu can be shortened', async ({ page }) => {
  await page.goto('/household');
  await page.getByRole('tab', { name: 'Shared costs and papers' }).click();
  await page.getByLabel('People sharing costs').fill('Asha, Ben');
  await page.getByLabel('Shared cost description').fill('Groceries');
  await page.getByLabel('Shared cost amount').fill('1000');
  await page.getByRole('button', { name: 'Add cost' }).click();
  await expect(page.getByText(/Ben pays Asha/)).toBeVisible();
  await page.goto('/sitemap');
  await page.getByRole('radio', { name: /^Student or first job/ }).check();
  await expect(page.getByText(/pages? (is|are) hidden from the menu/)).toBeVisible();
  await page.getByRole('radio', { name: /^Everything/ }).check();
  await expect(page.getByText(/pages? (is|are) hidden from the menu/)).toHaveCount(0);
});

test('my data lists what is stored and takes a snapshot', async ({ page }) => {
  await page.goto('/device-data');
  await expect(page.getByText(/items, about/)).toBeVisible();
  await page.getByRole('button', { name: 'Take a snapshot now' }).click();
  await expect(page.getByText('Snapshot saved.')).toBeVisible();
});

test('monthly report compares months and writes an income summary', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fis.ledger.txns', JSON.stringify([
      { id: 'a', date: '2026-01-05', kind: 'in', amount: 50000, category: 'Salary', note: 'pay' },
      { id: 'b', date: '2026-01-09', kind: 'out', amount: 20000, category: 'Rent', note: 'rent' },
      { id: 'c', date: '2026-02-05', kind: 'in', amount: 60000, category: 'Salary', note: 'pay' },
      { id: 'd', date: '2026-02-09', kind: 'out', amount: 30000, category: 'Rent', note: 'rent' }]));
    localStorage.setItem('fis.mreport.month', JSON.stringify('2026-02'));
  });
  await page.goto('/monthly-report');
  await expect(page.getByLabel('Income summary text')).toContainText('Average monthly income');
  await page.getByLabel('How exact amounts are').selectOption('hide');
  await expect(page.getByLabel('Income summary text')).toContainText('••••');
  await expect(page.getByText(/Income rose by/)).toBeVisible();
});

test('lent money gets a reminder text and debt to income is banded', async ({ page }) => {
  await page.goto('/borrowing');
  await page.getByRole('tab', { name: 'Lent money, gold loan and more' }).click();
  await page.getByLabel('Person you lent to').fill('Ravi');
  await page.getByLabel('Amount lent').fill('5000');
  await page.getByRole('button', { name: 'Add lent money' }).click();
  await page.getByRole('button', { name: 'Write reminder for Ravi' }).click();
  await expect(page.getByLabel('Reminder text')).toContainText('Ravi');
  await expect(page.getByText('comfortable')).toBeVisible();
});

test('goals page plans a gift and estimates retirement', async ({ page }) => {
  await page.goto('/goals');
  await page.getByLabel('Gift for').fill('Mum');
  await page.getByLabel('Gift budget').fill('6000');
  await page.getByLabel('Gift date').fill(`${new Date().getFullYear() + 1}-12-01`);
  await page.getByRole('button', { name: 'Add gift' }).click();
  await expect(page.getByText(/Mum,/)).toBeVisible();
  await expect(page.getByText('Money needed')).toBeVisible();
});

test('tax folder tracks a notice and holdings shows a risk reading', async ({ page }) => {
  await page.goto('/tax-folder');
  await page.getByLabel('Notice from').fill('Income tax dept');
  await page.getByLabel('Reply by date').fill(`${new Date().getFullYear() + 1}-01-15`);
  await page.getByRole('button', { name: 'Add notice' }).click();
  await expect(page.getByText(/Income tax dept:/)).toBeVisible();
  await page.goto('/holdings');
  await page.getByRole('tab', { name: /plans/i }).click();
  await page.getByLabel('Your age').fill('40');
  await expect(page.getByText('60%').first()).toBeVisible();
  await page.getByLabel('How long before you need this money?').selectOption({ label: 'Under 3 years' });
  await page.getByLabel(/If it fell by a fifth/).selectOption({ label: 'Wait and watch' });
  await page.getByLabel(/6 months of costs/).selectOption({ label: 'Some' });
  await page.getByLabel('How steady is your income?').selectOption({ label: 'Mostly steady' });
  await expect(page.getByText(/does not recommend a product/)).toBeVisible();
});

test('shop more tools track deliveries and keep owner drawings apart', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('tab', { name: 'More shop tools' }).click();
  await page.getByLabel('Delivery customer').fill('Meena');
  await page.getByLabel('Cash to collect').fill('800');
  await page.getByRole('button', { name: 'Add delivery' }).click();
  await expect(page.getByText(/Meena: .*800.*\(out\)/)).toBeVisible();
  await page.getByRole('button', { name: 'Move delivery for Meena on' }).click();
  await expect(page.getByText(/\(delivered\)/)).toBeVisible();
  await page.getByLabel('Owner took out').fill('5000');
  await page.getByRole('button', { name: 'Add drawing' }).click();
  await expect(page.getByText(/took out more than the profit/)).toBeVisible();
});

test('invoice page offers a print-ready document and saves bank details', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fis.invoices.list', JSON.stringify([{ id: 'x', customer: 'Asha', ref: 'INV-1', issued: '2026-06-01', due: '2026-06-15', amount: 1180, payments: [] }]));
  });
  await page.goto('/invoices');
  await page.getByLabel('Bank details').fill('Asha Traders, SBI, IFSC SBIN0000001');
  await page.getByLabel('Document type').selectOption('Proforma invoice');
  await expect(page.getByRole('button', { name: 'Year-end list for the accountant' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Bank details')).toHaveValue(/Asha Traders/);
});

test('text size and vibration choices apply and a problem report is written', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Text size slider').fill('130');
  await expect.poll(() => page.evaluate(() => document.documentElement.style.zoom)).toBe('130%');
  await page.getByLabel('Small vibration when you tap a button (phones that support it)').check();
  await expect(page.locator('html')).toHaveAttribute('data-haptics', 'on');
  await page.getByRole('button', { name: 'Reset display choices' }).click();
  await expect.poll(() => page.evaluate(() => document.documentElement.style.zoom)).toBe('');
  await page.goto('/accessibility');
  await page.getByLabel('Page with the problem').fill('Bills');
  await expect(page.getByLabel('Report text')).toContainText('Page: Bills');
  await page.goto('/life');
  await page.getByRole('tab', { name: 'Help and questions' }).click();
  await expect(page.getByText(/Add to Home Screen/).first()).toBeVisible();
});

test('key pages do not scroll sideways on a 320px phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ['/today', '/money-log', '/shop', '/invoices', '/borrowing', '/goals', '/life']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, `${path} overflows by ${over}px`).toBeLessThanOrEqual(0);
  }
});

test('today shows a tip and my dates; unknown address suggests pages; money log finds and merges', async ({ page }) => {
  await page.goto('/today');
  await expect(page.getByText('Tip for today')).toBeVisible();
  await page.getByLabel('Festival name').fill('Pongal');
  await page.getByLabel('Festival date').fill(new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10));
  await page.getByRole('button', { name: 'Add date' }).click();
  await expect(page.getByText(/Pongal is in 5 days/)).toBeVisible();
  await page.goto('/invoice-reminders');
  await expect(page.getByText('That address does not exist.')).toBeVisible();
  await expect(page.getByText('Did you mean:')).toBeVisible();
  await page.addInitScript(() => localStorage.setItem('fis.ledger.txns', JSON.stringify([
    { id: 'a', date: '2026-12-01', kind: 'out', amount: 200, category: 'Food', note: 'tea' },
    { id: 'b', date: '2026-12-02', kind: 'out', amount: 5000, category: 'Shopping', note: 'shoes' }])));
  await page.goto('/money-log');
  await page.getByLabel('Find words').fill('shoes');
  await expect(page.getByText('1 entry found of 2.')).toBeVisible();
  await page.getByLabel(/Choose shoes/).check();
  await page.getByRole('button', { name: /Set category/ }).click();
  await expect(page.getByText(/Changed 1 to/)).toBeVisible();
  await page.getByRole('button', { name: 'Undo last change' }).click();
  await expect(page.getByText('Undone.')).toBeVisible();
});

test('health check also lists things worth a look without deleting them', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('fis.shop.items', JSON.stringify([{ id: 'a', name: 'Rice', unit: 'kg', qty: -1, reorderAt: 1, cost: 1, price: 2 }])));
  await page.goto('/device-data');
  await page.getByRole('button', { name: 'Run a health check' }).click();
  await expect(page.getByText('1 stock item is below zero.')).toBeVisible();
});

test('money log cards stay in step and a deleted entry can be put back later', async ({ page }) => {
  await page.goto('/money-log');
  await page.evaluate(() => localStorage.setItem('fis.ledger.txns', JSON.stringify([
    { id: 'a', date: new Date().toISOString().slice(0, 10), kind: 'out', amount: 200, category: 'Food', note: 'masala tea' },
    { id: 'b', date: new Date().toISOString().slice(0, 10), kind: 'out', amount: 900, category: 'Travel', note: 'bus pass' }])));
  await page.reload();
  page.on('dialog', (d) => d.accept());
  await page.getByLabel('Find words').fill('masala');
  await page.getByLabel(/Choose masala tea/).check();
  await page.getByRole('button', { name: 'Delete (1)' }).click();
  await expect(page.getByRole('button', { name: /Put back masala tea/ })).toBeVisible();
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem('fis.ledger.txns') ?? '[]').map((t: { id: string }) => t.id));
  expect(kept).toEqual(['b']);
  await page.reload();
  await page.getByRole('button', { name: /Put back masala tea/ }).click();
  await page.getByLabel('Find words').fill('masala');
  await expect(page.getByText('1 entry found of 2.')).toBeVisible();
});

test('month report has a close-the-month checklist that checks itself and saves ticks', async ({ page }) => {
  const day = new Date().toISOString().slice(0, 10);
  await page.addInitScript((d) => localStorage.setItem('fis.ledger.txns', JSON.stringify([
    { id: 'a', date: d, kind: 'in', amount: 5000, category: 'Other', note: 'pay' },
    { id: 'b', date: d, kind: 'out', amount: 200, category: 'Food', note: 'tea' }])), day);
  await page.goto('/monthly-report');
  await expect(page.getByText('Close the month')).toBeVisible();
  await expect(page.getByText('1 entry is in Other.')).toBeVisible();
  await page.getByLabel('Account balances match the bank').check();
  await page.getByLabel('One line about this month').fill('steady');
  await page.reload();
  await expect(page.getByLabel('Account balances match the bank')).toBeChecked();
  await expect(page.getByLabel('One line about this month')).toHaveValue('steady');
});

test('bills page plans the next 90 days and warns when money runs short', async ({ page }) => {
  const soon = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
  await page.addInitScript((d) => localStorage.setItem('fis.bills.list', JSON.stringify([{ id: 'r', name: 'Rent', amount: 20000, freq: 'monthly', due: d, autopay: false }])), soon);
  await page.goto('/bills');
  await expect(page.getByText('Next 90 days')).toBeVisible();
  await page.getByLabel('Money available now').fill('5000');
  await expect(page.getByText('Money runs short')).toBeVisible();
  await page.getByLabel('Money available now').fill('900000');
  await expect(page.getByText(/Your money covers every payment/)).toBeVisible();
});

test('household keeps a where-things-are list and refuses passwords', async ({ page }) => {
  await page.goto('/household');
  await page.getByLabel('What it is').fill('Will');
  await page.getByLabel('Where to find it').fill('password: hunter22');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.getByText(/looks like a password/)).toBeVisible();
  await page.getByLabel('Where to find it').fill('Locker at the bank');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  await page.reload();
  await expect(page.getByText('Will: Locker at the bank')).toBeVisible();
});

test('household trip budget adds up tagged spending and gives a daily limit', async ({ page }) => {
  const d = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  await page.addInitScript(([a, b]) => localStorage.setItem('fis.ledger.txns', JSON.stringify([
    { id: 'a', date: a, kind: 'out', amount: 1000, category: 'Fun', note: 'beach #goa' },
    { id: 'b', date: b, kind: 'out', amount: 400, category: 'Food', note: 'lunch' }])), [d(0), d(0)]);
  await page.goto('/household');
  await page.getByLabel('Trip name').fill('Goa');
  await page.getByLabel('Trip first day').fill(d(-1));
  await page.getByLabel('Trip last day').fill(d(3));
  await page.getByLabel('Trip budget').fill('9000');
  await page.getByRole('button', { name: 'Add trip' }).click();
  await expect(page.getByText(/Spent .*1,000 of .*9,000/)).toBeVisible();
  await expect(page.getByText(/Today's limit is/)).toBeVisible();
});

test('budget page keeps cash envelopes and warns when one runs low', async ({ page }) => {
  await page.goto('/budget-vs-actual');
  await page.getByLabel('Envelope name').fill('Groceries');
  await page.getByLabel('Amount each month').fill('1000');
  await page.getByRole('button', { name: 'Add envelope' }).click();
  await page.getByLabel('Amount for Groceries').fill('850');
  await page.getByRole('button', { name: 'Spend from Groceries' }).click();
  await expect(page.getByText(/Running low/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/850 spent of/)).toBeVisible();
});
