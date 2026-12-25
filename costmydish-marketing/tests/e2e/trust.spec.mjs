// The numbers a baker checks first: price history, the cost on top of a dish, cups and fractions, and OZ on a receipt. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, cards, db, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  await page.addInitScript(() => window.localStorage.setItem('cmd_currency', 'USD'));
  user = `tr-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};

const item = (id, name, price, size, unit) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit });
const COOKIES = {
  ingredients: [item('flour', 'Bread flour', 16.5, 25, 'lb'), item('butter', 'Unsalted butter', 14.8, 4, 'lb'), item('vanilla', 'Vanilla extract', 18, 12, 'fl_oz')],
  recipes: [{ id: 'cookies', name: 'Brown sugar cookies', category: 'dessert', target_food_cost_percent: 30, is_archived: false, created_at: '2026-10-02T00:00:00Z', updated_at: '2026-10-02T00:00:00Z' }],
  recipe_ingredients: [
    { id: 'r1', recipe_id: 'cookies', ingredient_id: 'flour', quantity: 360, unit: 'g', notes: '3 cup' },
    { id: 'r2', recipe_id: 'cookies', ingredient_id: 'butter', quantity: 226.8, unit: 'g', notes: '1 cup' },
    { id: 'r3', recipe_id: 'cookies', ingredient_id: 'vanilla', quantity: 2, unit: 'tsp' },
  ],
  recipe_selling_formats: [{ id: 'f1', recipe_id: 'cookies', name: 'main', unit_quantity: 24, selling_price: 2.07, is_default: true, selling_unit_id: 'unit-piece', created_at: '2026-10-02T00:00:00Z' }],
  recipe_extra_costs: [{ recipe_id: 'cookies', packaging: [{ name: 'Bag', cost: 0.45, quantity: 1, per: 'item' }, { name: 'Sticker', cost: 0.15, quantity: 1, per: 'item' }], labour_minutes: 60, labour_hourly_rate: 20, overhead_type: 'amount', overhead_value: 2 }],
};
const start = (page, extra = {}) => signIn(page, user, { ...structuredClone(COOKIES), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'hobbyist' }], ...extra });

test('price history compares prices per pound', async ({ page }) => {
  await start(page, { ingredient_price_history: [
    { id: 'h2', ingredient_id: 'butter', old_price: 14.8, old_quantity: 4, old_unit: 'lb', new_price: 4.37, new_quantity: 1, new_unit: 'lb', changed_at: '2026-12-25T12:25:00Z' },
    { id: 'h1', ingredient_id: 'butter', old_price: 15.2, new_price: 14.8, changed_at: '2026-11-02T12:25:00Z' },
  ] });
  await page.goto('/dashboard/library');
  await page.getByRole('button', { name: /^Unsalted butter/ }).click();
  await page.getByRole('button', { name: /Price history/ }).click();
  const dialog = page.getByRole('dialog');
  const [newest, old] = [dialog.getByRole('listitem').first(), dialog.getByRole('listitem').last()];
  await expect(newest).toContainText('$3.70');
  await expect(newest).toContainText('$4.37 per lb');
  await expect(newest).toContainText('$14.80 for 4 lb, then $4.37 for 1 lb');
  await expect(newest).toContainText('↑ 18.1%');
  await expect(old).toContainText('The pack size wasn’t recorded back then');
  await expect(old).not.toContainText('%');
  await shot(page, 'history');
});

test('one cost at the top of a recipe and in the list, cups as typed', async ({ page }) => {
  await start(page);
  await page.goto('/dashboard/dishes/view?id=cookies');
  const top = page.getByTestId('cost-summary');
  // $0.52 flour + $1.85 butter + $0.50 vanilla = $2.87; with $14.40 packaging, $20 labor and $2 overhead $39.27 for 24
  await expect(top).toContainText('Full cost per piece');
  await expect(top).toContainText('$1.64');
  await expect(top).toContainText('Ingredients $0.12, everything else $1.52');
  await expect(top).toContainText('Real profit per piece');
  await expect(top).toContainText('$0.43');
  await expect(page.getByTestId('full-cost').locator('tfoot')).toContainText('$1.64');
  const flour = page.getByRole('row', { name: /Bread flour/ });
  await expect(flour).toContainText('3 cups');
  await expect(flour).toContainText('360 g');
  await expect(page.getByRole('row', { name: /Vanilla/ })).toContainText('2 tsp');
  await shot(page, 'dish');
  await page.goto('/dashboard/dishes');
  await expect(page.getByRole('link', { name: /Brown sugar cookies/ })).toContainText('$1.64');
  await page.goto('/dashboard/dishes/batch?dishes=cookies:60');
  await expect(page.getByRole('row', { name: /Bread flour/ })).toContainText('7½ cups (900 g)');
  await shot(page, 'batch');
});

test('a recipe without packaging or labor says so', async ({ page }) => {
  await start(page, { recipe_extra_costs: [] });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByTestId('cost-summary')).toContainText('Ingredients per piece');
  await expect(page.getByTestId('cost-summary')).toContainText('Packaging, labor and overhead not added yet');
  await shot(page, 'dish-plain');
});

test('fractions are typed or tapped, saved in grams, and come back as cups', async ({ page }) => {
  await start(page);
  await page.goto('/dashboard/dishes/edit?id=cookies');
  const [flour, butter] = [cards(page).nth(0), cards(page).nth(1)];
  await expect(flour.getByLabel('Amount in recipe')).toHaveValue('3');
  await expect(flour.getByLabel('Amount unit')).toHaveValue('cup');
  // The form shows the same cost as the dish page
  await expect(page.locator('a[href="#calculator-result"]')).toContainText('Full cost per piece$1.64');
  await expect(page.locator('#calculator-result')).toContainText('Ingredients per piece$0.12');
  await flour.getByLabel('Amount in recipe').fill('1 1/2');
  await expect(flour.getByTestId('converted')).toHaveText('about 180 g');
  await expect(flour).not.toContainText('Enter a valid quantity');
  // Buttons on a touch screen; a keyboard has its own "/"
  const touch = page.viewportSize().width < 1024;
  const fraction = async (glyph, typed) => {
    await butter.getByLabel('Amount in recipe').focus();
    if (touch) await butter.getByRole('button', { name: `Set the fraction to ${glyph}` }).click();
    else await butter.getByLabel('Amount in recipe').fill(typed);
  };
  await fraction('½', '1½');
  await expect(butter.getByLabel('Amount in recipe')).toHaveValue('1½');
  await butter.getByLabel('Amount in recipe').fill('');
  await fraction('¾', '¾');
  await expect(butter.getByTestId('converted')).toContainText('about 170.1 g');
  await shot(page, 'edit');
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect.poll(async () => (await db(user)).saves.length).toBe(1);
  const sent = (await db(user)).saves[0].p_ingredients;
  expect(sent.map(({ quantity, unit, notes }) => [quantity, unit, notes])).toEqual([[180, 'g', '1 1/2 cup'], [170.1, 'g', '¾ cup'], [2, 'tsp', undefined]]);
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByRole('row', { name: /Bread flour/ })).toContainText('1½ cups');
  await page.goto('/dashboard/dishes/edit?id=cookies');
  await expect(cards(page).nth(0).getByLabel('Amount in recipe')).toHaveValue('1 1/2');
});

test('VANILLA EXT PURE 16OZ is fluid ounces, and the recipe keeps its cost', async ({ page }) => {
  await start(page, { scan: { status: 200, body: { store: 'Test Warehouse Club', date: '2026-12-24', currency: 'USD', truncated: false, allowance: { limit: 20, used: 1, remaining: 19, period: 'month' },
    items: [{ raw_text: 'VANILLA EXT PURE 16OZ', name: 'Vanilla extract', kind: 'food', packs: 1, pack_size: 16, pack_unit: 'oz', line_total: 22.99, unsure: false }] } } });
  await page.goto('/dashboard/library/scan');
  await page.locator('input[type=file][multiple]').setInputFiles(new URL('./files/receipt.png', import.meta.url).pathname);
  await page.getByRole('button', { name: 'Read this receipt' }).click();
  const row = page.getByTestId('receipt-row');
  await expect(row).toHaveAttribute('data-status', 'ready');
  await expect(row.getByTestId('new-price')).toContainText('$22.99 for 16 fl oz');
  await expect(row).toContainText('We read OZ as fluid ounces');
  await shot(page, 'receipt');
  await page.getByTestId('save-bar').getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('heading', { name: 'Receipt saved' })).toBeVisible();
  expect((await db(user)).ingredients.find((entry) => entry.id === 'vanilla')).toMatchObject({ purchase_price: 22.99, purchase_quantity: 16, purchase_unit: 'fl_oz' });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByTestId('cost-summary')).toContainText('Full cost per piece');
  await expect(page.getByTestId('cost-summary')).not.toContainText('—');
});
