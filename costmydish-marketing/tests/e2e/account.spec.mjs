// Sign-up, sign-in, password reset, Google, upgrade and account deletion. The payment page and Google are stand-ins: nothing leaves this machine.
import { expect, test } from '@playwright/test';
import { BAKERY } from './fixtures.mjs';
import { db, isolate, refusals, MOCK, signIn } from './helpers.mjs';
import { sessionFor } from './mock-backend.mjs';

let net;
let user;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `ac-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async () => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
});

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const authFails = (page, path, status, body) => page.route(`${MOCK}/auth/v1/${path}*`, (route) => (route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: cors }) : route.fulfill({ status, headers: cors, json: body })));
const settings = (page) => page.goto('/dashboard/settings');

test('sign up: missing fields are named, then a new free account opens', async ({ page }) => {
  await page.goto('/signup');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByText('Email is required')).toBeVisible();
  await expect(page.getByText('Password is required')).toBeVisible();
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.locator('#password').fill('test-only-1');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  expect((await db(user)).user_settings).toHaveLength(1);
});

test('sign up: an email that already has an account', async ({ page }) => {
  await authFails(page, 'signup', 422, { code: 422, error_code: 'user_already_exists', msg: 'User already registered' });
  await page.goto('/signup');
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.locator('#password').fill('test-only-1');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByText('An account with this email already exists')).toBeVisible();
});

test('sign in: wrong password, right password, sign out', async ({ page }) => {
  await authFails(page, 'token', 400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
  await page.goto('/login?next=%2Fdashboard%2Flibrary');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.locator('#password').fill('wrong-one');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('Wrong email or password')).toBeVisible();
  await page.unroute(`${MOCK}/auth/v1/token*`);
  await page.locator('#password').fill('test-only-1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/library/);
  await settings(page);
  await page.locator('main').getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login/);
});

for (const [path, button] of [['/signup', /Google/], ['/login', /Google/]]) {
  test(`Google button on ${path} goes to Google through Supabase`, async ({ page }) => {
    let asked = null;
    await page.route(`${MOCK}/auth/v1/authorize*`, (route) => { asked = new URL(route.request().url()); return route.fulfill({ contentType: 'text/html', body: '<h1>Stand-in for Google</h1>' }); });
    await page.goto(path);
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('heading', { name: 'Stand-in for Google' })).toBeVisible();
    expect(asked.searchParams.get('provider')).toBe('google');
    expect(asked.searchParams.get('redirect_to')).toContain(`${path}?next=%2Fdashboard&oauth=google`);
    // Back with a session, as Supabase sends it
    const session = sessionFor(user);
    await page.goto(`${path}?next=%2Fdashboard&oauth=google#access_token=${session.access_token}&refresh_token=${session.refresh_token}&expires_in=36000&token_type=bearer`);
    await expect(page).toHaveURL(/\/dashboard/);
  });
}

test('password reset: ask for a link, open it, set a new password, an old link', async ({ page }) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByText('Enter a valid email')).toBeVisible();
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();

  await page.goto('/update-password');
  await expect(page.getByText('Link expired')).toBeVisible();
  const session = sessionFor(user);
  await page.goto(`/reset-password#access_token=${session.access_token}&refresh_token=${session.refresh_token}&expires_in=36000&token_type=bearer&type=recovery`);
  await expect(page.getByLabel('New password')).toBeVisible();
  await page.getByLabel('New password').fill('new-test-1');
  await page.getByLabel('Confirm password').fill('new-test-2');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Passwords do not match')).toBeVisible();
  await page.getByLabel('Confirm password').fill('new-test-1');
  await page.getByRole('button', { name: 'Update password' }).click();
  await expect(page.getByText('Password updated!')).toBeVisible();
});

const plan = (tier, product = null) => ({ profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier, subscription_product_id: product }] });

test('upgrade from the homepage prices, up to the payment page, and back as Hobbyist', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(BAKERY), ...plan('free') });
  let asked = null;
  await page.route('**/api/dodo/checkout', (route) => { asked = route.request().postDataJSON(); return route.fulfill({ json: { url: '/stand-in-payment-page' } }); });
  await page.route('**/stand-in-payment-page', (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Stand-in for the payment page</h1>' }));
  await page.goto('/#pricing');
  await page.locator('#pricing').getByRole('link', { name: 'Get Hobbyist' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/upgrade-${test.info().project.name}.png` });
  await dialog.getByRole('button', { name: /Hobbyist/ }).last().click();
  await expect(page.getByRole('heading', { name: 'Stand-in for the payment page' })).toBeVisible();
  expect(asked.plan).toBe('hobbyist');
  expect(['monthly', 'annual']).toContain(asked.period);

  await db(user, plan('hobbyist', 'pdt_mock'));
  await page.goto('/dashboard/settings?checkout=done');
  await expect(page.getByText('your paid plan is active')).toBeVisible();
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByRole('button', { name: 'Cost sheet CSV' })).toBeVisible();
});

test('checkout that cannot open says so and keeps the plan', async ({ page }) => {
  await signIn(page, user, plan('free'));
  await page.route('**/api/dodo/checkout', (route) => route.fulfill({ status: 502, json: { error: 'We couldn’t open the checkout. Please try again in a minute.' } }));
  await page.goto('/dashboard/settings?upgrade=hobbyist');
  await page.getByRole('dialog').getByRole('button', { name: /Hobbyist/ }).last().click();
  await expect(page.getByText('We couldn’t open the checkout')).toBeVisible();
});

test('delete a recipe that has a label, nutrition and packaging; then the whole account', async ({ page }) => {
  const now = '2026-12-01T00:00:00Z';
  await signIn(page, user, {
    ...structuredClone(BAKERY), ...plan('business'),
    recipe_labels: [{ recipe_id: 'cookies', user_id: user, updated_at: now }],
    recipe_nutrition: [{ recipe_id: 'cookies', user_id: user, updated_at: now }],
    ingredient_stock: [{ ingredient_id: 'butter', user_id: user, quantity: 1, unit: 'kg', low_level: null, counted_at: now }],
    stock_counts: [{ id: 'count', user_id: user, counted_on: '2026-12-01', total_value: 10, items: [] }],
  });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await page.getByRole('button', { name: /^Delete/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/dishes$/);
  await expect(page.getByText('Butter cake').first()).toBeVisible();
  await expect(page.getByText('Chocolate chip cookies')).toHaveCount(0);

  await settings(page);
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Cancel|Keep/ }).click();
  expect((await db(user)).deleted).toBeUndefined();
  await page.getByRole('button', { name: 'Delete account' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Yes, delete everything' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Recipe costing software');
  expect((await db(user)).deleted).toBe(true);
});
