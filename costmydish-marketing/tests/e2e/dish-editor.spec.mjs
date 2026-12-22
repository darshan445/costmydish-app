import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { LIBRARY, OLD_DISH, db, isolate, refusals, signIn } from './helpers.mjs';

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

const SHEET = 'Ingredient\tQty\tUnit\tPrice\tPack size\nFlour\t500\tg\t2.50\t1 kg\nVanilla extract\t10\tml\t\t\n';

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
  await expect(page.getByLabel('Dish name')).toBeVisible();
}
async function paste(page, text) {
  await page.getByLabel('Paste your recipe').fill(text);
  await page.getByRole('button', { name: 'Add these ingredients' }).click();
}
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
  await paste(page, RECIPE);
  await expect(page.getByTestId('paste-summary')).toContainText('5 ingredients added to Chocolate chip cookies');
  await expect(page.getByTestId('paste-summary')).toContainText('3 prices came from your Library. 2 need a price');
  await expect(page.getByLabel('Dish name')).toHaveValue('Chocolate chip cookies');
  await expect(page.getByLabel('How many it makes')).toHaveValue('24');
  await expect(row(page, 'All-purpose flour')).toHaveAttribute('data-needs', 'done');
  await expect(row(page, 'All-purpose flour')).toContainText('From your Library');
  await expect(row(page, 'Baking soda')).toContainText('Needs a price');
  await fitsScreen(page);

  // Unread line: fix it
  const unread = page.getByTestId('unread-lines');
  await expect(unread).toContainText('1 line needs a look');
  await unread.getByRole('button', { name: 'Add ingredient' }).click();
  await expect(unread).toBeVisible();
  await unread.getByRole('textbox').fill('1 tsp salt');
  await unread.getByRole('button', { name: 'Add ingredient' }).click();
  await expect(unread).toBeHidden();

  // Enter walks through the missing prices
  await page.getByLabel('Price you paid for Baking soda').fill('1.20');
  await page.getByLabel('Pack size of Baking soda').fill('200');
  await page.getByLabel('Pack size of Baking soda').press('Enter');
  await expect(page.getByLabel('Price you paid for Granulated sugar')).toBeFocused();
  await page.getByLabel('Price you paid for Granulated sugar').fill('1.50');
  await page.getByLabel('Price you paid for Salt').fill('1');
  await page.getByLabel('Pack size of Salt').fill('500');
  await expect(page.locator('[data-testid=ingredient-row]:not([data-needs=done])')).toHaveCount(0);
  await save(page).click();
  await expect(page.getByTestId('saved-notice')).toContainText('Dish saved.');
  await expect(page.getByRole('heading', { name: 'Chocolate chip cookies' })).toBeVisible();
  await fitsScreen(page);

  const data = await db(user);
  expect(data.recipes).toHaveLength(1);
  expect(data.recipe_ingredients).toHaveLength(6);
  expect(data.recipe_extra_costs).toHaveLength(0);
  await expect.poll(() => events('recipe_pasted').length).toBe(1);
  const { properties } = events('recipe_pasted')[0];
  expect(properties).toMatchObject({ format: 'text', ingredient_count: 5, library_matches: 3, needs_input_count: 2, unread_count: 1 });
  expect(JSON.stringify(properties)).not.toMatch(/butter|cookies/i);
  await expect.poll(() => events('calculator_used').length).toBe(1);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Chocolate chip cookies' })).toBeVisible();
});

test('paste spreadsheet rows', async ({ page }) => {
  await openNew(page, {});
  await paste(page, SHEET);
  await expect(page.getByTestId('ingredient-row')).toHaveCount(2);
  await expect(row(page, 'Vanilla extract')).toContainText('Uses 10 ml');
  await expect(page.getByTestId('paste-summary')).toContainText('2 ingredients added');
  await expect.poll(() => events('recipe_pasted')[0]?.properties.format).toBe('spreadsheet');
  await fitsScreen(page);
});

test('unreadable text says so, undo brings the text back, skip drops a line', async ({ page }) => {
  await openNew(page);
  await paste(page, '???');
  await expect(page.getByText(/couldn’t find ingredients|needs a look/)).toBeVisible();
  await page.reload();
  const again = page.getByRole('button', { name: 'Start a blank dish instead' });
  if (await again.isVisible()) await again.click();
  await paste(page, '200 g butter\nSalt to taste');
  await page.getByRole('button', { name: 'Skip Salt to taste' }).click();
  await expect(page.getByTestId('unread-lines')).toBeHidden();
  await page.getByRole('button', { name: 'Undo paste' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(0);
  await expect(page.getByLabel('Paste your recipe')).toHaveValue('200 g butter\nSalt to taste');
});

test('typing by hand, Library pick with the keyboard, remove', async ({ page }) => {
  await openNew(page);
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
  await expect(row(page, 'Butter')).toContainText('Uses 250 g');
  await page.getByRole('button', { name: 'Remove Sugar' }).click();
  await expect(page.getByTestId('ingredient-row')).toHaveCount(1);
  await page.getByRole('button', { name: 'Edit Butter' }).click();
  await page.getByLabel('Amount of Butter used').fill('500');
  await page.getByRole('button', { name: 'Close Butter' }).click();
  await expect(row(page, 'Butter')).toContainText('$4.00');
  await expect(save(page)).toBeDisabled();
  await expect(result(page)).toContainText(/dish name/);
});

test('save with something missing: left out, kept in this browser, finished later', async ({ page }) => {
  await openNew(page);
  await paste(page, 'Cake\nMakes 8 slices\n200 g butter\n150 g sugar\nSalt to taste');
  await page.getByLabel('Dish name').fill('Butter cake');
  await expect(result(page)).toContainText('Not in this save yet: 1 ingredient without a full price and 1 pasted line to check');
  await save(page).click();
  await expect(page.getByTestId('leftover-notice')).toContainText('2 ingredients aren’t in this cost yet');
  await fitsScreen(page);
  await page.getByRole('link', { name: 'Finish them' }).click();
  await expect(page.getByTestId('unread-lines')).toBeVisible();
  await page.getByRole('button', { name: 'Skip Salt to taste' }).click();
  await page.getByLabel('Price you paid for Sugar').fill('2');
  await save(page, 'Save changes').click();
  await expect(page.getByTestId('saved-notice')).toContainText('Changes saved.');
  await expect(page.getByTestId('leftover-notice')).toBeHidden();
  expect((await db(user)).recipe_ingredients).toHaveLength(2);
});

test('free plan: ingredient limit is shown early and blocks the save', async ({ page }) => {
  const many = Array.from({ length: 19 }, (_, i) => ({ ...LIBRARY[0], id: `i${i}`, name: `Stock item ${i}` }));
  await openNew(page, { ingredients: many });
  await paste(page, '200 g butter\n150 g sugar');
  await expect(page.getByTestId('ingredient-limit')).toContainText('Over the free plan by 1 ingredient');
  await page.getByLabel('Dish name').fill('Cake');
  await page.getByLabel('How many it makes').fill('8');
  await page.getByLabel('Price you paid for Butter').fill('8');
  await page.getByLabel('Price you paid for Sugar').fill('2');
  await save(page).click();
  await expect(result(page).getByRole('alert')).toContainText(/free plan|ingredients/i);
  await fitsScreen(page);
  expect((await db(user)).recipes).toHaveLength(0);
});

test('free plan: dish limit is shown before anything is typed', async ({ page }) => {
  const recipes = [1, 2, 3].map((n) => ({ ...OLD_DISH.recipes[0], id: `r${n}`, name: `Dish ${n}` }));
  await openNew(page, { ingredients: structuredClone(LIBRARY), recipes });
  await expect(page.getByTestId('dish-limit')).toBeVisible();
  await type(page, '200 g butter');
  await page.getByLabel('Dish name').fill('Fourth');
  await page.getByLabel('How many it makes').fill('8');
  await save(page).click();
  await expect(result(page).getByRole('alert')).toBeVisible();
  expect((await db(user)).recipes).toHaveLength(3);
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
  await expect(page.getByTestId('unread-lines')).toBeVisible();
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
