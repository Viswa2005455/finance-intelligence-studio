import { expect, test } from '@playwright/test';
import { AUTH_FILE } from './global-setup';

test.use({ storageState: AUTH_FILE });

// The tests share one account, and uploaded files and saved companies change what the Overview shows. Start every test from a clean account.
test.beforeEach(async ({ request }) => {
  const list = await (await request.get('/api/uploads')).json();
  for (const u of list.uploads ?? []) await request.delete(`/api/uploads/${u.id}`);
  const saved = await (await request.get('/api/saved')).json();
  for (const i of saved.items ?? []) await request.delete(`/api/saved/${i.id}`);
});

test('a new account sees the first-run checklist', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Get started' })).toBeVisible();
  await expect(page.getByText(/Get started: \d of 3 done/)).toBeVisible();
});

test('Ctrl+K jumps to a page and the page opens with a plain-English reading', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search pages' }).fill('npv');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/investment/);
  await expect(page.getByText('In plain English')).toBeVisible();
  await expect(page.getByText('adds value at your required return')).toBeVisible();
});

test('DCF explains itself and its chart can be saved as a picture', async ({ page }) => {
  await page.goto('/dcf');
  await expect(page.getByText('In plain English')).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download FCFF by year as a picture/ }).first().click();
  expect((await download).suggestedFilename()).toBe('fcff-by-year.png');
});

test('ratios open with an overall reading and each ratio explains itself', async ({ page }) => {
  await page.goto('/ratios');
  await expect(page.getByRole('heading', { name: 'Overall reading' })).toBeVisible();
  await expect(page.getByText('Typical range').filter({ visible: true }).first()).toBeVisible();
});

test('budgeting shows the results before the setup', async ({ page }) => {
  await page.goto('/budgeting');
  const results = await page.getByText('Budgeted revenue').boundingBox();
  const setup = await page.getByText('Budget setup').boundingBox();
  expect(results && setup && results.y < setup.y).toBe(true);
});

test('messy files are read, with decimal commas fixed and the sources shown', async ({ page }) => {
  await page.goto('/upload');
  await page.locator('input[type=file]').setInputFiles([
    { name: 'eu-report.csv', mimeType: 'text/csv', buffer: Buffer.from('Posten;2024;2025\nUmsatz;11000,50;12480,75\nGewinn;1150,25;1380,10\n') },
    { name: 'summary.txt', mimeType: 'text/plain', buffer: Buffer.from('Revenue in FY24 was 11,000 and in FY25 it was 12,480.\nNet profit in FY24 was 1,150 and in FY25 it was 1,380.\n') },
    { name: 'export.dat', mimeType: 'application/octet-stream', buffer: Buffer.from('Item,2024,2025\nRevenue,11000,12480\nCOGS,7260,8360\n') },
  ]);
  await expect(page.getByText('eu-report.csv').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('summary.txt').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('export.dat').filter({ visible: true }).first()).toBeVisible();

  await page.getByRole('button', { name: /eu-report\.csv/ }).first().click();
  await expect(page.getByText(/use a decimal comma/).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('11,000.50').filter({ visible: true }).first()).toBeVisible();

  await page.getByRole('button', { name: /summary\.txt/ }).first().click();
  await expect(page.getByText('Revenue').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('Revenue: change FY24 → FY25')).toBeVisible();  // numbers from sentences reach the calculation engines

  await page.getByRole('button', { name: /export\.dat/ }).first().click();
  await expect(page.getByText('Delimited data file').filter({ visible: true }).first()).toBeVisible();
});

test('a program is refused with a clear reason', async ({ page }) => {
  await page.goto('/upload');
  await page.locator('input[type=file]').setInputFiles({ name: 'run.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') });
  await expect(page.getByText(/never accepted/)).toBeVisible();
});

test('keyboard shortcuts: g then d opens the DCF, ? shows the list', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible();
  await page.waitForLoadState('networkidle'); // the page finishes its first render before anyone could type
  await page.keyboard.press('g');
  await page.keyboard.press('d');
  await expect(page).toHaveURL(/\/dcf/);
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog').getByText('Keyboard shortcuts')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the palette also finds actions and files', async ({ page }) => {
  await page.goto('/upload');
  await page.locator('input[type=file]').setInputFiles({ name: 'palette-find-me.csv', mimeType: 'text/csv', buffer: Buffer.from('Item,2024,2025\nRevenue,1,2\n') });
  await expect(page.getByRole('button', { name: /palette-find-me\.csv/ }).first()).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search pages' }).fill('palette-find');
  await expect(page.getByRole('option', { name: /palette-find-me\.csv/ }).first()).toBeVisible();
  await page.getByRole('combobox', { name: 'Search pages' }).fill('dark mode');
  await expect(page.getByRole('option', { name: /Switch to (dark|light) mode/ })).toBeVisible();
});

test('ratios show the DuPont breakdown of return on equity', async ({ page }) => {
  await page.goto('/ratios');
  await expect(page.getByRole('heading', { name: 'What drives return on equity' })).toBeVisible();
  await expect(page.getByText('equity multiplier').filter({ visible: true }).first()).toBeVisible();
});

test('short forms such as 2L are understood in number boxes', async ({ page }) => {
  await page.goto('/investment');
  await page.getByLabel('Initial investment (t = 0)').fill('2L');
  await expect(page.getByText('does not earn your required return')).toBeVisible();
});

test('an upload with a unit slip is flagged', async ({ page }) => {
  await page.goto('/upload');
  await page.locator('input[type=file]').setInputFiles({ name: 'unit-slip.csv', mimeType: 'text/csv', buffer: Buffer.from('Item,FY2023,FY2024,FY2025\nRevenue,1000,1100,1210000\nNet income,90,100,120\n') });
  await expect(page.getByText(/look unusual/)).toBeVisible();
  await expect(page.getByText(/factor of 500 or more in FY2025/)).toBeVisible();
});

test('a file dropped anywhere is analysed', async ({ page }) => {
  await page.goto('/ratios');
  await expect(page.getByRole('heading', { name: 'Overall reading' })).toBeVisible();
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['Item,2024,2025\nRevenue,11000,12480\n'], 'dropped-anywhere.csv', { type: 'text/csv' }));
    for (const type of ['dragenter', 'dragover', 'drop']) window.dispatchEvent(new DragEvent(type, { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await expect(page).toHaveURL(/\/upload\?file=/);
  await expect(page.getByText('dropped-anywhere.csv').filter({ visible: true }).first()).toBeVisible();
});

test('the 3D scene is the default background and can be made plain in Settings', async ({ page }) => {
  await page.goto('/settings');
  await expect(page.locator('html')).toHaveAttribute('data-backdrop', 'scene');
  await expect(page.locator('.app-bg .solid').first()).toBeAttached(); // the 3D pieces are there
  await page.getByRole('tab', { name: 'Plain' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-backdrop', 'off');
  await page.getByRole('tab', { name: '3D scene' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-backdrop', 'scene');
});

test('scenarios open with a plain-English reading', async ({ page }) => {
  await page.goto('/scenarios');
  await expect(page.getByRole('heading', { name: 'In plain English' })).toBeVisible();
});

test('the cash budget opens with a plain-English reading', async ({ page }) => {
  await page.goto('/cash-flow');
  await page.getByRole('tab', { name: 'Cash budget & runway' }).click();
  await expect(page.getByRole('heading', { name: 'In plain English' })).toBeVisible();
});

test('a template fills the DCF with a worked example', async ({ page }) => {
  await page.goto('/dcf');
  await page.getByLabel('Start from a template').selectOption({ label: 'Start-up moving to profit' });
  await expect(page.getByText('These are illustrative starting numbers')).toBeVisible();
  await expect(page.getByText('In plain English').filter({ visible: true }).first()).toBeVisible();
});

test('the sample company gives a full dashboard in one click', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Try it with a sample company' }).click();
  await expect(page.getByText('Your data').first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('select option', { hasText: 'Sample Co (fictional company)' })).toHaveCount(1);  // the company picker lists it
  await expect(page.getByText('Revenue (FY2025)')).toBeVisible();
  // clean up so other tests keep a new-account Overview
  const items = await (await page.request.get('/api/saved?kind=statements')).json();
  for (const i of items.items) await page.request.delete(`/api/saved/${i.id}`);
});

test('the month-end close checklist can be ticked, saved and reopened', async ({ page }) => {
  await page.goto('/close');
  await expect(page.getByRole('heading', { name: 'Month-end close' })).toBeVisible();
  await page.getByRole('checkbox', { name: /Done: Reconcile every bank/ }).check();
  await expect(page.getByText(/1 of \d+ done/).filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByLabel('Name').fill('E2E close');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved "E2E close"')).toBeVisible();
  const items = await (await page.request.get('/api/saved?kind=checklist')).json();
  for (const i of items.items) await page.request.delete(`/api/saved/${i.id}`);
});

test('feedback can be sent from any page', async ({ page }) => {
  await page.goto('/ratios');
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await page.getByLabel('Your note').fill('E2E: this is a test note');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByText('your note was sent')).toBeVisible();
});

test('the first Tab stop skips the menu and lands in the page', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('the compliance calendar lists dates, marks one filed and adds GST on request', async ({ page }) => {
  await page.goto('/calendar');
  await expect(page.getByRole('heading', { name: 'Compliance calendar' })).toBeVisible();
  const list = page.getByRole('list', { name: 'Compliance dates' });
  await expect(list.getByText('Last date to revise a return')).toBeVisible();
  await expect(list.getByText('GSTR-3B due')).toHaveCount(0);
  await list.getByRole('button', { name: 'Mark filed' }).last().click();
  await expect(list.getByRole('button', { name: 'Undo' })).toHaveCount(1);
  await page.getByLabel('Registered for GST?').selectOption('regular');
  await expect(list.getByText('GSTR-3B due').filter({ visible: true }).first()).toBeVisible();
});

test('show-me-how opens the working behind a figure', async ({ page }) => {
  await page.goto('/investment');
  await page.getByRole('button', { name: 'Show how Net present value is calculated' }).click();
  await expect(page.getByText('divided by (1 +')).toBeVisible();
});

test('the ratio readings can be judged against an industry', async ({ page }) => {
  await page.goto('/ratios');
  await expect(page.getByRole('heading', { name: 'Industry' })).toBeVisible();
  await page.getByLabel('Compare against').selectOption('utilities');
  await expect(page.getByLabel('Compare against')).toHaveValue('utilities');
});

test('the cash budget can charge interest and repay the loan', async ({ page }) => {
  await page.goto('/cash-flow');
  await page.getByRole('tab', { name: 'Cash budget & runway' }).click();
  await page.getByLabel('Interest on financing (% a year)').fill('12');
  await page.getByLabel('Repay financing from spare cash').check();
  await expect(page.getByText('Interest paid').filter({ visible: true }).first()).toBeVisible();
});

test('the DCF can step back and forward through changes', async ({ page }) => {
  await page.goto('/dcf');
  const undo = page.getByRole('button', { name: 'Undo the last change' });
  const redo = page.getByRole('button', { name: 'Redo the change you undid' });
  await expect(undo).toBeDisabled();
  const picker = page.getByLabel('Start from a template');
  const names = await picker.locator('option').allTextContents();
  await picker.selectOption({ index: 1 });
  await expect(page.getByText('Your assumptions')).toBeVisible();
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(page.getByText('Example assumptions')).toBeVisible();
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(page.getByText('Your assumptions')).toBeVisible();
  expect(names.length).toBeGreaterThan(1);
});

test('text size and high contrast apply at once and saved models export to Excel', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('tab', { name: 'Large', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-textsize', 'large');
  await page.getByLabel(/High contrast/).check();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  await page.getByRole('tab', { name: 'Normal', exact: true }).first().click();
  await page.getByLabel(/High contrast/).uncheck();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export saved models (Excel)' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);
  await expect(page.getByRole('heading', { name: 'Recent activity' })).toBeVisible();
});

test('the calculators answer, check a GSTIN and age receivables', async ({ page }) => {
  await page.goto('/calculators');
  await expect(page.getByRole('heading', { name: 'Calculators' })).toBeVisible();
  await expect(page.getByText('Monthly instalment').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByText('Interest saved').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'GSTIN check' }).click();
  await expect(page.getByText('This number is well formed')).toBeVisible();
  await page.getByLabel('GSTIN', { exact: true }).fill('27AAPFU0939F1ZX');
  await expect(page.getByText('should be V')).toBeVisible();
  await page.getByRole('tab', { name: 'Break-even' }).click();
  await expect(page.getByText('Break-even units')).toBeVisible();
  await page.getByRole('tab', { name: 'Receivables ageing' }).click();
  await expect(page.getByText('Chase in this order')).toBeVisible();
});

test('a page can be pinned to the top of the menu', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('button', { name: /^Pin/ }).click();
  await expect(page.locator('.nav').getByText('Pinned', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Unpin/ }).click();
  await expect(page.getByText('Pinned', { exact: true })).toHaveCount(0);
});

test('a saved model shows what changed between versions', async ({ page }) => {
  const made = await page.request.post('/api/saved', { data: { kind: 'dcf', name: 'E2E diff', data: { wacc: 0.11 } } });
  const item = await made.json();
  await page.request.put(`/api/saved/${item.id}`, { data: { data: { wacc: 0.09 }, note: 'lower wacc' } });
  await page.goto('/dcf');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page.getByRole('button', { name: 'Versions' }).first().click();
  await page.getByRole('button', { name: 'What changed' }).click();
  await expect(page.getByRole('list', { name: 'Changes in version 2' })).toContainText('0.11 to 0.09');
});

test('more calculators: loans, lease, differ and the break-even chart', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('tab', { name: 'Compare two loans' }).click();
  await expect(page.getByText('Total cost of borrowing').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Lease or buy' }).click();
  await expect(page.getByText('Cost of buying')).toBeVisible();
  await page.getByRole('tab', { name: 'Customer concentration' }).click();
  await expect(page.getByText('Heavily dependent on a few customers')).toBeVisible();
  await page.getByRole('tab', { name: 'Why does my number differ?' }).click();
  await expect(page.getByText('Mid-year discounting').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Break-even' }).click();
  await expect(page.getByRole('img', { name: /cross at/ })).toBeVisible();
});

test('calculator inputs are remembered', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('tab', { name: 'Break-even' }).click();
  await page.getByLabel('Selling price per unit').fill('150');
  await page.getByLabel('Selling price per unit').blur();
  await page.reload();
  await expect(page.getByLabel('Selling price per unit')).toHaveValue('150');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Reset all to examples' }).click();
  await page.getByRole('tab', { name: 'Break-even' }).click();
  await expect(page.getByLabel('Selling price per unit')).toHaveValue('100');
});

test('the glossary searches and the self-check agrees with the textbook', async ({ page }) => {
  await page.goto('/glossary');
  await page.getByLabel('Search terms').fill('wacc');
  await expect(page.getByText('Weighted average cost of capital').filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /See it in DCF Valuation/ })).toBeVisible();
  await page.goto('/self-check');
  await page.getByRole('button', { name: 'Run the checks' }).click();
  await expect(page.getByText('10 of 10 agree')).toBeVisible();
});

test('a pinned page is still pinned after a reload', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('button', { name: /^Pin/ }).click();
  await page.reload();
  await expect(page.locator('.nav').getByText('Pinned', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Unpin/ }).click();
});

test('the advisory toolkit works out DSCR, valuation, unit economics and a bank reconciliation', async ({ page }) => {
  await page.goto('/advisory');
  await expect(page.getByRole('heading', { name: 'Advisory Toolkit' })).toBeVisible();
  await expect(page.getByText('Average DSCR')).toBeVisible();
  await page.getByRole('tab', { name: 'Working-capital limit' }).click();
  await expect(page.getByText('Second method of lending').filter({ visible: true }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Startup valuation' }).click();
  await expect(page.getByText('Post-money value')).toBeVisible();
  await page.getByRole('tab', { name: 'Cap table' }).click();
  await expect(page.getByText('After Seed')).toBeVisible();
  await page.getByRole('tab', { name: 'Unit economics' }).click();
  await expect(page.getByText('Lifetime value', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Currency exposure' }).click();
  await expect(page.getByText('If the rupee weakens')).toBeVisible();
  await page.getByRole('tab', { name: 'Bank reconciliation' }).click();
  await expect(page.getByRole('cell', { name: 'Bank charges' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Deposit not yet credited' })).toBeVisible();
});

test('the overview asks your role once and shows matching starting points', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('fis.role'));
  await page.reload();
  await page.getByRole('button', { name: 'Founder or business owner' }).click();
  await expect(page.getByText('Picked for you: Founder or business owner')).toBeVisible();
  await expect(page.getByRole('link', { name: /Startup valuation/ })).toBeVisible();
  await page.getByRole('button', { name: 'Change' }).click();
  await expect(page.getByText('What best describes you?')).toBeVisible();
});

test('a reading can be downloaded as a picture and the firm name appears on printouts', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Firm or business name').fill('Test & Co');
  // Where the device has no share sheet the picture is saved instead.
  await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
  await page.goto('/investment');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share this reading as a picture' }).first().click();
  expect((await download).suggestedFilename()).toBe('finlight-insight.png');
  await expect(page.locator('.print-brand')).toContainText('Test & Co');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.print-brand')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.goto('/settings');
  await page.getByLabel('Firm or business name').fill('');
});

test('investing tools: XIRR, retirement, bond yield and comparables', async ({ page }) => {
  await page.goto('/investing');
  await expect(page.getByRole('heading', { name: 'Investing Tools' })).toBeVisible();
  await expect(page.getByText('XIRR (a year)')).toBeVisible();
  for (const [tab, text] of [['Retirement', 'Fund needed at retirement'], ['Rent or buy a home', 'Buyer owns'], ['Real return', 'Real return a year'], ['Life cover needed', 'Extra cover to consider'],
    ['Bond price & yield', 'Yield to maturity'], ['Dividend discount', 'Value per share'], ['Comparable companies', 'Median EV/EBITDA']] as const) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
  }
});

test("accountant's toolkit: cash flow ties, trial balance, sample size", async ({ page }) => {
  await page.goto('/accountant');
  await expect(page.getByText('It ties')).toBeVisible();
  await page.getByRole('tab', { name: 'Journal & trial balance' }).click();
  await expect(page.getByText('Debits equal credits', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Audit sample size' }).click();
  await expect(page.getByText('59', { exact: true })).toBeVisible();
  for (const [tab, text] of [['Payables ageing', 'Pay in this order'], ['Inventory: FIFO & average', 'Closing stock: FIFO'], ['Materiality', 'Performance materiality'], ['Cost variances', 'Total cost variance']] as const) {
    await page.getByRole('tab', { name: tab }).click();
    await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
  }
});

test('the project report shows a DSCR grid and the largest loan the project can carry', async ({ page }) => {
  await page.goto('/advisory');
  await page.getByRole('tab', { name: 'Project report & DSCR' }).click();
  await expect(page.getByText('Lowest DSCR if things change')).toBeVisible();
  await expect(page.getByText('Largest loan this project can carry at 1.25x')).toBeVisible();
});

test('the overview teaches a term of the day', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Term of the day:/)).toBeVisible();
});

test('pointing at a menu section or heading explains what it is and why to use it', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  // Only the most used pages show at first; the other groups open from their name.
  await expect(page.locator('.nav a', { hasText: 'Money log' })).toBeVisible();
  await expect(page.locator('.nav a', { hasText: 'Ratio Analysis' })).toHaveCount(0);
  for (const g of ['Analysis', 'Business']) {
    const group = page.locator('.nav').getByRole('button', { name: g, exact: true });
    await expect(group.locator('svg')).toBeVisible(); // the arrow that shows it opens
    await group.press('Enter'); // works from the keyboard too
    await expect(group).toHaveAttribute('aria-expanded', 'true');
  }
  await page.locator('.nav a', { hasText: 'Ratio Analysis' }).hover();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText('Ratio Analysis');
  await expect(tip).toContainText('Why:');
  await page.locator('.nav-group', { hasText: 'Tax & compliance' }).hover();
  await expect(page.getByRole('tooltip')).toContainText('Income tax for India and other large countries, and GST');
  await page.mouse.move(900, 400);
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  await page.locator('.nav a', { hasText: 'Budgeting' }).focus();
  await expect(page.getByRole('tooltip')).toContainText('Build monthly budgets');
});

test('every page and every tool tab ends with what it is and why it is used', async ({ page }) => {
  await page.goto('/ratios');
  await expect(page.getByRole('region', { name: 'About Ratio Analysis' })).toContainText('What it is');
  await page.goto('/investing');
  await expect(page.getByRole('region', { name: 'About: XIRR (SIP returns)' })).toContainText('Why use it');
  await page.getByRole('tab', { name: 'Bond price & yield' }).click();
  await expect(page.getByRole('region', { name: 'About: Bond price & yield' })).toContainText('how much it moves when rates change');
});

test('pointing at a tab inside a page explains that section, and the page ends with its About box', async ({ page }) => {
  await page.goto('/investing');
  await page.waitForLoadState('networkidle');
  await page.getByRole('tab', { name: 'Rent or buy a home' }).hover();
  await expect(page.getByRole('tooltip')).toContainText('What you would own after some years');
  await expect(page.getByRole('tooltip')).toContainText('Why:');
  await page.goto('/gst');
  await page.getByRole('tab', { name: 'GSTR-2B reconciliation' }).hover();
  await expect(page.getByRole('tooltip')).toContainText('purchase register matched against GSTR-2B');
  await page.getByRole('tab', { name: 'GSTR-2B reconciliation' }).click();
  await expect(page.getByRole('region', { name: 'About: GSTR-2B reconciliation' })).toContainText('Why use it');
  await page.goto('/ratios');
  await expect(page.getByRole('region', { name: /^About: / })).toHaveCount(0); // no tab section box on a page without main tabs
});
