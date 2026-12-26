// The buttons in our emails: each opens the page it promises, also for someone who has to sign in first.
import { expect, test } from '@playwright/test';
import { EXAMPLES } from '../../../supabase/functions/lifecycle-emails/emails.ts';
import { renderEmail } from '../../../supabase/functions/lifecycle-emails/render.ts';
import { db, isolate, OLD_DISH, refusals, signIn } from './helpers.mjs';

const PAGES = {
  '/dashboard/calculate': (page) => page.getByRole('heading', { level: 1, name: 'New recipe' }),
  '/dashboard/dishes': (page) => page.getByRole('heading', { level: 1, name: 'Recipes' }),
  '/dashboard/dishes/view': (page) => page.getByRole('heading', { level: 1, name: 'House burger' }),
  '/dashboard/dishes/label': (page) => page.getByRole('heading', { level: 1, name: 'Label for House burger' }),
  '/dashboard/dishes/nutrition': (page) => page.getByRole('heading', { level: 1, name: 'Nutrition of House burger' }),
  '/dashboard/library/scan': (page) => page.getByRole('heading', { level: 1, name: 'Scan a receipt' }),
  '/dashboard/settings': (page) => page.getByRole('dialog', { name: 'Choose a plan' }),
};
const links = [...new Set(EXAMPLES.flatMap((example) => {
  const { html } = renderEmail({ ...example, data: { ...example.data, ...(example.data.dish ? { dish_id: 'old-dish' } : {}) }, token: 'x' });
  return [...html.matchAll(/href="([^"]+)"/g)].map(([, url]) => new URL(url.replaceAll('&amp;', '&'))).filter((url) => url.pathname.startsWith('/dashboard')).map((url) => url.pathname + url.search);
}))];

let net;
let user;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `el-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async () => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
});

test('signed in: every button opens its page', async ({ page }) => {
  expect(new Set(links.map((link) => link.split('?')[0]))).toEqual(new Set(Object.keys(PAGES)));
  await signIn(page, user, OLD_DISH);
  for (const link of links) {
    await page.goto(link);
    await expect(PAGES[link.split('?')[0]](page), link).toBeVisible();
  }
  // Opening the dashboard makes someone a website user for our emails. Once that is saved, this browser doesn't send it again.
  const noted = async () => (await db(user)).calls.filter((call) => call === 'POST note_website_use').length;
  await expect.poll(() => page.evaluate((key) => window.localStorage.getItem(key), `cmd-website-noted:${user}`)).toBe('1');
  const before = await noted();
  expect(before).toBeGreaterThan(0);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(await noted()).toBe(before);
});

for (const path of ['/dashboard/calculate', '/dashboard/dishes/label', '/dashboard/library/scan', '/dashboard/settings']) {
  test(`signed out: ${path} opens after signing in`, async ({ page }) => {
    await fetch(`http://127.0.0.1:${process.env.MOCK_PORT || 54999}/__db/${user}`, { method: 'POST', body: JSON.stringify({ user_settings: [{ user_id: user, currency: 'USD', default_food_cost_percent: 30, unit_system: 'metric' }], ...OLD_DISH }) });
    await page.goto(links.find((link) => link.startsWith(`${path}?`)));
    await expect(page).toHaveURL(/\/login\?next=/);
    await page.getByLabel('Email').fill(`${user}@example.test`);
    await page.locator('#password').fill('test-only-1');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(PAGES[path](page)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${path}`));
  });
}
