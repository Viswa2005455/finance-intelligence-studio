import { expect, test } from '@playwright/test';
import { ALL_PAGES, AUTH_FILE } from './global-setup';

// Phone-sized screen: nothing may spill sideways, and wide tables keep their first column in view.
test.use({ storageState: AUTH_FILE });

for (const path of ALL_PAGES) {
  test(`${path} does not scroll sideways on a phone`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test('on a phone the DCF results come before the assumptions', async ({ page }) => {
  await page.goto('/dcf');
  const reading = await page.getByText('In plain English').boundingBox();
  const assumptions = await page.getByRole('heading', { name: 'Assumptions' }).boundingBox();
  expect(reading && assumptions && reading.y < assumptions.y).toBe(true);
});

test('wide tables keep the row label in view while scrolling', async ({ page }) => {
  await page.goto('/dcf');
  const first = page.locator('.table-wrap table.data tbody tr').first().locator('td').first();
  await expect(first).toBeVisible();
  expect(await first.evaluate((el) => getComputedStyle(el).position)).toBe('sticky');
});

test('on a touch screen the menu explains each section with an info button', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.locator('.nav').getByRole('button', { name: 'Analysis', exact: true }).tap();
  const info = page.getByRole('button', { name: 'What is Ratio Analysis?' });
  await info.scrollIntoViewIfNeeded();
  await info.click();
  await expect(info).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/Liquidity, profitability, efficiency and leverage ratios/)).toBeVisible();
});

test('on a touch screen the open tab explains itself under the tabs', async ({ page }) => {
  await page.goto('/investing');
  await page.getByRole('tab', { name: 'Rent or buy a home' }).click();
  await expect(page.locator('.tab-hint')).toContainText('What you would own after some years');
});

test('number boxes use 16px text so iPhone does not zoom in, and buttons are finger-sized', async ({ page }) => {
  await page.goto('/calculators');
  const size = await page.locator('input.input').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  const tab = await page.getByRole('tab').first().boundingBox();
  expect(tab!.height).toBeGreaterThanOrEqual(40);
});

test('the app can be added to the home screen with proper icons', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/apple-touch-icon.png');
  const manifest = await (await request.get('/manifest.webmanifest')).json();
  expect(manifest.short_name).toBe('Finlight');
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
  expect((await request.get('/apple-touch-icon.png')).status()).toBe(200);
});

test('every top-bar control fits on a phone screen', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const vw = page.viewportSize()!.width;
  for (const b of await page.locator('.topbar button:visible, .topbar select:visible').all()) {
    const box = await b.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(vw);
  }
});

test('the bottom bar reaches home, upload, all tools, search and the menu in one tap', async ({ page }) => {
  await page.goto('/ratios');
  await page.waitForLoadState('networkidle');
  const bar = page.getByRole('navigation', { name: 'Quick navigation' });
  await expect(bar).toBeVisible();
  await bar.getByRole('link', { name: 'All tools' }).click();
  await expect(page.getByRole('heading', { name: 'All tools', level: 1 })).toBeVisible();
  await expect(page.locator('.tool-tile')).toHaveCount(72);
  await page.locator('.tool-tile', { hasText: 'Investing Tools' }).click();
  await expect(page).toHaveURL(/\/investing/);
  await bar.getByRole('link', { name: 'Upload' }).click();
  await expect(page).toHaveURL(/\/upload/);
  await bar.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('combobox', { name: 'Search pages' })).toBeVisible();
  await page.keyboard.press('Escape');
  await bar.getByRole('link', { name: 'Home' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('on a phone the tabs sit in one swipeable row and the open tab stays in view', async ({ page }) => {
  await page.goto('/investing');
  await page.getByRole('tab', { name: 'Comparable companies' }).click();
  const tabs = page.getByRole('tablist', { name: 'Tool' });
  const rows = await tabs.evaluate((el) => new Set([...el.querySelectorAll('[role="tab"]')].map((t) => Math.round((t as HTMLElement).offsetTop))).size);
  expect(rows).toBe(1);
  const sel = await page.getByRole('tab', { name: 'Comparable companies' }).boundingBox();
  expect(sel!.x + sel!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
});

test('in Arabic the phone layout mirrors and still fits the screen', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('fis.settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('fis.settings') || '{}'), language: 'ar' })));
  await page.goto('/all');
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'كل الأدوات', level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.evaluate(() => localStorage.setItem('fis.settings', JSON.stringify({ ...JSON.parse(localStorage.getItem('fis.settings') || '{}'), language: 'auto' })));
});

test('the free tools page and the new calculators fit a phone', async ({ page }) => {
  for (const [path, tab] of [['/free', 'Prepay or invest'], ['/calculators', 'How a lender sees you'], ['/investing', 'Will my money last?']] as const) {
    await page.goto(path);
    await page.getByRole('tab', { name: tab }).click();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${path} ${tab}`).toBeLessThanOrEqual(1);
  }
});
