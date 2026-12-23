// After a full load of one item, a jump to another item must open that one. On a static page Next's router can reuse the
// address the browser was loaded with (16.2, when the jump wasn't prefetched), so pages with ?id= are rendered on request.
import { expect, test } from '@playwright/test';
import { isolate, signIn } from './helpers.mjs';

const PAGES = ['/dashboard/dishes/view', '/dashboard/dishes/edit', '/dashboard/dishes/label', '/dashboard/dishes/nutrition', '/dashboard/dishes/batch', '/dashboard/quotes/edit', '/dashboard/labels/edit', '/dashboard/nutrition/edit', '/dashboard/batch/recipe', '/dashboard/calculate'];
for (const path of PAGES) {
  test(`${path}: the next address is not replaced by the last one`, async ({ page }, info) => {
    const user = `a-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
    await isolate(page);
    await signIn(page, user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'business' }] });
    await page.goto(`${path}?id=first`);
    await expect(page.getByRole('main')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => window.next.router.push('/dashboard/settings'));
    await page.waitForURL(/settings/);
    // As a link to the first one on the page does
    const prepared = page.waitForResponse((response) => response.url().includes('id=first') && response.url().includes('_rsc'));
    await page.evaluate((to) => window.next.router.prefetch(to), `${path}?id=first`);
    await prepared;
    await page.waitForLoadState('networkidle');
    await page.evaluate((to) => window.next.router.push(to), `${path}?id=second`);
    await page.waitForURL(/id=/);
    expect(new URL(page.url()).search).toBe('?id=second');
  });
}
