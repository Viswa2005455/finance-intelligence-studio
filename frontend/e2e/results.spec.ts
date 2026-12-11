import { expect, test, type Page } from '@playwright/test';
import { AUTH_FILE } from './global-setup';

// Bottom Line (all results in one place), tax around the world, the lender view from the profile, reading a photo of
// a statement, and translating the detailed text on this device.
test.use({ storageState: AUTH_FILE });

const STATEMENT = [
  'Item,FY2024,FY2025',
  'Revenue,5000,5600', 'Cost of goods sold,3100,3400', 'Operating income,620,700', 'Interest expense,95,90', 'Net income,390,450',
  'Total assets,6200,6700', 'Current assets,2100,2300', 'Current liabilities,1300,1350', 'Total equity,2900,3250', 'Total debt,1600,1500',
  'Receivables,800,900', 'Inventory,700,720', 'Cash from operations,520,610',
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
  await expect(page.getByRole('cell', { name: /350/ })).toBeVisible();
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
