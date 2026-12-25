import { expect, test, type Page } from '@playwright/test';
import { ALL_PAGES, AUTH_FILE } from './global-setup';

/**
 * What a person sees on opening each page, on every tab and after loading its examples: no box marked wrong that the app
 * filled in itself, no broken values such as NaN, and no errors behind the scenes.
 */
const BROKEN = /\bNaN\b|(?<!\bis )\bundefined\b|\bInfinity\b|∞|\[object Object\]|Invalid Date|\bnull\b/;

async function look(page: Page, where: string, found: Set<string>) {
  await page.waitForTimeout(150);
  const seen = await page.evaluate((source) => {
    const out: string[] = [];
    const broken = new RegExp(source);
    for (const i of document.querySelectorAll<HTMLInputElement>('[aria-invalid="true"]')) {
      if (!i.checkVisibility()) continue;
      out.push(`marked wrong: ${i.getAttribute('aria-label') ?? i.labels?.[0]?.textContent ?? i.id} = "${i.value}"`);
    }
    for (const i of document.querySelectorAll<HTMLInputElement>('main input')) if (broken.test(i.value)) out.push(`broken box value: ${i.value}`);
    const walk = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent ?? '';
      if (broken.test(text) && walk.currentNode.parentElement?.checkVisibility()) out.push(`broken text: ${text.trim().slice(0, 100)}`);
    }
    return out;
  }, BROKEN.source);
  for (const s of seen) found.add(`${where}: ${s}`);
}

async function checkPage(page: Page, path: string) {
  const found = new Set<string>();
  page.on('pageerror', (e) => found.add(`crash: ${e.message.slice(0, 200)}`));
  page.on('console', (m) => { if (m.type() === 'error') found.add(`console: ${m.text().slice(0, 200)}`); });
  await page.goto(path);
  await expect(page.locator('h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await look(page, 'on opening', found);
  const tabs = page.locator('main [role=tab]');
  const names = await tabs.allTextContents();
  for (let i = 0; i < Math.max(1, names.length); i++) {
    if (names.length) {
      if (!(await tabs.nth(i).isVisible().catch(() => false))) continue;
      await tabs.nth(i).click();
      await look(page, names[i], found);
    }
    const examples = page.locator('main button', { hasText: /example|sample/i });
    for (let b = 0; b < Math.min(await examples.count(), 6); b++) {
      const button = examples.nth(b);
      if (!(await button.isVisible().catch(() => false)) || !(await button.isEnabled().catch(() => false))) continue;
      const label = await button.textContent();
      await button.click();
      await look(page, `${names[i] ?? 'page'}, after "${label?.trim()}"`, found);
      if (new URL(page.url()).pathname !== path) { await page.goto(path); break; }
    }
  }
  expect([...found], `${path} shows something broken`).toEqual([]);
}

test('front page', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  await page.goto('/');
  await expect(page.getByText('Net present value')).toBeVisible();
  const found = new Set<string>();
  await look(page, 'front page', found);
  expect([...found]).toEqual([]);
});
for (const path of ['/free', '/methodology', '/whats-new', '/privacy', '/status', '/services']) test(`visitor ${path}`, ({ page }) => checkPage(page, path));

test.describe('signed in', () => {
  test.use({ storageState: AUTH_FILE });
  for (const path of ALL_PAGES) {
    test(path, async ({ page }) => {
      page.on('dialog', (d) => d.accept());
      await checkPage(page, path);
    });
  }
});
