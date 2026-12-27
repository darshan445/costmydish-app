// The overhead helper, even prices, and cakes of 3 and 4 layers.
import { expect, test } from '@playwright/test';
import { db, isolate, OLD_DISH, refusals, signIn } from './helpers.mjs';

const SHOTS = process.env.SHOTS;
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true }) : null);
const value = (scope, label) => scope.getByText(label, { exact: true }).locator('xpath=following-sibling::span');
const noSideScroll = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);

let net;
let errors;
test.beforeEach(async ({ page }) => {
  net = await isolate(page);
  await page.addInitScript(() => window.localStorage.setItem('cmd_currency', 'USD'));
  errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
});
test.afterEach(() => {
  expect(errors).toEqual([]);
  expect(net.outside).toEqual([]);
});

async function fillBills(helper) {
  await helper.getByLabel('A month').nth(0).fill('250');
  await helper.getByLabel('For business').nth(0).fill('20');
  await helper.getByLabel('A month').nth(1).fill('30');
  await expect(value(helper, 'Bills a month')).toHaveText('$80.00');
  await expect(helper.getByRole('button', { name: 'Use it' })).toBeDisabled();
  await helper.getByLabel('Batches a month').fill('20');
  await expect(value(helper, 'Overhead per batch')).toHaveText('$4.00');
}

test('public calculator: overhead from bills, kept for the next recipe, and an even price', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  const extras = page.getByTestId('public-extra-costs').first();
  await extras.locator('summary').click();
  await extras.getByRole('button', { name: /Work it out from your monthly bills/ }).click();
  const helper = page.getByTestId('overhead-helper');
  await fillBills(helper);
  await helper.getByLabel('Months a year you sell').fill('6');
  await expect(value(helper, 'Overhead per batch')).toHaveText('$8.00');
  await helper.getByLabel('Months a year you sell').fill('13');
  await expect(helper).toContainText('Must be 12 or less');
  await helper.getByLabel('Months a year you sell').fill('12');
  await shot(page, 'overhead-public');
  await noSideScroll(page);
  await helper.getByRole('button', { name: 'Use $4.00' }).click();
  await expect(extras.getByLabel('Overhead per batch')).toHaveValue('4.00');
  await expect(value(extras, 'Added per batch')).toHaveText('$4.00');

  const prices = page.getByTestId('easy-prices').first();
  const first = prices.getByRole('button').first();
  const amount = (await first.textContent()).replace('$', '');
  await first.click();
  await expect(page.getByLabel(/^Your price per/).first()).toHaveValue(amount);
  await expect(first).toHaveAttribute('aria-pressed', 'true');
  await shot(page, 'easy-price-public');

  await page.reload();
  await extras.locator('summary').click();
  await extras.getByRole('button', { name: /Work it out from your monthly bills/ }).click();
  await expect(helper.getByLabel('A month').nth(0)).toHaveValue('250');
  await expect(value(helper, 'Overhead per batch')).toHaveText('$4.00');
  await helper.getByRole('button', { name: 'Close' }).click();
  await expect(helper).toHaveCount(0);
});

test('product pricing: even prices above the retail price', async ({ page }) => {
  await page.goto('/product-pricing-calculator');
  await expect(page.getByTestId('even-prices')).toContainText('Even prices just above it: $');
});

test('cakes: 3 layers in full or slimmer slices, 4 layers count twice', async ({ page }) => {
  await page.goto('/cake-serving-chart');
  await expect(value(page, 'Servings')).toHaveText('60');
  await expect(value(page, 'Batter, two layers each')).toHaveText('about 24 cups');
  await page.getByText('3 layers, 6 in tall', { exact: true }).click();
  await expect(value(page, 'Servings')).toHaveText('60');
  await expect(value(page, 'In slimmer slices')).toHaveText('up to 90');
  await expect(value(page, 'Batter, three layers each')).toHaveText('about 36 cups');
  await shot(page, 'cake-3-layers');
  await noSideScroll(page);
  await page.getByTestId('slim-cakes').getByRole('button').click();
  await expect(value(page, 'Enough for everyone')).toHaveText('in slimmer slices');
  await page.getByRole('button', { name: 'Suggest again' }).click();
  await page.getByText('4 layers, 8 in tall', { exact: true }).click();
  await expect(page.getByText('cut as two cakes on top of each other')).toBeVisible();
  const servings = Number(await value(page, 'Servings').textContent());
  expect(servings).toBeGreaterThanOrEqual(50);
  expect(servings).toBeLessThan(80);
  await shot(page, 'cake-4-layers');
});

test.describe('signed in', () => {
  let user;
  test.beforeEach(async ({ page }, info) => {
    user = `op-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
    // Costs $4.20: 31% food cost gives $13.55
    await signIn(page, user, { ...structuredClone(OLD_DISH), recipes: [{ ...OLD_DISH.recipes[0], target_food_cost_percent: 31 }] });
  });
  test.afterEach(async () => expect(await refusals(user)).toEqual([]));

  test('recipe page: overhead from bills is saved with the recipe', async ({ page }) => {
    await page.goto('/dashboard/dishes/view?id=old-dish');
    await page.getByRole('button', { name: 'Add these costs' }).click();
    await page.getByLabel('Work it out as').selectOption('percent');
    await page.getByRole('button', { name: /Work it out from your monthly bills/ }).click();
    await fillBills(page.getByTestId('overhead-helper'));
    await shot(page, 'overhead-recipe');
    await noSideScroll(page);
    await page.getByRole('button', { name: 'Use $4.00' }).click();
    await expect(page.getByLabel('Work it out as')).toHaveValue('amount');
    await expect(page.getByRole('group', { name: 'Overhead' }).getByRole('textbox', { name: /^Amount/ })).toHaveValue('4.00');
    await page.getByRole('button', { name: /^Save/ }).first().click();
    await expect(page.getByTestId('full-cost')).toContainText('Overhead');
    const saved = (await db(user)).recipe_extra_costs.find((row) => row.recipe_id === 'old-dish');
    expect(saved).toMatchObject({ overhead_type: 'amount', overhead_value: 4 });
  });

  test('recipe form: an even price becomes her price', async ({ page }) => {
    await page.goto('/dashboard/dishes/edit?id=old-dish');
    const prices = page.getByTestId('easy-prices').first();
    await expect(prices).toBeVisible();
    await expect(prices.getByRole('button')).toHaveText(['$13.75', '$14.00']);
    await prices.getByRole('button').first().click();
    await expect(page.getByLabel(/^Your price per/).first()).toHaveValue('13.75');
    await shot(page, 'easy-price-form');
    await noSideScroll(page);
  });

  test('recipe without a price: an even price in one tap', async ({ page }) => {
    const data = await db(user);
    await db(user, { ...data, recipe_selling_formats: data.recipe_selling_formats.map((row) => ({ ...row, selling_price: null })) });
    await page.goto('/dashboard/dishes/view?id=old-dish');
    const card = page.getByTestId('no-price');
    const button = card.getByTestId('easy-prices').getByRole('button', { name: '$13.75' });
    await expect(button).toBeVisible();
    await shot(page, 'easy-price-recipe');
    await button.click();
    await expect(card).toHaveCount(0);
    expect((await db(user)).recipe_selling_formats.find((row) => row.recipe_id === 'old-dish').selling_price).toBe(13.75);
  });
});
