import { expect, test, type Page } from '@playwright/test';
import { ALL_PAGES, AUTH_FILE } from './global-setup';

/** Types awkward values into every number and text box on every tab: the page must stay up and never show a broken number. */
const BROKEN = /\bNaN\b|\bundefined\b|\bInfinity\b|∞|\[object Object\]|Invalid Date/;
const VALUES = ['0', '', '-5', '999999999999', '0.0001', 'abc'];

async function fillAll(page: Page, value: string) {
  return page.evaluate(([v, source]) => {
    const main = document.querySelector('main');
    if (!main) return ['the page went blank'];
    const boxes = [...main.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[inputmode="decimal"], textarea')];
    for (const b of boxes) {
      if (!b.checkVisibility() || b.disabled || b.readOnly) continue;
      const proto = b instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(b, b instanceof HTMLTextAreaElement && v ? `${v}, ${v}, ${v}\n2026-01-01, x, ${v}` : v);
      b.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return new Promise<string[]>((done) => setTimeout(() => {
      const now = document.querySelector('main');
      if (!now) { done(['the page went blank']); return; }
      const broken = new RegExp(source), out: string[] = [];
      const walk = document.createTreeWalker(now, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const t = walk.currentNode.textContent ?? '', el = walk.currentNode.parentElement;
        if (broken.test(t) && el?.checkVisibility() && el.tagName !== 'TEXTAREA') out.push(`${(el.closest('.card, .kpi')?.querySelector('h2, h3, .kpi-label')?.textContent ?? '').slice(0, 50)} > ${t.trim().slice(0, 90)}`);
      }
      for (const e of now.querySelectorAll('svg *')) for (const a of e.attributes) if (/NaN|Infinity/.test(a.value)) { out.push(`chart: ${e.tagName} ${a.name}`); break; }
      done(out);
    }, 350));
  }, [value, BROKEN.source] as const);
}

test.use({ storageState: AUTH_FILE });
for (const path of ALL_PAGES) {
  test(path, async ({ page }) => {
    test.setTimeout(150_000);
    page.on('dialog', (d) => d.accept());
    const found = new Set<string>();
    let doing = '';
    page.on('pageerror', (e) => found.add(`${doing}: crash: ${e.message.slice(0, 160)}`));
    await page.goto(path);
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 30_000 });
    const tabs = page.locator('main [role=tab]');
    const names = await tabs.allTextContents();
    for (let i = 0; i < Math.max(1, names.length); i++) {
      for (const v of VALUES) {
        if (names.length) { const t = tabs.nth(i); if (!(await t.isVisible().catch(() => false))) break; await t.click(); }
        doing = `${names[i] ?? 'page'} with "${v}"`;
        const seen = await fillAll(page, v);
        for (const s of new Set(seen)) found.add(`${doing}: ${s}`);
        if (await page.getByText(/Something went wrong/i).first().isVisible().catch(() => false)) {
          found.add(`${doing}: error screen`);
          await page.evaluate(() => localStorage.clear());
          await page.goto(path);
          await page.locator('main h1').first().waitFor();
        }
      }
    }
    expect([...found], `${path} breaks on awkward values`).toEqual([]);
  });
}
