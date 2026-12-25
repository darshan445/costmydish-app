// The recipe screen: one line per ingredient, missing prices last, the profit she wants, units people use, and Save in sight on a phone.
// Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, cards, db, dishBasics, isolate, refusals, savedNote, signIn, viewSaved } from './helpers.mjs';

let user;
let net;
const crashes = [];
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  crashes.length = 0;
  page.on('pageerror', (error) => crashes.push(String(error)));
  user = `rs-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(crashes).toEqual([]);
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name, info, fullPage = true) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${info.project.name}.png`, fullPage }) : null);
const ing = (id, name, price, size, unit) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: 0 });
const PANTRY = () => ({
  user_settings: [{ user_id: user, currency: 'USD', default_food_cost_percent: 30, unit_system: 'imperial' }],
  profiles: [{ id: user, full_name: 'Sarah', subscription_tier: 'business' }],
  ingredients: [ing('butter', 'Unsalted butter', 14.8, 4, 'lb'), ing('flour', 'Bread flour', 18.99, 25, 'lb'), ing('eggs', 'Eggs', 7.98, 24, 'piece')],
});
const amount = (page, index) => cards(page).nth(index).getByLabel('Amount in recipe');
const unit = (page, index) => cards(page).nth(index).getByLabel('Amount unit');
const price = (page, name) => page.getByRole('group', { name: `Price of ${name}` });
const result = (page) => page.locator('#calculator-result');
/** Types like she does: name, Tab, amount, Enter for the next one. */
async function type(page, rows) {
  await page.getByRole('button', { name: '+ Add ingredient' }).click();
  for (const [index, [name, quantity]] of rows.entries()) {
    const box = cards(page).nth(index).getByLabel('Name', { exact: true });
    await expect(box).toBeFocused();
    await box.fill(name);
    await box.press('Escape');
    await box.press('Tab');
    await expect(amount(page, index)).toBeFocused();
    await amount(page, index).fill(quantity);
    if (index < rows.length - 1) await amount(page, index).press('Enter');
  }
}

test('a recipe typed without the mouse: units follow the name, prices are asked last', async ({ page }, info) => {
  await signIn(page, user, PANTRY());
  await page.goto('/dashboard/calculate');
  await expect(page.getByLabel('What are you making?')).toBeVisible();
  await shot(page, 'screen-1-empty', info);
  await dishBasics(page, 'Brown sugar cookies', '24');
  await type(page, [['Bread flour', '3'], ['butter', '1'], ['Eggs', '2'], ['Kosher salt', '1/2'], ['Vanilla extract', '2'], ['Milk', '1/4']]);
  // cups of flour, cups of butter, eggs by the piece, salt and vanilla by the teaspoon, milk by the cup
  expect(await Promise.all([0, 1, 2, 3, 4, 5].map((index) => unit(page, index).inputValue()))).toEqual(['cup', 'cup', 'each', 'tsp', 'tsp', 'cup']);
  // "butter" is her unsalted butter, so its price comes along
  await expect(cards(page).nth(1)).toContainText('✓ From your Library · $14.80 for 4 lb');
  await expect(cards(page).nth(0)).toContainText('✓ From your Library · $18.99 for 25 lb');
  await expect(cards(page).nth(0).getByLabel('Price paid')).toHaveCount(0);
  const prices = page.getByTestId('prices');
  await expect(prices.getByRole('status')).toHaveText('3 prices to add');
  await expect(price(page, 'Milk').getByLabel('Package size')).toHaveValue('1');
  await expect(price(page, 'Milk').getByLabel('Package unit')).toHaveValue('gallon');
  await expect(price(page, 'Kosher salt').getByLabel('Package size')).toHaveValue('');
  await shot(page, 'screen-2-recipe', info);
  await price(page, 'Milk').getByLabel('Price paid').fill('3.68');
  await price(page, 'Kosher salt').getByLabel('Price paid').fill('3.49');
  await price(page, 'Kosher salt').getByLabel('Package size').fill('48');
  await price(page, 'Vanilla extract').getByLabel('Price paid').fill('8.99');
  await price(page, 'Vanilla extract').getByLabel('Package size').fill('4');
  await expect(prices.getByRole('status')).toHaveText('✓ Every price is in');
  await expect(cards(page).nth(4)).toContainText('$8.99 for 4 fl oz');
  await shot(page, 'screen-3-prices', info);
  await page.getByRole('button', { name: 'Save dish', exact: true }).click();
  await expect(savedNote(page)).toBeVisible();
  const data = await db(user);
  expect(data.recipe_ingredients).toHaveLength(6);
  expect(data.ingredients.find((entry) => entry.name === 'Milk')).toMatchObject({ purchase_price: 3.68, purchase_quantity: 1, purchase_unit: 'gallon' });
});

test('a Library price can be changed here, and another name drops it', async ({ page }) => {
  await signIn(page, user, PANTRY());
  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'Toast', '1');
  await type(page, [['Bread flour', '3']]);
  await amount(page, 0).blur();
  await cards(page).first().getByRole('button', { name: 'Change price' }).click();
  await expect(price(page, 'Bread flour').getByLabel('Price paid')).toBeFocused();
  await price(page, 'Bread flour').getByLabel('Price paid').fill('20.50');
  await expect(price(page, 'Bread flour')).toContainText('Your Library has $18.99 for 25 lb');
  await price(page, 'Bread flour').getByRole('button', { name: 'Use Library price' }).click();
  await expect(page.getByTestId('prices')).toHaveCount(0);
  await cards(page).first().getByLabel('Name', { exact: true }).fill('Bread flour, organic');
  await expect(price(page, 'Bread flour, organic').getByLabel('Price paid')).toHaveValue('');
  await expect(cards(page).first().getByTestId('row-cost')).toHaveText('—');
});

test('the profit she wants sets the price, in percent or dollars, and it is remembered', async ({ page }, info) => {
  await signIn(page, user, PANTRY());
  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'Butter cookies', '12');
  // 4 cups of butter are 2 lb: $7.40, so $0.62 a cookie
  await type(page, [['Unsalted butter', '4']]);
  await expect(result(page).getByText('Suggested per piece').locator('..')).toContainText('$2.06');
  await result(page).getByText('Profit %', { exact: true }).click();
  // It starts from the profit that price leaves, so nothing jumps
  await expect(result(page).getByLabel('Profit you want')).toHaveValue('70');
  await result(page).getByLabel('Profit you want').fill('50');
  await expect(result(page).getByText('Suggested per piece').locator('..')).toContainText('$1.24');
  await expect(result(page).getByTestId('suggested-note')).toContainText('$1.24 covers the $0.62 it costs and leaves you $0.62');
  await expect(result(page).getByTestId('suggested-note')).toContainText('Your packaging and time aren’t in the cost yet');
  await result(page).getByRole('button', { name: 'Add packaging and your time' }).click();
  await result(page).getByLabel('Minutes per batch').fill('30');
  await result(page).getByLabel('Pay per hour').fill('12');
  // $6 of work on 12 cookies: $1.12 each, twice that for 50%
  await expect(result(page).getByText('Full cost per piece').locator('..')).toContainText('$1.12');
  await expect(result(page).getByText('Suggested per piece').locator('..')).toContainText('$2.24');
  await result(page).getByText('Profit $', { exact: true }).click();
  await expect(result(page).getByLabel('Profit per piece')).toHaveValue('1.12');
  await expect(result(page).getByText('Suggested per piece').locator('..')).toContainText('$2.24');
  await result(page).getByLabel('Profit per piece').fill('1.50');
  await expect(result(page).getByText('Suggested per piece').locator('..')).toContainText('$2.62');
  await result(page).getByLabel('Your price per piece').fill('2');
  await expect(result(page)).toContainText('Under the profit you want');
  await result(page).getByLabel('Your price per piece').fill('2.75');
  await expect(result(page)).toContainText('You get the profit you want');
  await expect(result(page).getByText('Profit per piece', { exact: false }).last().locator('..')).toContainText('$1.63 · 59.4%');
  await shot(page, 'screen-4-profit', info);
  await page.getByRole('button', { name: 'Save dish', exact: true }).click();
  await expect(savedNote(page)).toBeVisible();
  let data = await db(user);
  expect(data.recipe_extra_costs[0]).toMatchObject({ profit_type: 'amount', profit_value: 1.5, labour_minutes: 30 });
  expect(data.web_cost_settings[0]).toMatchObject({ profit_type: 'amount', profit_value: 1.5, labour_hourly_rate: 12 });
  // The phone app gets the food cost target that suggests the same $2.62
  expect(Number(data.recipes[0].target_food_cost_percent)).toBe(23.54);
  await viewSaved(page);
  await expect(page.getByText('You want $1.50 profit per piece')).toBeVisible();
  await expect(page.getByTestId('dish-status')).toHaveText('On target');
  await expect(page.getByTestId('cost-summary')).toContainText('Suggested $2.62');
  await shot(page, 'screen-5-dish', info);
  await page.getByRole('link', { name: 'Edit dish' }).click();
  await expect(result(page).getByLabel('Profit per piece')).toHaveValue('1.5');
  // Back to a food cost target: the goal is gone, also for the next dish
  await result(page).getByText('Food cost %', { exact: true }).click();
  await result(page).getByLabel('Food cost target').fill('30');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(savedNote(page)).toBeVisible();
  data = await db(user);
  expect(data.recipe_extra_costs[0]).toMatchObject({ profit_type: null, profit_value: null, labour_minutes: 30 });
  expect(data.web_cost_settings[0]).toMatchObject({ profit_type: null, profit_value: null });
  expect(Number(data.recipes[0].target_food_cost_percent)).toBe(30);
});

test('on a phone Save stays in sight and works from anywhere on the page', async ({ page }, info) => {
  test.skip(info.project.name !== '390' && info.project.name !== '360', 'phones only');
  await signIn(page, user, PANTRY());
  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'Butter cookies', '12');
  await expect(page.getByTestId('save-bar')).toHaveCount(0);
  await type(page, [['Unsalted butter', '4'], ['Eggs', '2'], ['Bread flour', '3']]);
  const bar = page.getByTestId('save-bar');
  await expect(bar).toBeInViewport();
  await expect(bar).toContainText('Cost per piece');
  await expect(bar).toContainText('Suggested');
  await amount(page, 2).focus();
  await page.getByRole('button', { name: 'Set the fraction to ½' }).click();
  await expect(amount(page, 2)).toHaveValue('3½');
  await shot(page, 'phone-1-form', info, false);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(bar).toBeInViewport();
  await bar.getByRole('button', { name: 'Save' }).click();
  await expect(savedNote(page)).toBeVisible();
  await expect(savedNote(page)).toBeInViewport();
  await expect(bar).toHaveCount(0);
  await shot(page, 'phone-2-saved', info, false);
  expect((await db(user)).recipes).toHaveLength(1);
});
