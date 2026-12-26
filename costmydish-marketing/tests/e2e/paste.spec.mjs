// Pasting a recipe into a new dish: read without AI, checked by the person, saved with the cups as typed. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, addIngredient, cards, db, fillCard, isolate, refusals, savedNote, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `pa-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  // The recipe never goes to analytics
  expect(JSON.stringify(net.events.filter((event) => /^recipe_/.test(event.event)).map((event) => event.properties))).not.toMatch(/bread flour|grandma|walnut/i);
});
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png` });
};
const item = (id, name, price, size, unit) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit });
const US = [item('flour', 'Bread flour', 18.99, 25, 'lb'), item('butter', 'Unsalted butter', 14.8, 4, 'lb'), item('eggs', 'Eggs', 7.98, 24, 'piece'), item('brown', 'Light brown sugar', 2.79, 2, 'lb'), item('vanilla', 'Vanilla extract', 22.99, 16, 'fl_oz')];
const start = (page, extra = {}) => signIn(page, user, { ingredients: structuredClone(US), profiles: [{ id: user, full_name: 'Sarah', subscription_tier: 'business' }], user_settings: [{ user_id: user, currency: 'USD', default_food_cost_percent: 30, unit_system: 'imperial' }], ...extra });
const PAGE = 'Brown Sugar Cookies\n\nMakes 24 cookies\nPrep time: 15 min\n\nIngredients\n▢ 3 cups bread flour\n▢ 1 cup (2 sticks) unsalted butter, softened\n▢ 1 ½ cups packed light brown sugar\n▢ 2 large eggs\n▢ 2 tsp vanilla extract\n▢ 1/2 cup chopped walnuts\n▢ Salt to taste\n\nInstructions\n1. Cream the butter and sugar.\n2. Bake at 350°F for 11 minutes.';
const dialog = (page) => page.getByRole('dialog');
const button = (page) => page.getByRole('button', { name: /^Write or paste (my|a) recipe$/ });
const paste = async (page, text) => {
  await page.goto('/dashboard/calculate');
  await button(page).click();
  await read(page, text);
};
const read = async (page, text) => {
  await dialog(page).getByLabel('Your recipe').fill(text);
  await dialog(page).getByRole('button', { name: 'Read my recipe' }).click();
};
const lines = (page) => dialog(page).getByTestId('paste-line');
/** The AI's answer. recipes: [name, makes, [amount, ingredient]...] */
const ai = (...recipes) => ({ recipe: { status: 200, delay: 300, body: { kind: 'recipe', dish: null, recipes: recipes.map(([name, makes, ...ingredients]) => ({ name, makes, ingredients: ingredients.map(([amount, ingredient]) => ({ amount, name: ingredient })) })) } } });
const asked = async () => ((await db(user)).recipeTexts ?? []).length;

test('a recipe page: seven lines pasted, one price typed, saved with its cups', async ({ page }) => {
  await start(page);
  await page.goto('/dashboard/calculate');
  // Suggest ingredients is still there, as it was
  await expect(page.getByRole('button', { name: 'Suggest ingredients' })).toBeVisible();
  await shot(page, 'paste-1-buttons');
  await paste(page, PAGE);
  await expect(dialog(page)).toContainText('Brown Sugar Cookies · makes 24');
  await expect(lines(page)).toHaveCount(6);
  await expect(lines(page).nth(1)).toContainText('1 cup Unsalted butter');
  await expect(lines(page).nth(1)).toContainText('“1 cup (2 sticks) unsalted butter, softened”');
  await expect(dialog(page).getByText('✓ Your saved price')).toHaveCount(5);
  await expect(dialog(page).getByTestId('paste-amounts')).toContainText('One has no amount in your text');
  await expect(dialog(page).getByLabel(/^Keep the \d steps? too|^Keep the step too/)).toBeChecked();
  await shot(page, 'paste-2-check');
  // The AI wasn't needed
  expect(await asked()).toBe(0);

  await dialog(page).getByRole('button', { name: 'Leave out Salt' }).click();
  await dialog(page).getByRole('button', { name: 'Add 6 ingredients' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Brown Sugar Cookies');
  await expect(page.getByLabel('Yield', { exact: false }).first()).toHaveValue('24');
  await expect(cards(page)).toHaveCount(6);
  await expect(cards(page).nth(2).getByLabel('Amount in recipe')).toHaveValue('1½');
  await expect(cards(page).nth(2).getByLabel('Amount unit')).toHaveValue('cup');
  // 360 g flour $0.60, 226.8 g butter $1.85, 330 g sugar $1.01, 2 eggs $0.67, 2 tsp vanilla $0.48 = $4.61, before the walnuts
  await expect(page.locator('#calculator-result')).toContainText('$4.61');
  // The only thing left to type: what the walnuts cost
  const prices = page.getByTestId('prices');
  await expect(prices).toContainText('1 price to add');
  await expect(prices.getByRole('group')).toHaveCount(1);
  await shot(page, 'paste-3-form');
  await fillCard(cards(page).nth(5), { price: '7.99', size: '1', unit: 'lb' });
  await expect(prices).toContainText('✓ Every price is in');
  await expect(page.locator('#calculator-result')).toContainText('$5.61');
  await page.getByRole('button', { name: 'Save recipe', exact: true }).click();
  await expect(savedNote(page)).toContainText('Brown Sugar Cookies');
  const data = await db(user);
  expect(data.recipes[0].name).toBe('Brown Sugar Cookies');
  expect(data.saves[0].p_ingredients.map(({ quantity, unit, notes }) => [quantity, unit, notes])).toEqual([[360, 'g', '3 cup'], [226.8, 'g', '1 cup'], [330, 'g', '1½ cup'], [2, 'each', undefined], [2, 'tsp', undefined], [56.5, 'g', '½ cup']]);
  expect(data.ingredients).toHaveLength(6);
});

test('the AI is off: a line is written again, an amount is typed, the rest comes along', async ({ page }) => {
  await start(page);
  await paste(page, 'Lemon bars, makes 16\n2 cups bread flour\n3 large eggs plus 1 egg yolk\nZest of 1 lemon\nsome sugar');
  await expect(dialog(page)).toContainText('We couldn’t read 1 line');
  await dialog(page).getByLabel('Write this line again: 3 large eggs plus 1 egg yolk').fill('4 large eggs');
  await dialog(page).getByTestId('paste-open').first().getByRole('button', { name: 'Read' }).click();
  await expect(lines(page).filter({ hasText: 'eggs' })).toContainText('4 Large eggs');
  await dialog(page).getByLabel('How much Sugar?').fill('1 1/2 cups');
  await shot(page, 'paste-5-amounts');
  await dialog(page).getByRole('button', { name: 'Add 4 ingredients' }).click();
  const [lemon, sugar] = [cards(page).nth(2), cards(page).nth(3)];
  await expect(lemon.getByTestId('pasted')).toHaveText('You wrote: “Zest of 1 lemon”');
  await expect(lemon.getByLabel('Amount in recipe')).toHaveValue('');
  await expect(sugar.getByLabel('Amount in recipe')).toHaveValue('1½');
  await expect(sugar.getByLabel('Amount unit')).toHaveValue('cup');
  // Still there after a reload
  await expect(page.getByText('✓ Draft saved')).toBeVisible();
  await page.reload();
  await expect(cards(page).nth(2).getByTestId('pasted')).toHaveText('You wrote: “Zest of 1 lemon”');
});

const PARAGRAPH = 'My grandma’s cookies: mix 3 cups of bread flour with 1 cup butter and two eggs, then add a splash of vanilla and half a teaspoon of salt. You get 24 cookies.';
test('a paragraph while the AI can’t be reached: a clear message, and her text stays', async ({ page }) => {
  await start(page);
  await paste(page, PARAGRAPH);
  await expect(dialog(page).getByRole('alert')).toContainText('Put each ingredient on its own line, like “2 cups flour”');
  await expect(dialog(page).getByLabel('Your recipe')).toHaveValue(PARAGRAPH);
  await read(page, '3 cups bread flour\n1 cup butter');
  await expect(lines(page)).toHaveCount(2);
});

test('a paragraph: one call, spoken amounts, and an amount it made up is taken off', async ({ page }) => {
  await start(page, ai(['grandma’s cookies', '24 cookies', ['3 cups', 'bread flour'], ['1 cup', 'butter'], ['two', 'eggs'], ['1 tsp', 'vanilla'], ['half a teaspoon', 'salt']]));
  await paste(page, PARAGRAPH);
  await expect(dialog(page)).toContainText('Working out your recipe');
  await expect(dialog(page)).toContainText('Grandma’s cookies · makes 24');
  await expect(dialog(page)).toContainText('Every amount is copied from what you wrote');
  await expect(lines(page)).toHaveCount(4);
  await expect(lines(page).nth(3)).toContainText('½ tsp Salt');
  await expect(dialog(page).getByTestId('paste-amount')).toContainText('Vanilla extract');
  await shot(page, 'paste-6-paragraph');
  expect((await db(user)).recipeTexts).toEqual([{ text: PARAGRAPH }]);
});

test('only a recipe name goes on to Suggest ingredients, without the AI reader', async ({ page }) => {
  await start(page);
  await paste(page, 'chocolate chip cookies');
  await expect(dialog(page).getByTestId('only-a-name')).toContainText('Chocolate chip cookies is the name of a dish');
  await shot(page, 'paste-7-name');
  expect(await asked()).toBe(0);
  await dialog(page).getByRole('button', { name: 'Suggest ingredients' }).click();
  await expect(dialog(page)).toContainText('Vanilla extract');
  await dialog(page).getByRole('button', { name: /^Add/ }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Chocolate chip cookies');
  await expect(cards(page).first()).toBeVisible();
});

test('something else is not a recipe, and a receipt goes to the scanner', async ({ page }) => {
  await start(page, { recipe: { status: 200, body: { kind: 'other', dish: null, recipes: [] } } });
  const message = 'Hi! Can you make 24 cupcakes for Saturday? My number is 555 0100.';
  await paste(page, message);
  await expect(dialog(page).getByRole('alert')).toContainText('This doesn’t look like a recipe');
  await expect(dialog(page).getByLabel('Your recipe')).toHaveValue(message);
  await shot(page, 'paste-8-other');
  await db(user, { recipe: { status: 200, body: { kind: 'receipt', dish: null, recipes: [] } } });
  await read(page, 'BUTTER UNSLTD 1LB 5.79\nEGGS LG 18CT 5.49\nTOTAL 11.28');
  await expect(dialog(page).getByRole('link', { name: 'Scan it with your ingredients' })).toBeVisible();
});

test('two recipes in one text: she picks one', async ({ page }) => {
  await start(page, ai(['Cookies', '12 cookies', ['2 cups', 'flour'], ['1 cup', 'butter']], ['Brownies', null, ['1 cup', 'cocoa'], ['3', 'eggs']]));
  await paste(page, 'Cookies\nMakes 12 cookies\n2 cups flour\n1 cup butter\n\nBrownies\n1 cup cocoa\n3 eggs\nMakes 9 brownies');
  await expect(page.getByRole('dialog', { name: 'Which recipe?' })).toContainText('We found 2 recipes');
  await shot(page, 'paste-9-two');
  await dialog(page).getByRole('button', { name: /Brownies/ }).click();
  await expect(dialog(page)).toContainText('Check your recipe');
  await expect(lines(page)).toHaveCount(2);
  await dialog(page).getByRole('button', { name: 'Add 2 ingredients' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Brownies');
});

test('pasting into a recipe that has ingredients adds to it and keeps its name', async ({ page }) => {
  await start(page);
  await page.goto('/dashboard/calculate');
  await page.getByLabel('What are you making?').fill('My cookies');
  await addIngredient(page, { name: 'Milk', price: '3.68', size: '1', unit: 'gallon', use: '1', useUnit: 'cup' });
  await button(page).click();
  await read(page, 'Other name, makes 12\n2 eggs');
  await dialog(page).getByRole('button', { name: 'Add 1 ingredient' }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByLabel('What are you making?')).toHaveValue('My cookies');
});
