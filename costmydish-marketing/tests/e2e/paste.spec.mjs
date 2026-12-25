// Pasting a recipe into a new dish: read without AI, checked by the person, saved with the cups as typed. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, addIngredient, cards, db, isolate, refusals, savedNote, signIn } from './helpers.mjs';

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
const paste = async (page, text) => {
  await page.goto('/dashboard/calculate');
  await page.getByRole('button', { name: 'I have a recipe: paste it' }).click();
  await dialog(page).getByLabel('Your recipe').fill(text);
  await dialog(page).getByRole('button', { name: 'Read my recipe' }).click();
};

test('a recipe page: seven lines pasted, one price typed, saved with its cups', async ({ page }) => {
  await start(page);
  await page.goto('/dashboard/calculate');
  // Suggest ingredients is still there, as it was
  await expect(page.getByRole('button', { name: 'Suggest ingredients' })).toBeVisible();
  await shot(page, 'paste-1-buttons');
  await paste(page, PAGE);
  await expect(dialog(page)).toContainText('Brown Sugar Cookies · makes 24');
  await expect(dialog(page).getByTestId('paste-line')).toHaveCount(6);
  await expect(dialog(page).getByTestId('paste-line').nth(1)).toContainText('1 cup Unsalted butter');
  await expect(dialog(page).getByTestId('paste-line').nth(1)).toContainText('“1 cup (2 sticks) unsalted butter, softened”');
  await expect(dialog(page).getByText('✓ Price from your Library')).toHaveCount(5);
  await expect(dialog(page)).toContainText('We couldn’t read 1 line');
  await expect(dialog(page).getByTestId('paste-open')).toContainText('“Salt to taste”');
  await expect(dialog(page)).toContainText('We left out 4 other lines');
  await shot(page, 'paste-2-check');
  // The AI wasn't needed
  expect((await db(user)).recipeTexts).toBeUndefined();

  await dialog(page).getByRole('button', { name: 'Skip Salt to taste' }).click();
  await dialog(page).getByRole('button', { name: 'Add 6 ingredients' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Brown Sugar Cookies');
  await expect(page.getByLabel('Yield', { exact: false }).first()).toHaveValue('24');
  await expect(cards(page)).toHaveCount(6);
  await expect(cards(page).nth(2).getByTestId('pasted')).toHaveText('From your recipe: “1 ½ cups packed light brown sugar”');
  await expect(cards(page).nth(2).getByLabel('Used quantity')).toHaveValue('1½');
  await expect(cards(page).nth(2).getByLabel('Used unit')).toHaveValue('cup');
  // 360 g flour $0.60, 226.8 g butter $1.85, 330 g sugar $1.01, 2 eggs $0.67, 2 tsp vanilla $0.48 = $4.61, before the walnuts
  await expect(page.locator('#calculator-result')).toContainText('$4.61');
  // The only thing left to type: what the walnuts cost
  await cards(page).nth(5).getByLabel('Purchased cost').fill('7.99');
  await expect(page.locator('#calculator-result')).toContainText('$5.61');
  await shot(page, 'paste-3-form');
  await page.getByRole('button', { name: 'Save dish', exact: true }).click();
  await expect(savedNote(page)).toContainText('Brown Sugar Cookies');
  const data = await db(user);
  expect(data.recipes[0].name).toBe('Brown Sugar Cookies');
  expect(data.saves[0].p_ingredients.map(({ quantity, unit, notes }) => [quantity, unit, notes])).toEqual([[360, 'g', '3 cup'], [226.8, 'g', '1 cup'], [330, 'g', '1½ cup'], [2, 'each', undefined], [2, 'tsp', undefined], [56.5, 'g', '½ cup']]);
  expect(data.ingredients).toHaveLength(6);
});

test('a line that can’t be read: written again in the window, or taken along with its own words', async ({ page }) => {
  await start(page);
  await paste(page, 'Lemon bars, makes 16\n2 cups bread flour\n3 large eggs plus 1 egg yolk\nZest of 1 lemon');
  await expect(dialog(page)).toContainText('We couldn’t read 2 lines');
  await dialog(page).getByLabel('Write this line again: 3 large eggs plus 1 egg yolk').fill('4 large eggs');
  await dialog(page).getByTestId('paste-open').first().getByRole('button', { name: 'Read' }).click();
  await expect(dialog(page)).toContainText('We couldn’t read 1 line');
  await expect(dialog(page).getByTestId('paste-line').filter({ hasText: 'eggs' })).toContainText('4 Large eggs');
  await dialog(page).getByRole('button', { name: 'Add 3 ingredients' }).click();
  const lemon = cards(page).nth(2);
  await expect(lemon.getByTestId('pasted')).toHaveText('From your recipe: “Zest of 1 lemon”');
  await expect(lemon.getByLabel('Used quantity')).toHaveValue('');
  // Still there after a reload
  await expect(page.getByText('✓ Draft saved')).toBeVisible();
  await page.reload();
  await expect(cards(page).nth(2).getByTestId('pasted')).toHaveText('From your recipe: “Zest of 1 lemon”');
});

const PARAGRAPH = 'My grandma’s cookies: mix 3 cups of bread flour with 1 cup butter and 2 eggs, then add a splash of vanilla and bake. You get 24 cookies.';
test('a paragraph while the AI is off: a clear message, and her text stays', async ({ page }) => {
  await start(page);
  await paste(page, PARAGRAPH);
  await expect(dialog(page).getByRole('alert')).toContainText('Put each one on its own line, like “2 cups flour”');
  await expect(dialog(page).getByLabel('Your recipe')).toHaveValue(PARAGRAPH);
  await shot(page, 'paste-4-off');
  await dialog(page).getByLabel('Your recipe').fill('3 cups bread flour\n1 cup butter');
  await dialog(page).getByRole('button', { name: 'Read my recipe' }).click();
  await expect(dialog(page).getByTestId('paste-line')).toHaveCount(2);
});

test('a paragraph with the AI on: one call, and an amount it made up is taken off', async ({ page }) => {
  await start(page, { recipe: { status: 200, delay: 600, body: { name: 'grandma’s cookies', makes: '24 cookies', ingredients: [{ amount: '3 cups', name: 'bread flour' }, { amount: '1 cup', name: 'butter' }, { amount: '2', name: 'eggs' }, { amount: '1 tsp', name: 'vanilla' }] } } });
  await paste(page, PARAGRAPH);
  await expect(dialog(page)).toContainText('This one is harder to read');
  await expect(dialog(page)).toContainText('grandma’s cookies · makes 24');
  await expect(dialog(page).getByTestId('paste-line')).toHaveCount(3);
  await expect(dialog(page).getByTestId('paste-open')).toContainText('“vanilla”');
  expect((await db(user)).recipeTexts).toEqual([{ text: PARAGRAPH }]);
});

test('pasting into a dish that has ingredients adds to it and keeps its name', async ({ page }) => {
  await start(page);
  await page.goto('/dashboard/calculate');
  await page.getByLabel('What are you making?').fill('My cookies');
  await addIngredient(page, { name: 'Milk', price: '3.68', size: '1', unit: 'gallon', use: '1', useUnit: 'cup' });
  await page.getByRole('button', { name: 'Paste a recipe', exact: true }).click();
  await dialog(page).getByLabel('Your recipe').fill('Other name, makes 12\n2 eggs');
  await dialog(page).getByRole('button', { name: 'Read my recipe' }).click();
  await dialog(page).getByRole('button', { name: 'Add 1 ingredient' }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(page.getByLabel('What are you making?')).toHaveValue('My cookies');
});
