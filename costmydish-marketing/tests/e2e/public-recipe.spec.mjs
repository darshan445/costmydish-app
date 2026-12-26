// The public calculators have the recipe screen of the app: one line per ingredient, prices last, "Write or paste my recipe", a profit she
// wants, and Save in sight. Also the recipe box, fractions, deposit and store margin of the other free tools. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { cards, db, isolate, priceOf } from './helpers.mjs';

let net;
let errors;
test.beforeEach(async ({ page }) => {
  net = await isolate(page);
  errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await db('anon', { recipe: null, recipeTexts: [] });
  await page.addInitScript(() => window.localStorage.setItem('cmd_currency', window.localStorage.getItem('cmd_currency') ?? 'USD'));
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/public-${name}-${test.info().project.name}.png`, fullPage: true });
};
const phone = () => test.info().project.name === '390';
const result = (page) => page.locator('#calculator-result');
const dialog = (page) => page.getByRole('dialog');
const amount = (page, label) => result(page).getByText(label, { exact: true }).locator('..');
const field = (page, name) => page.getByRole('textbox', { name: new RegExp(`^${name}`) });
async function write(page, text, button = 'Write or paste my recipe') {
  await page.getByRole('button', { name: button }).click();
  await dialog(page).getByLabel('Your recipe').fill(text);
  await dialog(page).getByRole('button', { name: 'Read my recipe' }).click();
}
async function signUp(page) {
  const user = `pr-${test.info().project.name}-${test.info().testId}-${Date.now()}`.toLowerCase();
  await page.getByLabel('Your name').fill('Test Baker');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('test-only-123');
  await page.getByRole('button', { name: 'Create free account' }).click();
  return user;
}

test('the example: US units, prices in one list, and the cost the page talks about', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  await expect(cards(page)).toHaveCount(8);
  await expect(cards(page).first().getByLabel('Amount in recipe')).toHaveValue('2');
  await expect(cards(page).first().getByLabel('Amount unit')).toHaveValue('cup');
  await expect(cards(page).first()).toContainText('$5.91 for 5 lb');
  await expect(page.getByTestId('prices').locator('[data-price]')).toHaveCount(8);
  await expect(result(page)).toContainText('8 ingredients costed, $4.51 for the whole recipe');
  await expect(page.locator('main')).toContainText('The batch costs $4.51');
  await expect(amount(page, 'Suggested per piece')).toContainText('$0.63');
  await shot(page, 'example');
  if (phone()) {
    // Nothing to save yet: it is the example
    await expect(page.getByTestId('save-bar').getByRole('button', { name: 'Save' })).toHaveCount(0);
  }
  await page.goto('/food-cost-calculator');
  await expect(result(page)).toContainText('Cost per serving (plate)');
  await expect(result(page)).toContainText('$10.94 for the whole recipe');
});

test('elsewhere the example stays in grams and local money', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('cmd_currency', 'GBP'));
  await page.goto('/recipe-cost-calculator');
  await expect(cards(page).first().getByLabel('Amount in recipe')).toHaveValue('250');
  await expect(cards(page).first().getByLabel('Amount unit')).toHaveValue('g');
  await expect(cards(page).first()).toContainText('£');
});

test('a pasted list replaces the example; prices, a profit in dollars, and all of it goes into the new account', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  await write(page, 'Brown sugar cookies, makes 24\n2½ cups all-purpose flour\n2 sticks butter\n1 cup brown sugar\nSalt to taste');
  await expect(dialog(page).getByTestId('paste-line')).toHaveCount(3);
  await expect(dialog(page)).toContainText('One has no amount in your text');
  await dialog(page).getByRole('button', { name: 'Add 4 ingredients' }).click();
  await expect(cards(page)).toHaveCount(4);
  await expect(page.getByLabel('What are you making?')).toHaveValue('Brown sugar cookies');
  await expect(page.getByLabel('Yield', { exact: false }).first()).toHaveValue('24');
  await expect(page.getByTestId('prices')).toContainText('4 prices to add');
  for (const [index, price, size, unit] of [[0, '5', '5', 'lb'], [1, '4', '1', 'lb'], [2, '3', '2', 'lb'], [3, '1', '26', 'oz']]) {
    const line = await priceOf(cards(page).nth(index));
    await line.getByLabel('Price paid').fill(price);
    await line.getByLabel('Package size').fill(size);
    await line.getByLabel('Package unit').selectOption(unit);
  }
  // Its amount comes last, and it is still asked in teaspoons
  await expect(cards(page).nth(3).getByLabel('Amount unit')).toHaveValue('tsp');
  await cards(page).nth(3).getByLabel('Amount in recipe').fill('½');
  await expect(page.getByTestId('prices')).toContainText('Every price is in');
  await result(page).getByText('Profit $', { exact: true }).click();
  await result(page).getByLabel('Profit per piece').fill('1');
  await expect(result(page).getByTestId('suggested-note')).toContainText('leaves you $1.0');
  await expect(result(page).getByTestId('suggested-note')).toContainText('Your packaging and time aren’t in the cost yet');
  await shot(page, 'pasted');
  if (phone()) {
    await cards(page).nth(1).scrollIntoViewIfNeeded();
    await page.getByTestId('save-bar').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('link', { name: 'Save this free' })).toBeInViewport();
  }
  await page.getByRole('link', { name: 'Save this free' }).click();
  await expect(page).toHaveURL(/\/signup/);
  await signUp(page);
  await expect(page.getByLabel('What are you making?')).toHaveValue('Brown sugar cookies', { timeout: 20_000 });
  await expect(cards(page)).toHaveCount(4);
  await expect(result(page).getByLabel('Profit per piece')).toHaveValue('1');
  expect((await db('anon')).recipeTexts).toEqual([]);
});

const NOTES = 'For the cookies I beat two sticks of butter with a cup and a quarter of brown sugar, then I add two and a half cups of flour and a splash of vanilla. Makes 24';
test('a paragraph without an account: the AI reader answers, amounts are checked', async ({ page }) => {
  await db('anon', { recipe: { status: 200, body: { kind: 'recipe', dish: null, recipes: [{ name: null, makes: '24', ingredients: [{ amount: '2', name: 'sticks of butter' }, { amount: '1 1/4 cups', name: 'brown sugar' }, { amount: '3 cups', name: 'flour' }, { amount: null, name: 'vanilla' }] }] } } });
  await page.goto('/bakery-pricing-calculator');
  await write(page, NOTES);
  await expect(dialog(page).getByTestId('paste-line')).toHaveCount(2);
  await expect(dialog(page)).toContainText('“two sticks of butter”');
  // 3 cups isn't what she wrote
  await expect(dialog(page).getByTestId('paste-amounts')).toContainText('Flour');
  await dialog(page).getByRole('button', { name: 'Add 4 ingredients' }).click();
  await expect(cards(page)).toHaveCount(4);
  expect((await db('anon')).recipeTexts[0].guest).toBe(true);
});

test('a paragraph the AI can’t take: the account reads it, with the same text', async ({ page }) => {
  await db('anon', { recipe: { status: 402, body: { error: 'You have used your free AI reads.', code: 'limit' } } });
  await page.goto('/');
  await write(page, NOTES);
  await expect(dialog(page).getByTestId('needs-account')).toContainText('You have used your free AI reads.');
  await dialog(page).getByRole('link', { name: 'Read it with a free account' }).click();
  await expect(page).toHaveURL(/\/signup/);
  await signUp(page);
  await expect(dialog(page).getByLabel('Your recipe')).toHaveValue(NOTES, { timeout: 20_000 });
  await dialog(page).getByRole('button', { name: 'Cancel' }).click();
  await page.reload();
  await expect(page.getByLabel('What are you making?')).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
});

test('only a dish name goes on to Suggest ingredients in an account; a receipt to the scanner', async ({ page }) => {
  await page.goto('/pricing/cupcakes');
  await write(page, 'Banana bread');
  await dialog(page).getByRole('link', { name: 'Suggest ingredients' }).click();
  await expect(page).toHaveURL(/\/signup/);
  await signUp(page);
  await expect(page.getByLabel('What are you making?')).toHaveValue('Banana bread', { timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'Suggest ingredients' })).toBeVisible();
});

test('the cake calculator has the same lines and its own price', async ({ page }) => {
  await page.goto('/cake-pricing-calculator');
  await expect(page.getByTestId('prices')).toBeVisible();
  await expect(result(page)).toContainText('Price to charge');
  await expect(cards(page).first().getByLabel('Amount unit')).toHaveValue('cup');
  await shot(page, 'cake');
});

test('nutrition, label and converter read a recipe in her own words', async ({ page }) => {
  await page.goto('/recipe-nutrition-calculator');
  await expect(page.getByTestId('nutrition-result')).toBeVisible();
  await expect(page.getByTestId('nutrition-result')).not.toContainText('as salt');
  await expect(page.locator('#calculator')).not.toContainText('kcal');
  await write(page, 'Pancakes, serves 4\n2 cups all-purpose flour\n2 eggs\n1 cup milk');
  await expect(dialog(page)).not.toContainText('price');
  await dialog(page).getByRole('button', { name: 'Add 3 ingredients' }).click();
  await expect(page.getByTestId('recipe-row')).toHaveCount(3);
  await expect(page.getByLabel('Recipe name')).toHaveValue('Pancakes');
  await expect(page.getByTestId('recipe-row').first().getByLabel('Amount used')).toHaveValue('2');
  await shot(page, 'nutrition');

  await page.goto('/food-label-maker');
  await write(page, 'Pancakes\n2 cups all-purpose flour\n2 eggs\n3 handfuls of love');
  await dialog(page).getByRole('button', { name: /^Add \d ingredients$/ }).click();
  await expect(page.getByLabel('Product name')).toHaveValue('Pancakes');
  await expect(page.locator('#calculator')).toContainText('In the recipe: 2 cups. This is the usual weight.');
  await shot(page, 'label');

  await page.goto('/recipe-converter');
  await write(page, 'Pancakes, makes 8\n2 cups all-purpose flour\n2 eggs\n1 stick butter', 'Not a list? Write it any way you like');
  await dialog(page).getByRole('button', { name: 'Add 3 ingredients' }).click();
  await expect(page.getByLabel('Ingredient list, one per line')).toHaveValue('2 cups All-purpose flour\n2 Eggs\n½ cup Butter');
  await expect(page.getByLabel('Recipe makes')).toHaveValue('8');
});

test('small ones: fractions, a deposit that was paid, a store that keeps too little', async ({ page }) => {
  await page.goto('/food-cost-calculator');
  const portion = page.locator('#portion-calculator');
  await portion.getByLabel('Portion size').fill('1/2');
  await portion.getByLabel('Portion unit').selectOption('lb');
  // Half a pound of an $11.99 steak with 10% trim
  await expect(portion.getByText('Cost per portion').locator('..')).toContainText('$6.66');

  await page.goto('/bakery-order-form');
  await field(page, 'Price each').first().fill('120');
  await page.getByText('Invoice', { exact: true }).click();
  await expect(page.getByTestId('deposit-question')).toContainText('Did they pay the $60.00 deposit?');
  await page.getByRole('button', { name: 'Yes, take it off' }).click();
  await expect(page.getByText('Balance due', { exact: true }).locator('..')).toContainText('$60.00');
  await expect(page.getByTestId('deposit-question')).toHaveCount(0);

  await page.goto('/product-pricing-calculator');
  await expect(page.getByTestId('thin-store-margin')).toHaveCount(0);
  await expect(async () => {
    await field(page, 'Retail = wholesale').fill('1.3');
    await field(page, 'Retail = wholesale').fill('1.2');
    await expect(page.getByTestId('thin-store-margin')).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(page.getByTestId('thin-store-margin')).toContainText('A store keeps only 16.7%');
});

test('US dates on the pages', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  await expect(page.locator('main time').first()).toHaveText(/^[A-Z][a-z]+ \d{1,2}, 20\d\d$/);
});
