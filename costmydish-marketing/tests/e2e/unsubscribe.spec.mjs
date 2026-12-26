// The unsubscribe link in our emails: works without signing in, asks first, and can be undone.
import { expect, test } from '@playwright/test';
import { isolate } from './helpers.mjs';

const TOKEN = '11111111-2222-4333-8444-555555555551';
const STRANGER = '11111111-2222-4333-8444-555555555552';

test.beforeEach(async ({ page }) => { await isolate(page); });

test('unsubscribe, change your mind, and a broken link', async ({ page }, info) => {
  const calls = [];
  page.on('request', (request) => { if (request.url().includes('/api/unsubscribe')) calls.push(`${request.method()} ${new URL(request.url()).search}`); });
  await page.goto(`/unsubscribe?t=${TOKEN}&utm_source=email`);
  await expect(page.getByRole('heading', { name: 'Stop our emails?' })).toBeVisible();
  expect(calls).toEqual([]); // opening the page changes nothing: mail scanners open links too
  await expect(page).toHaveURL(/\/unsubscribe$/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/unsubscribe-${info.project.name}.png` });
  await page.getByRole('button', { name: 'Unsubscribe' }).click();
  await expect(page.getByRole('heading', { name: 'You’re unsubscribed' })).toBeVisible();
  await page.getByRole('button', { name: /I didn’t mean to/ }).click();
  await expect(page.getByRole('heading', { name: 'You’re back on the list' })).toBeVisible();
  expect(calls).toEqual([`POST ?t=${TOKEN}`, `POST ?t=${TOKEN}&undo=1`]);

  await page.goto(`/unsubscribe?t=${STRANGER}`);
  await page.getByRole('button', { name: 'Unsubscribe' }).click();
  await expect(page.getByRole('heading', { name: 'This link doesn’t work' })).toBeVisible();
  await page.goto('/unsubscribe');
  await expect(page.getByRole('heading', { name: 'This link doesn’t work' })).toBeVisible();
});

test('the button Gmail shows sends a POST, opening its address changes nothing', async ({ request }) => {
  const one = await request.post(`/api/unsubscribe?t=${TOKEN}`, { form: { 'List-Unsubscribe': 'One-Click' } });
  expect(one.status()).toBe(200);
  expect((await request.post(`/api/unsubscribe?t=${STRANGER}`)).status()).toBe(404);
  expect((await request.post('/api/unsubscribe?t=x')).status()).toBe(404);
  const opened = await request.get(`/api/unsubscribe?t=${TOKEN}`, { maxRedirects: 0 });
  expect(opened.status()).toBe(302);
  expect(opened.headers().location).toContain(`/unsubscribe?t=${TOKEN}`);
});
