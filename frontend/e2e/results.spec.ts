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
