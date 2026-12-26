// The number she came for is at the top: the recipe page, Home, the lists of recipes and ingredients, the inventory table and its sheet.
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { emptyQuote } from '../../lib/quote.js';
import { BAKERY } from './fixtures.mjs';
import { db, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `sc-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};
const start = (page, tier, extra = {}) => signIn(page, user, { ...structuredClone(BAKERY), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }], ...extra });
const inDays = (days) => { const date = new Date(); date.setDate(date.getDate() + days); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
const order = (id, days, customer, status, lines) => ({
  id, user_id: user, kind: 'quote', number: 1000 + days, customer_name: customer, needed_on: inDays(days), status, total: lines.reduce((sum, [, , qty, price]) => sum + qty * price, 0), created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
  doc: { ...emptyQuote({ code: 'USD' }), lines: lines.map(([dishId, name, qty, price], index) => ({ id: `l${index}`, dishId, name, qty: String(qty), price: String(price), unit: '', note: '' })) },
});
const have = (id, quantity, unit, low = null) => ({ ingredient_id: id, user_id: user, quantity, unit, low_level: low, counted_at: new Date(Date.now() - 3 * 86400000).toISOString() });
const top = async (locator) => (await locator.first().boundingBox()).y;

test('recipe page: price and cost, ingredients, one row of actions, and a category of her own', async ({ page }) => {
  await start(page, 'business');
  await page.goto('/dashboard/dishes/view?id=cookies');
  const actions = page.getByTestId('actions');
  await expect(actions).toBeVisible();
  const places = [await top(page.getByRole('heading', { level: 1 })), await top(page.getByText('Ingredient costs')), await top(actions), await top(page.getByTestId('kitchen'))];
  expect(places).toEqual([...places].sort((a, b) => a - b));
  for (const name of ['Scale this recipe', 'Make a label', 'See nutrition', 'Kitchen sheet']) await expect(actions.getByRole('link', { name })).toBeVisible();
  await shot(page, 'recipe-page');

  const category = page.getByLabel('Category', { exact: true });
  await expect(category).toHaveValue('Cookies');
  await category.selectOption('Desserts');
  await expect.poll(async () => (await db(user)).web_recipe_method.map((row) => row.category)).toEqual(['Desserts']);
  await expect(category).toHaveValue('Desserts');
  await category.selectOption('Write my own…');
  await page.getByLabel('Your own category').fill('Holiday boxes');
  await page.getByLabel('Your own category').press('Enter');
  await expect(category).toHaveValue('Holiday boxes');
  // Steps typed later leave the category alone
  expect((await db(user)).web_recipe_method).toHaveLength(1);
  await page.goto('/dashboard/dishes');
  await expect(page.getByRole('main')).toContainText('Holiday boxes · Makes');
});

test('recipe page: a label made before the recipe changed asks for another look', async ({ page }) => {
  await start(page, 'free', { recipe_labels: [{ recipe_id: 'cookies', user_id: user, checked_at: '2026-12-01T00:00:00Z', recipe_fingerprint: 'as it was', settings: {}, updated_at: '2026-12-01T00:00:00Z' }] });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByTestId('action-note')).toHaveText('Your recipe changed. Check this label again.');
  await expect(page.getByRole('link', { name: 'Check the label' })).toBeVisible();
  await page.getByRole('button', { name: 'Cost sheet · Upgrade' }).click();
  await expect(page.getByText('Downloads come with Hobbyist and Business')).toBeVisible();
});

test('home: orders of this week with one shopping list, what runs low, and only one New recipe button', async ({ page }) => {
  await start(page, 'business', {
    web_quotes: [order('a', 0, 'Maria', 'accepted', [['cookies', 'Chocolate chip cookies', 48, 2]]), order('b', 5, 'Tom', 'sent', [['cookies', 'Chocolate chip cookies', 12, 2], ['cake', 'Butter cake', 1, 45]]), order('c', 20, 'Later', 'sent', [['cake', 'Butter cake', 1, 45]]), order('d', 2, 'Said no', 'declined', [['cake', 'Butter cake', 1, 45]])],
    ingredient_stock: [have('flour', 1, 'kg', 5), have('eggs', 0, 'dozen'), have('butter', 900, 'g', 500)],
  });
  await page.goto('/dashboard');
  const orders = page.getByTestId('orders-due');
  await expect(orders.getByRole('listitem')).toHaveCount(2);
  await expect(orders.getByRole('listitem').first()).toContainText('Today · Maria');
  await expect(orders).toContainText('$96.00');
  await expect(orders).not.toContainText('Said no');
  const low = page.getByTestId('running-low');
  await expect(low.getByRole('listitem')).toHaveCount(2);
  await expect(low).toContainText('1 kg left');
  await expect(page.getByRole('main').getByRole('link', { name: /New recipe/ })).toHaveCount(1);
  await shot(page, 'home');
  await orders.getByRole('link', { name: 'What to make and buy' }).click();
  await expect(page.getByRole('textbox', { name: /How many to make/ }).first()).toHaveValue('60');
  await page.goto('/dashboard');
  await low.getByRole('link', { name: 'See what to buy' }).click();
  await expect(page.getByTestId('low-stock')).toBeInViewport();
});

test('home: no orders and nothing counted says what goes there, and a failing table does not stop the page', async ({ page }) => {
  await start(page, 'free', { fails: [{ name: 'ingredient_stock', method: 'GET', times: 9 }] });
  await page.goto('/dashboard');
  await expect(page.getByTestId('orders-due')).toContainText('A quote or invoice with a date');
  await expect(page.getByTestId('running-low')).toContainText('Couldn’t load this');
  await expect(page.getByRole('heading', { name: 'Newest recipes' })).toBeVisible();
  await shot(page, 'home-empty');
});

test('recipes: by category and in another order, kept for next time', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/dishes');
  const names = () => page.getByRole('main').getByRole('listitem').locator('p.font-bold, p.font-semibold').evaluateAll((all) => all.map((item) => item.textContent).filter((text) => /cookies|cake/i.test(text)));
  await page.getByLabel('Sort recipes').selectOption('name');
  await expect.poll(async () => (await names())[0]).toContain('Butter cake');
  await shot(page, 'recipes');
  await page.reload();
  await expect(page.getByLabel('Sort recipes')).toHaveValue('name');
  await page.getByLabel('Category', { exact: true }).selectOption('Cookies');
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1);
});

test('ingredients: A to Z, the price of one kilo, and what changed last', async ({ page }) => {
  await start(page, 'hobbyist', { ingredient_price_history: [{ id: 'h1', ingredient_id: 'butter', user_id: user, old_price: 3.2, new_price: 4, old_quantity: 250, old_unit: 'g', new_quantity: 250, new_unit: 'g', changed_at: new Date(Date.now() - 86400000).toISOString() }] });
  await page.goto('/dashboard/library');
  const rows = page.getByTestId('ingredient-row');
  await expect(rows).toHaveCount(5);
  await expect(rows.first()).toContainText('All-purpose flour');
  await expect(rows.nth(1)).toContainText('$16.00 per kg');
  await expect(rows.nth(1)).toContainText('+25%');
  await expect(rows.filter({ hasText: 'Eggs' })).toContainText('$0.30 each');
  await shot(page, 'ingredients');
  await page.getByLabel('Sort ingredients').selectOption('changed');
  await expect(rows.first()).toContainText('Butter');
  await rows.first().getByRole('button').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('inventory: a table, and a sheet of it on a paid plan', async ({ page }) => {
  await start(page, 'hobbyist', { ingredient_stock: [have('flour', 1, 'kg', 5), have('butter', 500, 'g')] });
  await page.goto('/dashboard/stock');
  await expect(page.getByTestId('stock-row')).toHaveCount(5);
  await shot(page, 'inventory');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download inventory as CSV' }).click()]);
  const sheet = await readFile(await download.path(), 'utf8');
  expect(sheet).toContain('Butter,500,g,$8.00,$4.00,250,g');
  expect(download.suggestedFilename()).toMatch(/^costmydish-inventory-.*\.csv$/);
});

test('inventory: the sheet is locked on the free plan', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/stock');
  await page.getByRole('button', { name: /Download inventory/ }).click();
  await expect(page.getByText('Downloads come with Hobbyist and Business')).toBeVisible();
});
