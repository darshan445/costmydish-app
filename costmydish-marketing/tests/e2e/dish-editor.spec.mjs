import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { LIBRARY, OLD_DISH, byHand, db, isolate, refusals, setPrice, signIn } from './helpers.mjs';

const RECIPE = `Chocolate chip cookies

Makes 24 cookies

Ingredients
2 1/4 cups all-purpose flour
1 tsp baking soda
1 cup butter, softened
3/4 cup granulated sugar
2 large eggs
Salt to taste

Method
Mix everything and bake for 10 minutes.`;

const SHEET = 'Ingredient\tQty\tUnit\tPrice paid\tPack size\nFlour\t500\tg\t2.50\t1 kg\nVanilla extract\t10\tml\t\t\n';

let net;
let user;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `e2e-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async () => {
  expect(net.outside, 'requests to other hosts').toEqual([]);
  expect(await refusals(user)).toEqual([]);
});

const row = (page, name) => page.getByTestId('ingredient-row').filter({ hasText: name });
const events = (name) => net.events.filter((event) => event.event === name);
const result = (page) => page.locator('#calculator-result');
const save = (page, name = 'Save dish') => result(page).getByRole('button', { name, exact: true });

async function fitsScreen(page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, 'sideways scrolling').toBeLessThanOrEqual(0);
}
async function openNew(page, data = { ingredients: structuredClone(LIBRARY) }) {
  await signIn(page, user, data);
  await page.goto('/dashboard/calculate');
  await expect(page.getByRole('heading', { name: 'What are you making?' })).toBeVisible();
}
async function fill(page, text) {
  await page.locator('#start-text').fill(text);
  await page.getByRole('button', { name: 'Fill in my recipe' }).click();
}
const paste = async (page, text) => { await fill(page, text); await expect(page.getByTestId('read-summary')).toBeVisible(); };
const openRows = (page) => page.locator('[data-testid=ingredient-row]:not([data-needs=done])');
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize().width}.png`, fullPage: true }) : null);
async function type(page, text) {
  await page.locator('#quick-add').fill(text);
  await page.locator('#quick-add').press('Enter');
}
async function openExtras(page) {
  const toggle = page.getByRole('button', { name: /Packaging, labour and overhead/ });
  if ((await toggle.getAttribute('aria-expanded')) === 'false') await toggle.click();
}
async function fillExtras(page) {
  await openExtras(page);
  const box = page.locator('#extra-costs');
  await box.getByLabel('What').fill('Burger box');
  await box.getByLabel('Cost each').fill('0.60');
  await box.getByLabel('Minutes per batch').fill('20');
  await box.getByLabel('Pay per hour').fill('15');
  await box.getByRole('textbox', { name: /^Amount/ }).fill('0.40');
}

test('paste a recipe: fills the dish, uses Library prices, asks only for the rest, saves and reopens', async ({ page }) => {
  await openNew(page);
  await shot(page, 'start');
  await paste(page, RECIPE);
  const summary = page.getByTestId('read-summary');
  await expect(summary).toContainText('5 ingredients added');
  await expect(summary).toContainText('3 prices came from your Library. 2 need something from you.');
  // The AI is away in this test: the recipe is still read, and it says there are no estimates
  await expect(summary).toContainText('We read this without it');
  await expect(page.getByLabel('Dish name')).toHaveValue('Chocolate chip cookies');
  await expect(page.getByLabel('How many it makes')).toHaveValue('24');
  await expect(row(page, 'All-purpose flour')).toHaveAttribute('data-needs', 'done');
  await expect(row(page, 'All-purpose flour')).toContainText('Your price');
  await expect(row(page, 'Baking soda')).toContainText('Needs price');
  await expect(page.getByTestId('not-costed')).toContainText('Salt to taste · not costed');
  await expect(page.getByTestId('ingredient-row')).toContainText([/flour/i, /soda/i, /butter/i, /sugar/i, /eggs/i]);
  await fitsScreen(page);

  // Not final: no price per piece, no suggested price, and the total says so
  await expect(page.getByTestId('cost-so-far')).toContainText('3 of 5 priced');
  await expect(page.getByTestId('cost-so-far')).toContainText('so far');
  await expect(result(page)).toContainText('Cost per piece—');
  await expect(result(page)).toContainText('Suggested price per piece—');

  // Enter walks through the missing prices, then comes back to the add field
  await setPrice(page, 'Baking soda', '1.20', '200');
  await page.getByLabel('Pack size of Baking soda').press('Enter');
  await expect(page.getByLabel('Price you paid for Granulated sugar')).toBeFocused();
  await page.keyboard.type('1.50');
  await page.keyboard.press('Enter');
  await expect(page.locator('#quick-add')).toBeFocused();
  await expect(openRows(page)).toHaveCount(0);
  await expect(page.getByTestId('cost-so-far')).toHaveCount(0);
  await expect(result(page)).toContainText(/Cost per piece\$/);
  await shot(page, 'list-done');
  await save(page).click();
  await expect(page.getByTestId('saved-notice')).toContainText('Dish saved.');
  await expect(page.getByRole('heading', { name: 'Chocolate chip cookies' })).toBeVisible();
  // Salt to taste is not a missing price
  await expect(page.getByTestId('open-notice')).toHaveCount(0);
  await fitsScreen(page);

  const data = await db(user);
  expect(data.recipes).toHaveLength(1);
  expect(data.recipe_ingredients).toHaveLength(5);
  expect(data.recipe_extra_costs).toHaveLength(0);
  await expect.poll(() => events('recipe_pasted').length).toBe(1);
  const { properties } = events('recipe_pasted')[0];
  expect(properties).toMatchObject({ format: 'text', ai: false, ingredient_count: 5, library_matches: 3, needs_input_count: 2, not_costed_count: 1 });
  expect(JSON.stringify(properties)).not.toMatch(/butter|cookies/i);
  await expect.poll(() => events('calculator_used').length).toBe(1);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Chocolate chip cookies' })).toBeVisible();
});

test('paste spreadsheet rows', async ({ page }) => {
  await openNew(page, {});
  await paste(page, SHEET);
  await expect(page.getByTestId('ingredient-row')).toHaveCount(2);
  await expect(row(page, 'Vanilla extract')).toContainText('10 ml');
  await expect(row(page, 'Flour')).toContainText('$1.25');
  await expect(page.getByTestId('read-summary')).toContainText('2 ingredients added');
  await expect.poll(() => events('recipe_pasted')[0]?.properties.format).toBe('spreadsheet');
  await fitsScreen(page);
});

test('unreadable text says so, undo brings the text back, a line can be removed', async ({ page }) => {
  await openNew(page);
  await fill(page, '???\n!!!');
  await expect(page.getByRole('alert').filter({ hasText: /couldn’t/ })).toBeVisible();
  await expect(page.locator('#start-text')).toHaveValue('???\n!!!');
  await fill(page, '200 g butter\nSalt to taste');
  await page.getByRole('button', { name: 'Remove Salt to taste' }).click();
  await expect(page.getByTestId('not-costed')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(0);
  await expect(page.locator('#start-text')).toHaveValue('200 g butter\nSalt to taste');
});

test('both ways in are on the first screen, and typing starts with one tap', async ({ page }) => {
  await openNew(page);
  for (const name of ['Fill in my recipe', 'Type it myself']) {
    const box = await page.getByRole('button', { name }).boundingBox();
    expect(box.y + box.height, name).toBeLessThan(page.viewportSize().height);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.locator('#start-text').fill('Butter toast');
  await byHand(page);
  await expect(page.locator('#quick-add')).toBeFocused();
  await expect(page.getByLabel('Dish name')).toHaveValue('Butter toast');
  expect((await db(user)).reads).toEqual([]);
});

test('typing by hand, Library pick with the keyboard, edit, remove', async ({ page }) => {
  await openNew(page);
  await byHand(page);
  await type(page, '500 g');
  await expect(page.getByRole('alert').filter({ hasText: /./ }).first()).toBeVisible();
  await expect(page.getByRole('listbox')).toBeHidden();
  await type(page, '200 g sugar');
  await expect(page.getByLabel('Price you paid for Sugar')).toBeFocused();
  await page.keyboard.type('2');
  await page.keyboard.press('Enter');
  await expect(page.locator('#quick-add')).toBeFocused();
  await page.keyboard.type('250 g but');
  await expect(page.getByRole('option', { name: /Butter/ })).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(row(page, 'Butter')).toContainText('$2.00');
  await expect(row(page, 'Butter')).toContainText('250 g');
  await expect(page.locator('#quick-add')).toBeFocused();
  await page.getByRole('button', { name: 'Remove Sugar' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(1);
  await page.getByRole('button', { name: /^Edit Butter/ }).click();
  await page.getByLabel('Amount of Butter used').fill('500');
  await page.getByLabel('Amount of Butter used').press('Enter');
  await expect(row(page, 'Butter')).toContainText('$4.00');
  await expect(save(page)).toBeDisabled();
  await expect(result(page)).toContainText(/dish name/);
  // No made-up yield: the batch has a cost, one piece has none, and saving asks
  await page.getByLabel('Dish name').fill('Butter');
  await expect(result(page)).toContainText('Whole batch$4.00');
  await expect(result(page)).toContainText('Cost per piece—');
  await expect(save(page)).toBeDisabled();
  await result(page).getByRole('button', { name: /How many does it make/ }).click();
  await expect(page.getByLabel('How many it makes')).toBeFocused();
  await page.keyboard.type('8');
  await expect(result(page)).toContainText('Cost per piece$0.50');
  await expect(save(page)).toBeEnabled();
});

test('save with something missing: kept in the account, never shown as the final cost', async ({ page }) => {
  await openNew(page);
  await paste(page, 'Cake\nMakes 8 slices\n200 g butter\n150 g sugar\nSalt to taste');
  await page.getByLabel('Dish name').fill('Butter cake');
  await expect(page.getByTestId('save-open')).toContainText('1 ingredient isn’t finished');
  await shot(page, 'save-open');
  await save(page).click();
  await expect(page.getByTestId('open-notice')).toContainText('Cost so far, 1 ingredient to finish');
  expect((await db(user)).recipe_open_rows[0].rows).toMatchObject([
    { name: 'Sugar', amount: 150, unit: 'g', estimate: null }, { raw_text: 'Salt to taste', reason: 'not_costed' },
  ]);
  // The dish page and the list say the cost isn't complete
  await expect(page.getByText('Cost so far', { exact: true })).toBeVisible();
  await expect(page.getByText('1 of 2 ingredients priced')).toBeVisible();
  await fitsScreen(page);
  await shot(page, 'dish-not-final');
  // No suggested price is stored for a dish that misses an ingredient
  expect((await db(user)).recipe_selling_formats[0].selling_price).toBeNull();
  await page.goto('/dashboard/dishes');
  await expect(page.getByText('1 to finish')).toBeVisible();
  await fitsScreen(page);
  await page.goBack();
  await page.getByRole('link', { name: 'Finish the dish' }).click();
  await setPrice(page, 'Sugar', '2');
  await save(page, 'Save changes').click();
  await expect(page.getByTestId('saved-notice')).toContainText('Changes saved.');
  await expect(page.getByTestId('open-notice')).toBeHidden();
  await expect(page.getByText('Total cost')).toBeVisible();
  expect((await db(user)).recipe_ingredients).toHaveLength(2);
  // Only the line without a cost is left
  expect((await db(user)).recipe_open_rows[0].rows).toHaveLength(1);
});

// ---- The AI reader, with a made-up answer ----

const line = (fields) => ({ raw_text: '', name: '', library_name: null, amount: null, unit: null, to_taste: false, unsure: false, estimate: null, ...fields });
const ANSWER = {
  dish_name: 'Chocolate chip cookies', makes: { count: 24, item: 'cookies' }, amounts_are_suggested: true, truncated: false, allowance: { limit: 5, used: 1, remaining: 4, period: 'total' },
  ingredients: [
    line({ name: 'Flour', library_name: 'All-purpose flour', amount: 280, unit: 'g' }),
    line({ name: 'Brown sugar', amount: 200, unit: 'g', estimate: { price: 3, pack_size: 1, pack_unit: 'kg' } }),
    line({ name: 'Milk', raw_text: 'a splash of milk', unsure: true, estimate: { price: 1, pack_size: 1, pack_unit: 'l' } }),
    line({ name: 'Salt', raw_text: 'Salt to taste', to_taste: true }),
  ],
};
const answer = { status: 200, body: ANSWER };

test('AI: a dish name becomes a list; an estimate never reaches the Library until it is confirmed', async ({ page }) => {
  await openNew(page, { ingredients: structuredClone(LIBRARY), read: answer });
  await expect(page.getByText('5 of 5 AI fills left')).toBeVisible();
  await fill(page, 'chocolate chip cookies');
  const summary = page.getByTestId('read-summary');
  await expect(summary).toContainText('3 ingredients added');
  await expect(summary).toContainText('The amounts are suggestions');
  await expect(row(page, 'All-purpose flour')).toHaveAttribute('data-price', 'own');
  await expect(row(page, 'Brown sugar')).toHaveAttribute('data-price', 'estimate');
  await expect(page.getByTestId('not-costed')).toContainText('Salt to taste');
  await fitsScreen(page);
  await shot(page, 'ai-list');
  expect((await db(user)).reads).toEqual([{ kind: 'name', text: 'chocolate chip cookies', currency: 'USD', region: 'US', unit_system: 'metric', library_names: LIBRARY.map((item) => item.name) }]);

  await row(page, 'Milk').getByRole('button', { name: /^Edit Milk/ }).click();
  await page.getByLabel('Amount of Milk used').fill('100');
  await expect(page.getByTestId('estimate-note')).toContainText('2 of 3 prices are estimates');
  await row(page, 'Brown sugar').getByRole('button', { name: /^Estimate for/ }).click();
  // One tap takes an estimate over, or the person types their own
  await expect(page.getByLabel('Price you paid for Brown sugar')).toBeFocused();
  await page.getByRole('button', { name: 'Use this price' }).click();
  await page.getByLabel('Price you paid for Milk').fill('1.40');
  await page.getByLabel('Price you paid for Milk').press('Enter');
  await expect(page.getByTestId('estimate-note')).toHaveCount(0);
  await save(page).click();
  await expect(page.getByTestId('saved-notice')).toBeVisible();
  const saved = (await db(user)).ingredients;
  expect(saved.find((item) => item.name === 'Milk').purchase_price).toBe(1.4);
  expect(saved.find((item) => item.name === 'All-purpose flour').purchase_price).toBe(2.5);
  expect(saved).toHaveLength(5);
  const filled = events('recipe_filled')[0].properties;
  expect(filled).toMatchObject({ kind: 'name', ai: true, estimate_count: 2 });
  expect(JSON.stringify(filled)).not.toMatch(/cookies|sugar/i);
});

test('AI: paste, fill, save. Estimates stay estimates everywhere, on any device', async ({ page }) => {
  const read = { ...answer, body: { ...ANSWER, ingredients: ANSWER.ingredients.filter((item) => item.name !== 'Milk') } };
  await openNew(page, { ingredients: structuredClone(LIBRARY), read });
  await fill(page, '280 g flour\n200 g brown sugar');
  await expect(page.getByTestId('save-open')).toContainText('1 estimated price stays marked');
  await save(page).click();
  await expect(page.getByTestId('open-notice')).toContainText('Includes 1 estimated price');
  let data = await db(user);
  expect(data.ingredients.map((item) => item.name)).toEqual(LIBRARY.map((item) => item.name));
  expect(data.recipe_ingredients).toHaveLength(1);
  expect(data.recipe_selling_formats[0].selling_price).toBeNull();
  expect(data.recipe_open_rows[0].rows[0]).toMatchObject({ name: 'Brown sugar', amount: 200, unit: 'g', estimate: { price: 3, pack_size: 1, pack_unit: 'kg' } });
  // 280 g of flour at 2.50 a kg and 200 g of sugar at 3.00
  await expect(page.getByText('$1.30').first()).toBeVisible();
  await expect(page.getByRole('row', { name: /Brown sugar/ })).toContainText('Estimated price');
  await shot(page, 'dish-estimates');
  await fitsScreen(page);
  const id = data.recipes[0].id;

  // Nothing is kept in this browser
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => /open-rows|leftovers/.test(key)))).toEqual([]);
  await page.goto('/dashboard/dishes');
  await expect(page.getByText('Includes 1 estimated price')).toBeVisible();
  await page.goto(`/dashboard/dishes/batch?dishes=${id}:48`);
  await expect(page.getByTestId('batch-dish')).toContainText('Includes 1 estimated price');
  await expect(page.getByTestId('shopping-list').getByRole('listitem').filter({ hasText: 'Brown sugar' })).toContainText('Estimated price and pack');
  await fitsScreen(page);

  // Confirming it makes it a Library price
  await page.goto(`/dashboard/dishes/edit?id=${id}`);
  await row(page, 'Brown sugar').getByRole('button', { name: /^Estimate for/ }).click();
  await page.getByRole('button', { name: 'Use this price' }).click();
  await save(page, 'Save changes').click();
  await expect(page.getByTestId('saved-notice')).toBeVisible();
  await expect(page.getByTestId('open-notice')).toHaveCount(0);
  data = await db(user);
  expect(data.ingredients.find((item) => item.name === 'Brown sugar').purchase_price).toBe(3);
  expect(data.recipe_ingredients).toHaveLength(2);
});

test('AI: a new account with an empty Library saves a dish of estimates only', async ({ page }) => {
  const read = { ...answer, body: { ...ANSWER, ingredients: [line({ name: 'Brown sugar', amount: 200, unit: 'g', estimate: { price: 3, pack_size: 1, pack_unit: 'kg' } })] } };
  await openNew(page, { ingredients: [], read });
  await fill(page, 'sugar cookies');
  await save(page).click();
  await expect(page.getByTestId('open-notice')).toContainText('Includes 1 estimated price');
  const data = await db(user);
  expect([data.recipes.length, data.ingredients.length, data.recipe_ingredients.length, data.recipe_open_rows.length]).toEqual([1, 0, 0, 1]);
  expect(data.recipe_selling_formats).toHaveLength(1);
});

test('estimates can’t get around the ingredient limit', async ({ page }) => {
  const many = Array.from({ length: 20 }, (_, i) => ({ ...LIBRARY[0], id: `i${i}`, name: `Stock item ${i}` }));
  const read = { ...answer, body: { ...ANSWER, ingredients: [line({ name: 'Brown sugar', amount: 200, unit: 'g', estimate: { price: 3, pack_size: 1, pack_unit: 'kg' } })] } };
  await openNew(page, { ingredients: many, read });
  await fill(page, 'sugar cookies');
  await save(page).click();
  await expect(page.getByTestId('open-notice')).toBeVisible();
  await page.getByRole('link', { name: 'Add my prices' }).click();
  await row(page, 'Brown sugar').getByRole('button', { name: /^Estimate for/ }).click();
  await page.getByRole('button', { name: 'Use this price' }).click();
  await save(page, 'Save changes').click();
  await expect(page.getByText('would go over the 20 ingredients')).toBeVisible();
  expect((await db(user)).ingredients).toHaveLength(20);
});

test('unfinished ingredients that couldn’t be sent stay in this browser and are sent later', async ({ page }) => {
  await openNew(page, { ingredients: structuredClone(LIBRARY), fails: [{ name: 'recipe_open_rows', method: 'POST', times: 2 }] });
  await paste(page, 'Cake\nMakes 8 slices\n200 g butter\n150 g brown sugar');
  await save(page).click();
  await expect(page.getByTestId('open-notice')).toContainText('We couldn’t send these ingredients to your account yet');
  expect((await db(user)).recipes).toHaveLength(1);
  await page.reload();
  await expect(page.getByTestId('open-notice')).toContainText('1 ingredient to finish');
  await expect(page.getByTestId('open-notice')).not.toContainText('couldn’t send');
  expect((await db(user)).recipe_open_rows[0].rows[0].name).toBe('Brown sugar');
});

test('what an earlier version kept in this browser moves to the account', async ({ page }) => {
  await signIn(page, user, OLD_DISH);
  const id = OLD_DISH.recipes[0].id;
  await page.goto('/dashboard/dishes');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [`cmd-dish-leftovers:${user}:${id}`, JSON.stringify({ v: 1, savedAt: Date.now(), dish: { ingredients: [{ name: 'Vanilla', buyPrice: '', buyQty: '', buyUnit: 'g', useQty: '5', useUnit: 'g', wastePercent: '' }] } })]);
  await page.goto(`/dashboard/dishes/view?id=${id}`);
  await expect(page.getByTestId('open-notice')).toContainText('1 ingredient to finish');
  expect((await db(user)).recipe_open_rows[0].rows[0]).toMatchObject({ name: 'Vanilla', amount: 5, unit: 'g' });
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => /leftovers|open-rows/.test(key)))).toEqual([]);
});

test('AI used up: text is read without it, a name says so and typing still works', async ({ page }) => {
  const used = { limit: 5, used: 5, remaining: 0, period: 'total' };
  await openNew(page, { ingredients: structuredClone(LIBRARY), readAllowance: used, read: { status: 402, body: { error: 'Used up.', code: 'limit', allowance: used } } });
  await fill(page, '200 g butter\n100 g sugar');
  await expect(page.getByTestId('read-summary')).toContainText('You’ve used all your AI fills. We read this without AI');
  await expect(page.getByTestId('ingredient-row')).toHaveCount(2);
  await fitsScreen(page);
});

test('AI slow: it can be cancelled, and a late answer changes nothing', async ({ page }) => {
  await openNew(page, { ingredients: structuredClone(LIBRARY), read: { ...answer, delay: 1500 } });
  await fill(page, 'chocolate chip cookies');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#start-text')).toHaveValue('chocolate chip cookies');
  await page.waitForTimeout(2000);
  await expect(page.getByTestId('ingredient-row')).toHaveCount(0);
  await byHand(page);
  await expect(page.locator('#quick-add')).toBeFocused();
});

test('AI: a photo of a recipe goes through the same picker', async ({ page }) => {
  await openNew(page, { ingredients: structuredClone(LIBRARY), read: { ...answer, body: { ...ANSWER, amounts_are_suggested: false } } });
  await page.getByRole('button', { name: 'Photo', exact: true }).click();
  await shot(page, 'recipe-photo');
  await fitsScreen(page);
  await page.locator('input[type=file][multiple]').setInputFiles(new URL('./files/receipt.png', import.meta.url).pathname);
  await expect(page.getByTestId('read-summary')).toContainText('3 ingredients added');
  await expect(row(page, 'Milk')).toContainText('Recipe says “a splash of milk”');
  const [read] = (await db(user)).reads;
  expect([read.kind, read.files.length, read.files[0].type]).toEqual(['photo', 1, 'image/jpeg']);
});

test('AI: a link that can’t be read says what to do instead', async ({ page }) => {
  await openNew(page, { read: { status: 422, body: { error: 'That website did not let us read the page. Copy the recipe text and paste it instead.', code: 'not_readable' } } });
  await fill(page, 'https://example.com/cake');
  await expect(page.getByText('That website did not let us read the page')).toBeVisible();
  expect((await db(user)).reads[0]).toMatchObject({ kind: 'link', url: 'https://example.com/cake' });
  await fitsScreen(page);
});

test('the example: prices are marked, nothing is saved as yours by accident', async ({ page }) => {
  await openNew(page, {});
  await page.getByRole('button', { name: 'Try an example' }).click();
  await expect(page.getByTestId('read-summary')).toContainText('This is an example with example prices');
  await expect(page.locator('[data-price=own]')).toHaveCount(0);
  await expect(page.getByTestId('save-open')).toContainText('stay marked as estimates');
  expect((await db(user)).reads).toEqual([]);
});

test('free plan: ingredient limit is shown early and blocks the save', async ({ page }) => {
  const many = Array.from({ length: 19 }, (_, i) => ({ ...LIBRARY[0], id: `i${i}`, name: `Stock item ${i}` }));
  await openNew(page, { ingredients: many });
  await paste(page, '200 g butter\n150 g sugar');
  await expect(page.getByTestId('ingredient-limit')).toContainText('Over the free plan by 1 ingredient');
  await page.getByLabel('Dish name').fill('Cake');
  await page.getByLabel('How many it makes').fill('8');
  await setPrice(page, 'Butter', '8');
  await setPrice(page, 'Sugar', '2');
  await save(page).click();
  await expect(result(page).getByRole('alert')).toContainText(/free plan|ingredients/i);
  await fitsScreen(page);
  expect((await db(user)).recipes).toHaveLength(0);
});

test('free plan: dish limit is shown before anything is typed', async ({ page }) => {
  const recipes = [1, 2, 3].map((n) => ({ ...OLD_DISH.recipes[0], id: `r${n}`, name: `Dish ${n}` }));
  await openNew(page, { ingredients: structuredClone(LIBRARY), recipes });
  await expect(page.getByTestId('dish-limit')).toBeVisible();
  await byHand(page);
  await type(page, '200 g butter');
  await page.getByLabel('Dish name').fill('Fourth');
  await page.getByLabel('How many it makes').fill('8');
  await save(page).click();
  await expect(result(page).getByRole('alert')).toBeVisible();
  expect((await db(user)).recipes).toHaveLength(3);
});

test('free plan: a fourth dish of estimates only is stopped too', async ({ page }) => {
  const recipes = [1, 2, 3].map((n) => ({ ...OLD_DISH.recipes[0], id: `r${n}`, name: `Dish ${n}` }));
  const read = { ...answer, body: { ...ANSWER, ingredients: [line({ name: 'Brown sugar', amount: 200, unit: 'g', estimate: { price: 3, pack_size: 1, pack_unit: 'kg' } })] } };
  await openNew(page, { ingredients: [], recipes, read });
  await fill(page, 'sugar cookies');
  await save(page).click();
  await expect(page.getByText('You have reached the 3 dishes included in the free plan.')).toBeVisible();
  const data = await db(user);
  expect([data.recipes.length, data.recipe_open_rows.length]).toEqual([3, 0]);
});

test('autosave: the unsaved dish comes back after a reload', async ({ page }) => {
  await openNew(page);
  await paste(page, RECIPE);
  await fillExtras(page);
  await expect(page.getByText('Draft saved')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(page.getByText('Welcome back')).toContainText('Chocolate chip cookies');
  await expect(page.getByTestId('ingredient-row')).toHaveCount(5);
  await expect(page.getByTestId('not-costed')).toBeVisible();
  await expect(page.locator('#extra-costs').getByLabel('What')).toHaveValue('Burger box');
  await page.getByRole('button', { name: 'Start a blank dish instead' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(0);
});

test('calculator to sign-up: the dish is brought over and saves', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  await page.getByLabel('What are you making?').fill('Handoff cookies');
  await fitsScreen(page);
  await page.getByRole('link', { name: 'Save this free' }).click();
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('test-only-123');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByTestId('handoff-notice')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Dish name')).toHaveValue('Handoff cookies');
  await expect(page.locator('[data-testid=ingredient-row]:not([data-needs=done])')).toHaveCount(0);
  await save(page).click();
  await expect(page.getByTestId('saved-notice')).toBeVisible();
  expect((await db(user.toLowerCase())).recipes).toHaveLength(1);
});

test('old dish: opens as before, food cost is unchanged by extra costs, real profit is $3.80', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'business' }] });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await expect(page.getByText('30.0%').first()).toBeVisible();
  await expect(page.getByTestId('full-cost')).toBeHidden();
  await fitsScreen(page);
  const csvWithout = await downloadCsv(page);
  expect(csvWithout).not.toContain('FULL COST');

  await page.getByRole('link', { name: 'Add these costs' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(2);
  await fillExtras(page);
  await expect(page.getByTestId('full-cost')).toContainText('$3.80');
  await expect(page.locator('#extra-costs')).toContainText('website only');
  await fitsScreen(page);
  await save(page, 'Save changes').click();
  await expect(page.getByTestId('full-cost')).toContainText('$3.80');
  await expect(page.getByTestId('full-cost')).toContainText('$10.20');
  await expect(page.getByTestId('full-cost')).toContainText('website only');
  await expect(page.getByText('30.0%').first()).toBeVisible();
  await fitsScreen(page);

  const csv = await downloadCsv(page);
  expect(csv).toContain('FULL COST,$10.20,$10.20');
  expect(csv).toContain('$3.80');
  await expect.poll(() => events('extra_costs_saved').length).toBe(1);
  expect(JSON.stringify(events('extra_costs_saved')[0].properties)).not.toMatch(/burger/i);

  // The hourly pay is remembered for the next dish
  await page.goto('/dashboard/calculate');
  await byHand(page);
  await openExtras(page);
  await expect(page.locator('#extra-costs').getByLabel('Pay per hour')).toHaveValue('15');
});

async function downloadCsv(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download CSV' }).click()]);
  return readFile(await download.path(), 'utf8');
}

test('PDF sheet includes the full cost', async ({ page }) => {
  await signIn(page, user, {
    ...structuredClone(OLD_DISH),
    profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'business' }],
  });
  await page.goto('/dashboard/dishes/edit?id=old-dish#extra-costs');
  await fillExtras(page);
  await save(page, 'Save changes').click();
  await expect(page.getByTestId('saved-notice')).toBeVisible();
  // Keep what is sent to the print window
  await page.evaluate(() => {
    window.printed = '';
    new MutationObserver((changes) => changes.forEach((change) => change.addedNodes.forEach((node) => {
      if (node.tagName !== 'IFRAME') return;
      const read = () => { window.printed = node.srcdoc || node.contentDocument?.documentElement.outerHTML || window.printed; };
      read();
      node.addEventListener('load', read);
    }))).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole('button', { name: 'Download PDF' }).click();
  await expect.poll(() => page.evaluate(() => window.printed)).toContain('Full cost and real profit');
  expect(await page.evaluate(() => window.printed)).toContain('$3.80');
});

test('extra costs fail to save: the dish is saved, it says so, and trying again works', async ({ page }) => {
  await openNew(page);
  await byHand(page);
  await type(page, '200 g butter');
  await page.getByLabel('Dish name').fill('Butter box');
  await page.getByLabel('How many it makes').fill('4');
  await fillExtras(page);
  await db(user, { fails: [{ name: 'recipe_extra_costs', method: 'POST', times: 1 }] });
  await save(page).click();
  await expect(result(page).getByRole('alert')).toContainText('“Butter box” is saved, but the packaging, labour and overhead are not');
  await fitsScreen(page);
  let data = await db(user);
  expect(data.recipes).toHaveLength(1);
  expect(data.recipe_extra_costs).toHaveLength(0);
  await result(page).getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('saved-notice')).toBeVisible();
  data = await db(user);
  expect(data.recipes).toHaveLength(1);
  expect(data.recipe_extra_costs).toHaveLength(1);
});

test('extra costs fail to load: the dish still opens and an edit keeps them', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), fails: [{ name: 'recipe_extra_costs', method: 'GET', times: 20 }] });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await expect(page.getByText('Couldn’t load the packaging')).toBeVisible();
  await page.goto('/dashboard/dishes/edit?id=old-dish');
  await page.getByLabel('Dish name').fill('House burger XL');
  await save(page, 'Save changes').click();
  await expect(page.getByTestId('saved-notice')).toBeVisible();
  expect((await db(user)).calls.filter((call) => /^(POST|PATCH|DELETE) recipe_extra_costs/.test(call))).toEqual([]);
});

test('packaging that is already an ingredient gets a note', async ({ page }) => {
  await openNew(page);
  await byHand(page);
  await type(page, '1 cake box');
  await openExtras(page);
  await expect(page.locator('#extra-costs')).toContainText('already in your ingredients');
});

test('delete a dish', async ({ page }) => {
  await signIn(page, user, structuredClone(OLD_DISH));
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await page.getByRole('button', { name: /^Delete/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/dishes$/);
  const data = await db(user);
  expect(data.recipes.filter((recipe) => !recipe.is_archived)).toHaveLength(0);
});

// ---- Speaking, with a stand-in for the browser's speech recognition ----

const fakeSpeech = (page, script = {}) => page.addInitScript((plan) => {
  window.SpeechRecognition = class {
    start() {
      window.listener = this;
      if (plan.error) setTimeout(() => { this.onerror({ error: plan.error }); this.onend(); }, 20);
    }
    stop() { this.stopped = true; this.onend(); }
    abort() { this.onend?.(); }
  };
  window.say = (...phrases) => window.listener.onresult({ results: phrases.map((transcript) => [{ transcript }]) });
}, script);

test('speak: words appear in the box, nothing is sent until the person fills in', async ({ page }) => {
  await fakeSpeech(page);
  await openNew(page);
  await page.locator('#start-text').fill('Cookies');
  const speak = page.getByRole('button', { name: 'Speak' });
  await speak.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Listening.')).toBeVisible();
  await expect(page.getByText('Your browser may send the sound')).toBeVisible();
  await page.evaluate(() => window.say('two cups flour'));
  await expect(page.locator('#start-text')).toHaveValue('Cookies two cups flour');
  await page.evaluate(() => window.say('two cups all-purpose flour', 'one cup butter three eggs makes twenty four cookies'));
  await expect(page.locator('#start-text')).toHaveValue('Cookies two cups all-purpose flour one cup butter three eggs makes twenty four cookies');
  await shot(page, 'speak');
  await fitsScreen(page);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByText('Listening.')).toBeHidden();
  expect((await db(user)).reads).toEqual([]);
  await expect(page.getByTestId('ingredient-row')).toHaveCount(0);
  await page.getByRole('button', { name: 'Fill in my recipe' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(3);
  await expect(page.getByLabel('Dish name')).toHaveValue('Cookies');
  await expect(page.getByLabel('How many it makes')).toHaveValue('24');
});

test('speak: a blocked microphone says so, and typing goes on', async ({ page }) => {
  await fakeSpeech(page, { error: 'not-allowed' });
  await openNew(page);
  await page.getByRole('button', { name: 'Speak' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'The microphone is blocked' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Speak' })).toBeVisible();
  await page.locator('#start-text').fill('200 g butter');
  await expect(page.getByRole('button', { name: 'Fill in my recipe' })).toBeEnabled();
});

test('speak: hidden where the browser can’t listen', async ({ page }) => {
  await page.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
  await openNew(page);
  await expect(page.getByRole('button', { name: 'Speak' })).toHaveCount(0);
});
