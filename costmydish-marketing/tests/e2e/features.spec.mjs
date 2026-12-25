// Every feature on its own: menu, home, "Which dish?", labels and nutrition without prices, batches.
import { expect, test } from '@playwright/test';
import { BAKERY } from './fixtures.mjs';
import { cards, db, fillCard, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `f-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const profile = (tier) => ({ profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }] });
const start = (page, tier, extra = {}) => signIn(page, user, { ...structuredClone(BAKERY), ...profile(tier), ...extra });
const startEmpty = (page, tier = 'free', extra = {}) => signIn(page, user, { ...profile(tier), ...extra });
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize().width}.png`, fullPage: true }) : null);
const recipes = async () => (await db(user)).web_light_recipes;
async function typeRecipe(page, name, rows) {
  await page.getByLabel('Recipe name').fill(name);
  for (const [index, [ingredient, amount]] of rows.entries()) {
    if (index >= await page.getByTestId('recipe-row').count()) await page.getByRole('button', { name: '+ Add ingredient' }).click();
    await page.getByTestId('recipe-row').nth(index).getByLabel('Ingredient', { exact: true }).fill(ingredient);
    await page.getByTestId('recipe-row').nth(index).getByLabel('Amount used').fill(amount);
  }
}
const light = (n, more = {}) => ({ id: `light-${n}`, user_id: user, name: `Recipe ${n}`, rows: [{ id: 'i1', name: 'Butter', amount: '200', unit: 'g' }, { id: 'i2', name: 'Sugar', amount: '100', unit: 'g' }], label: null, nutrition: null, dish_id: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z', ...more });

test('menu: every feature has its own place', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'What do you want to do?' })).toBeVisible();
  await shot(page, 'home-dishes');
  const phone = page.viewportSize().width < 1024;
  const nav = page.getByRole('navigation', { name: 'Dashboard' }).filter({ visible: true });
  for (const [label, heading] of [[phone ? 'Quotes' : 'Quotes & invoices', 'Quotes & invoices'], ['Labels', 'Labels'], ['Nutrition', 'Nutrition'], ['Scale & shopping list', 'Scale & shopping list'], ['Inventory', 'Inventory'], ['Ingredients', 'Ingredients'], ['Settings', 'Settings']]) {
    if (phone && label !== 'Quotes') {
      await nav.getByRole('button', { name: 'More' }).click();
      if (label === 'Labels') await shot(page, 'more-menu');
    }
    await nav.getByRole('link', { name: label, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
    if (phone) await expect(page.locator('#more-menu')).toHaveCount(0);
  }
});

test('first time, no recipe: a label from only ingredients and amounts, then prices, then a recipe with that label', async ({ page }) => {
  await startEmpty(page);
  await page.goto('/dashboard');
  await shot(page, 'home-new');
  await page.getByRole('main').getByRole('link', { name: /Make a food label/ }).click();
  const make = page.getByRole('main').getByRole('link', { name: /^\+? ?(New|Make).*label/i });
  await expect(make).toBeVisible();
  await shot(page, 'labels-empty');
  await make.click();
  await expect(page.getByRole('link', { name: /Type the ingredients/ })).toBeVisible();
  await shot(page, 'label-start');
  await page.getByRole('link', { name: /Type the ingredients/ }).click();
  await typeRecipe(page, 'Shortbread', [['Butter', '200'], ['All-purpose flour', '300']]);
  await shot(page, 'label-new');
  await page.getByRole('button', { name: /Continue|Next|Make the label|Save/ }).first().click();
  await expect(page.getByTestId('light-bar')).toBeVisible();
  await expect.poll(async () => (await recipes()).length).toBe(1);
  expect((await db(user)).recipes).toHaveLength(0);
  await page.getByLabel(/I checked/).check();
  await page.getByRole('button', { name: 'Save label' }).click();
  await expect.poll(async () => (await recipes())[0].label?.checked_at ?? null).not.toBeNull();
  await shot(page, 'label-light');

  // In the list, but not a dish that costs nothing
  await page.goto('/dashboard/labels');
  await expect(page.getByRole('link', { name: /Shortbread/ })).toBeVisible();
  await page.goto('/dashboard/dishes');
  await expect(page.getByText('Shortbread')).toHaveCount(0);

  await page.goto('/dashboard/labels');
  await page.getByRole('link', { name: /Shortbread/ }).click();
  await page.getByRole('button', { name: 'Add prices to see what it costs' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Shortbread');
  await expect(cards(page)).toHaveCount(2);
  await page.getByLabel('Yield', { exact: false }).first().fill('12');
  await fillCard(cards(page).nth(0), { price: '8', size: '1', unit: 'kg' });
  await fillCard(cards(page).nth(1), { price: '2', size: '1', unit: 'kg' });
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await page.waitForURL(/dishes\/label/);
  await expect(page.getByLabel(/I checked/)).toBeChecked();
  const now = await db(user);
  expect(now.recipes).toHaveLength(1);
  expect(now.web_light_recipes[0].dish_id).toBe(now.recipes[0].id);
  expect(now.recipe_labels).toHaveLength(1);
  // The same ingredients and amounts: still checked
  expect(now.recipe_labels[0].checked_at).not.toBeNull();
  await page.goto('/dashboard/labels');
  await expect(page.getByRole('link', { name: /Shortbread/ })).toHaveCount(1);
});

test('nutrition without prices: servings, saved, and in the batch page as amounts only', async ({ page }) => {
  await startEmpty(page);
  await page.goto('/dashboard/nutrition/edit');
  await typeRecipe(page, 'Granola', [['Rolled oats', '400'], ['Honey', '100']]);
  await page.getByRole('button', { name: /Continue|Next|See|Save/ }).first().click();
  await expect(page.getByTestId('light-bar')).toBeVisible();
  await page.getByLabel(/[Ss]ervings/).first().fill('8');
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect.poll(async () => Number((await recipes())[0]?.nutrition?.record?.servings) || 0).toBe(8);
  await shot(page, 'nutrition-light');
  await page.goto('/dashboard/nutrition');
  await expect(page.getByRole('link', { name: /Granola/ })).toBeVisible();
  await page.goto('/dashboard/batch');
  await page.getByRole('link', { name: /Granola/ }).click();
  await page.getByRole('button', { name: '3×' }).click();
  await expect(page.getByTestId('batch-dish')).toContainText('1.2 kg');
  await expect(page.getByTestId('batch-dish')).toContainText('no prices');
  await expect(page.getByTestId('batch-dish')).not.toContainText('$');
  await shot(page, 'batch-recipe');
});

test('which recipe: pick a saved one, or make one and go straight on', async ({ page }) => {
  await start(page, 'business');
  for (const [path, to] of [['/dashboard/labels/new', /dishes\/label\?id=cookies/], ['/dashboard/nutrition/new', /dishes\/nutrition\?id=cookies/], ['/dashboard/batch', /dishes\/batch/]]) {
    await page.goto(path);
    await expect(page.getByRole('region', { name: 'Your recipes' })).toBeVisible();
    if (path.includes('labels')) await shot(page, 'which-dish');
    await page.getByRole('link', { name: /Chocolate chip cookies/ }).click();
    await page.waitForURL(to);
  }
  await page.goto('/dashboard/batch');
  await page.getByRole('link', { name: '+ New recipe' }).click();
  await expect(page.getByTestId('coming-back')).toBeVisible();
});

test('limit of recipes without prices: said before typing, and the old ones stay', async ({ page }) => {
  await startEmpty(page, 'free', { web_light_recipes: [light(1), light(2), light(3)] });
  await page.goto('/dashboard/labels/edit');
  await expect(page.getByLabel('Recipe name')).toHaveCount(0);
  await expect(page.getByText(/3 recipes/).first()).toBeVisible();
  await shot(page, 'light-limit');
  await page.goto('/dashboard/labels/edit?id=light-1');
  await expect(page.getByTestId('light-bar')).toBeVisible();
});

test('a second recipe starts empty, also after a reload of the first', async ({ page }) => {
  await start(page, 'business', { web_light_recipes: [light(1)] });
  await page.goto('/dashboard/labels/edit?id=light-1');
  await expect(page.getByTestId('light-bar')).toBeVisible();
  await page.getByRole('link', { name: 'Back to labels' }).click();
  await page.getByRole('main').getByRole('link', { name: /new|make/i }).first().click();
  await page.getByRole('link', { name: /Type the ingredients/ }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('');
});
