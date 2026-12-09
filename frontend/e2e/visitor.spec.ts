import { expect, test } from '@playwright/test';

// Signed-out visitors: the overview, the no-sign-up demo, sign-in errors and password reset.

test('the overview explains the product and its demo calculator works without an account', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Analysis you can defend');
  await expect(page.getByText('Net present value')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'In plain English', exact: true })).toBeVisible();
  // Changing a number changes the answer: raise the required return until the project no longer pays.
  await page.getByLabel('Return you require each year').fill('30');
  await expect(page.getByText('Not worth doing')).toBeVisible();
  await expect(page.getByText('does not earn your required return')).toBeVisible();
});

test('a wrong password gives a plain message, not a server error', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  await page.getByLabel('Email').fill('nobody-here@example.com');
  await page.getByLabel('Password', { exact: true }).fill('not-the-password-1');
  await page.getByRole('button', { name: 'Sign in' }).last().click();
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
  await expect(page.getByText('Internal error')).toHaveCount(0);
});

test('forgot password answers the same way for any address', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  await page.getByRole('button', { name: 'Forgot your password?' }).click();
  await page.getByLabel('Email').fill('nobody-here@example.com');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('If an account exists for that email, a reset link is on its way.')).toBeVisible();
});

test('a reset link that is not valid is refused clearly', async ({ page }) => {
  await page.goto('/?reset=this-is-not-a-real-token');
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await page.getByLabel('New password').fill('a-long-new-passphrase-1');
  await page.getByLabel('Type it again').fill('a-long-new-passphrase-1');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('invalid or has expired')).toBeVisible();
});

test('private pages and calculators are not open to visitors', async ({ request }) => {
  const r = await request.post('/api/finance/appraisal', { data: { cash_flows: [-100, 60, 60], discount_rate: 0.1 } });
  expect(r.status()).toBe(401);
});

test('anyone can read how the numbers are calculated', async ({ page }) => {
  await page.goto('/methodology');
  await expect(page.getByRole('heading', { level: 1, name: 'How we calculate' })).toBeVisible();
  await expect(page.getByText('Return on equity').first()).toBeVisible();
  await page.getByLabel('Search the formulas').fill('beneish');
  await expect(page.getByText('M = −4.84').first()).toBeVisible();
  await expect(page.getByText('Return on equity')).toHaveCount(0);
});

test("the what's new page lists changes with dates", async ({ page }) => {
  await page.goto('/whats-new');
  await expect(page.getByRole('heading', { level: 1, name: "What's new" })).toBeVisible();
  await expect(page.getByText('Plain-English readings, messier files, and a front door')).toBeVisible();
});

test('anyone can read the privacy page and see live status', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { name: 'Your data, in plain words' })).toBeVisible();
  await expect(page.getByText('The password itself is never stored.', { exact: false })).toBeVisible();
  await page.goto('/status');
  await expect(page.getByRole('heading', { name: 'All systems working' })).toBeVisible();
  await expect(page.getByText(/Up · version/)).toBeVisible();
});

test('anyone can read the accessibility statement', async ({ page }) => {
  await page.goto('/accessibility');
  await expect(page.getByRole('heading', { name: 'Accessibility', level: 1 })).toBeVisible();
  await expect(page.getByText('not yet been tested by people using screen readers')).toBeVisible();
});

test('the free tools page works without an account', async ({ page }) => {
  await page.goto('/free');
  await expect(page.getByText('Free tools, no sign-up')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Calculators', level: 1 })).toBeVisible();
  await page.getByRole('tab', { name: 'Prepay or invest' }).click();
  await expect(page.getByText('Interest saved by prepaying')).toBeVisible();
  await page.getByRole('tab', { name: 'Investing Tools' }).click();
  await expect(page.getByRole('heading', { name: 'Investing Tools', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in or create a free account' })).toBeVisible();
});

test('the free calculators can be embedded in another website', async ({ page }) => {
  await page.goto('/free');
  await expect(page.getByText('Put these calculators on your own website')).toBeVisible();
  await page.goto('/free?embed=1&tab=goal');
  await expect(page.getByText('Made with')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Sign in or create a free account' })).toHaveCount(0);
  await expect(page.getByText('How much to put away each month')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Use my profile' })).toHaveCount(0);
});
