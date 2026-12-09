import { expect, test } from '@playwright/test';
import { AUTH_FILE } from './global-setup';

// My Money, Protect My Money, and the trust features: profile reuse, Excel with formulas, assumption checks, dated rules,
// typed sums in search, detail and lite settings.
test.use({ storageState: AUTH_FILE });

test('the money profile drives the health score', async ({ page }) => {
  await page.goto('/my-money');
  await page.getByRole('tab', { name: 'My profile' }).click();
  await page.getByLabel('Cash and deposits').fill('0');
  await page.getByRole('tab', { name: 'Health score' }).click();
  await expect(page.getByText('Emergency fund: 0.0 of 20')).toBeVisible();
  await expect(page.getByText(/Rule of thumb · Keep 6 months/i)).toBeVisible();
});

test('the stress test shows when three shocks at once break the plan', async ({ page }) => {
  await page.goto('/my-money');
  await page.getByRole('tab', { name: 'Runway & stress test' }).click();
  await page.getByLabel('Months without income').fill('36');
  await expect(page.getByText('This combination would break the plan')).toBeVisible();
});

test('a life-event step opens the right tool', async ({ page }) => {
  await page.goto('/my-money');
  await page.getByRole('tab', { name: 'Life events' }).click();
  await page.getByRole('listitem').filter({ hasText: 'Talk to the lender early' }).getByRole('button', { name: 'Open' }).click();
  await expect(page).toHaveURL(/\/calculators$/);
  await expect(page.getByLabel('Amount borrowed')).toBeVisible();
});

test('decisions can be recorded, and a statement shows repeating payments', async ({ page }) => {
  await page.goto('/my-money');
  await page.getByRole('tab', { name: 'Decision journal' }).click();
  await page.getByLabel('What did you decide?').fill('Moved savings to an index fund');
  await page.getByLabel('What do you expect?').fill('Lower fees, similar returns');
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.getByText('Moved savings to an index fund')).toBeVisible();
  await page.getByRole('tab', { name: 'Spending from a statement' }).click();
  await expect(page.getByText('Payments that repeat every month', { exact: true })).toBeVisible();
  await expect(page.getByText(/NETFLIX/).first()).toBeVisible();
});

test('protect my money: a scam warning, fees and a loan offer’s true rate with Excel', async ({ page }) => {
  await page.goto('/protect');
  await expect(page.getByText('Warning signs of a scam', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Hidden fees' }).click();
  await expect(page.getByText('Lost to fees in total')).toBeVisible();
  await page.getByRole('tab', { name: 'Loan offer decoder' }).click();
  await expect(page.getByText(/This loan really costs 19\.4% a year/)).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel with formulas' }).click();
  expect((await download).suggestedFilename()).toBe('finlight-loan-offer.xlsx');
});

test('tools fill in from the profile, export Excel and question hopeful assumptions', async ({ page }) => {
  await page.goto('/calculators');
  await page.getByRole('tab', { name: 'Loan & prepayment' }).click();
  await page.getByRole('button', { name: 'Use my profile' }).click();
  await expect(page.getByLabel('Amount borrowed')).toHaveValue('3000000');
  await expect(page.getByLabel('Interest a year (%)')).toHaveValue('8.5');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Excel with formulas' }).click();
  expect((await download).suggestedFilename()).toBe('finlight-loan.xlsx');
  await page.getByRole('tab', { name: 'Savings goal' }).click();
  await page.getByLabel('Return a year (%)').fill('20');
  await expect(page.getByText('Looks hopeful:')).toBeVisible();
});

test('every rule of thumb is listed with its source and review date', async ({ page }) => {
  await page.goto('/self-check');
  await expect(page.getByText('Rules of thumb this app judges you by')).toBeVisible();
  await expect(page.getByRole('cell', { name: 'How a lender sees you', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Dec 2026' }).first()).toBeVisible();
});

test('search answers a typed sum', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Welcome back/ })).toBeVisible();
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Search pages' }).fill('emi 50 lakh 9% 20y');
  await expect(page.getByRole('status').filter({ hasText: 'Monthly loan instalment' })).toContainText('44,986');
});

test('expert detail opens the workings, and lite mode turns off the moving background', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('tablist', { name: 'How much detail' }).getByRole('tab', { name: 'Expert' }).click();
  await page.getByRole('tablist', { name: 'Lite mode' }).getByRole('tab', { name: 'On' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-lite', 'on');
  await expect(page.locator('html')).toHaveAttribute('data-backdrop', 'off');
  await page.goto('/protect');
  await page.getByRole('tab', { name: 'Loan offer decoder' }).click();
  await expect(page.getByText(/Same as Excel’s RATE/)).toBeVisible();
});
