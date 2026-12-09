import { expect, test } from '@playwright/test';
import { AUTH_FILE } from './global-setup';

// Languages, the newer calculators, paste-anything, sharing and calendar export.
test.use({ storageState: AUTH_FILE });

test('choosing a language translates the menu, and Arabic reads right to left', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('Language', { exact: true }).selectOption('hi');
  // The menu is translated by the app; the rest of the page stays marked English until the browser translates it.
  await expect(page.locator('.nav')).toHaveAttribute('lang', 'hi');
  await expect(page.locator('.nav').getByText('सेटिंग्स')).toBeVisible();
  await page.getByLabel('Language', { exact: true }).selectOption('ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByLabel('Language', { exact: true }).selectOption('auto');
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('new calculators: prepay or invest, what to charge, and a lender’s view', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('tab', { name: 'Prepay or invest' }).click();
  await expect(page.getByText(/leaves you better off|Both come out the same/)).toBeVisible();
  await page.getByRole('tab', { name: 'What should I charge?' }).click();
  await expect(page.getByText('Hourly rate', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'How a lender sees you' }).click();
  await expect(page.getByText(/^Overall:/)).toBeVisible();
  await page.getByLabel('Current ratio').fill('0.8');
  await expect(page.getByText('Overall: Likely to worry a lender')).toBeVisible();
});

test('Monte Carlo retirement gives a chance the money lasts', async ({ page }) => {
  await page.goto('/investing');
  await page.getByRole('tab', { name: 'Will my money last?' }).click();
  await expect(page.getByText('Chance the money lasts', { exact: true })).toBeVisible();
  await page.getByLabel('Saving each year').fill('0');
  await page.getByLabel('Saved so far').fill('0');
  await expect(page.getByText('The plan runs short too often')).toBeVisible();
});

test('pasting dated amounts on the overview opens XIRR with them', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Paste your data here').fill('2025-01-05, -10000\n2026-01-05, 11000');
  await page.getByRole('button', { name: /Open XIRR/ }).click();
  await expect(page).toHaveURL(/\/investing$/);
  await expect(page.locator('textarea').first()).toHaveValue('2025-01-05, -10000\n2026-01-05, 11000');
  await expect(page.getByText('10.00%').first()).toBeVisible();
});

test('a reading can be copied as text for a client', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { (window as unknown as { copied: string }).copied = t; return Promise.resolve(); } }, configurable: true });
  });
  await page.goto('/investment');
  await page.getByRole('button', { name: 'Copy this reading as text for a client' }).first().click();
  await expect(page.getByText('Copied. Paste it into an email or message.')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { copied: string }).copied)).toContain('Prepared with Finlight');
});

test('compliance dates can be added to a calendar', async ({ page }) => {
  await page.goto('/calendar');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Add to my calendar' }).click();
  const d = await download;
  expect(d.suggestedFilename()).toBe('finlight-due-dates.ics');
  const fs = await import('node:fs');
  expect(fs.readFileSync(await d.path(), 'utf-8')).toContain('BEGIN:VCALENDAR');
});
