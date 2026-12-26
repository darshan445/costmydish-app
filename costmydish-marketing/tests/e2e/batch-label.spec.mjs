// Make a batch (scaling, shopping list) and the food label of a saved dish.
import { expect, test } from '@playwright/test';
import { BAKERY } from './fixtures.mjs';
import { OLD_DISH, db, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `bl-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  // Nothing is ever wider than the screen
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

const bakery = (tier, extra = {}) => ({ ...structuredClone(BAKERY), profiles: [{ id: null, full_name: 'Test Cook', subscription_tier: tier }], ...extra });
const start = (page, tier, extra) => signIn(page, user, { ...bakery(tier, extra), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }] });
const names = () => net.events.map((event) => event.event);
const writes = (calls) => calls.filter((call) => /^(POST|PATCH|DELETE) /.test(call));

/** Keeps the HTML of every print instead of opening the print window. */
const catchPrints = (page) => page.addInitScript(() => {
  window.prints = [];
  new MutationObserver((changes) => changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => {
    if (node.tagName === 'IFRAME' && node.srcdoc) {
      window.prints.push(node.srcdoc);
      node.addEventListener('load', () => { node.contentWindow.print = () => {}; }, { capture: true });
    }
  }))).observe(document, { childList: true, subtree: true });
});
const lastPrint = async (page) => {
  await expect.poll(() => page.evaluate(() => window.prints.length)).toBeGreaterThan(0);
  return page.evaluate(() => window.prints.at(-1));
};
const shop = (page, name) => page.getByTestId('shopping-list').getByRole('listitem').filter({ hasText: name });

test('batch: what the stock count has is not bought again', async ({ page }) => {
  const counted = (id, quantity, unit) => ({ ingredient_id: id, user_id: user, quantity, unit, low_level: null, counted_at: '2026-12-20T10:00:00Z' });
  await start(page, 'free', { ingredient_stock: [counted('flour', 2, 'kg'), counted('butter', 300, 'g')] });
  await page.goto('/dashboard/dishes/batch?dishes=cookies:60');
  // 550 g of butter, 300 g at home: one pack instead of three
  await expect(shop(page, 'Butter')).toContainText('1 × 250 g');
  await expect(shop(page, 'Butter')).toContainText('300 g in stock');
  await expect(page.getByTestId('in-stock')).toContainText('Enough in stock: 1');
  // Eggs were never counted, which is not zero: they are bought in full
  await expect(shop(page, 'Eggs')).not.toContainText('in stock');
  const less = await page.getByTestId('to-spend').innerText();
  await page.getByLabel('Leave out what’s in my inventory').uncheck();
  await expect(shop(page, 'Butter')).toContainText('3 × 250 g');
  await expect(page.getByTestId('in-stock')).toHaveCount(0);
  expect(Number((await page.getByTestId('to-spend').innerText()).slice(1))).toBeGreaterThan(Number(less.slice(1)));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/batch-${page.viewportSize().width}.png`, fullPage: true });
});

test('batch: 60 cookies from a recipe for 24, whole packs, print, copy, nothing saved', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await catchPrints(page);
  await start(page, 'free');
  await page.goto('/dashboard/dishes/view?id=cookies');
  await page.getByRole('main').getByRole('link', { name: 'Scale this recipe' }).click();
  await page.getByLabel('How many to make').fill('60');
  await expect(page.getByText('Makes 24 pieces. You want')).toBeVisible();
  await expect(page.getByText('That is 2.5 × the recipe.')).toBeVisible();
  await expect(page.getByRole('row', { name: /All-purpose flour/ })).toContainText('700 g');
  await expect(page.getByRole('row', { name: /Eggs/ })).toContainText('5');
  await expect(shop(page, 'Butter')).toContainText('3 × 250 g');
  await expect(shop(page, 'Butter')).toContainText('$12.00');
  await expect(shop(page, 'Butter')).toContainText('200 g left over');
  await expect(shop(page, 'Chocolate chips')).toContainText('3 × 300 g');
  await expect(shop(page, 'Cookie bag')).toContainText('60');
  // Salt: used by the spoon, bought by weight in this account
  await expect(shop(page, 'Salt')).toContainText('Check this one');
  // 2.50 + 12 + 3.60 + 15 + 6.00 of bags
  await expect(page.getByTestId('to-spend')).toHaveText('$39.10');
  await shop(page, 'Butter').getByRole('checkbox').check();
  await expect(page.getByTestId('to-spend')).toHaveText('$27.10');

  await page.getByRole('button', { name: 'Copy' }).click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('- Chocolate chips: 3 × 300 g ($15.00)');
  expect(copied).toContain('CHOCOLATE CHIP COOKIES: makes 60 pieces');
  await page.getByRole('button', { name: 'Print list and amounts' }).click();
  const html = await lastPrint(page);
  expect(html).toContain('Shopping list');
  expect(html).toContain('Makes 60 pieces');

  await expect.poll(names).toEqual(expect.arrayContaining(['batch_viewed', 'batch_copied', 'batch_printed']));

  // A reload keeps the batch; wrong numbers are explained
  await page.reload();
  await expect(page.getByLabel('How many to make')).toHaveValue('60');
  await page.getByRole('button', { name: '½×' }).click();
  await expect(page.getByLabel('How many to make')).toHaveValue('12');
  await page.getByLabel('How many to make').fill('1,000');
  await expect(page.getByText('Remove the comma')).toBeVisible();
  await expect(page.getByText('Enter how many to make to see the list.')).toBeVisible();

  const after = await db(user);
  expect(writes(after.calls)).toEqual([]);
  expect(after.recipe_ingredients).toEqual(BAKERY.recipe_ingredients);
});

test('batch, free plan: one recipe works, a second one shows a calm note', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/dishes/batch?dishes=cookies:24,cake:1');
  await expect(page.getByTestId('batch-dish')).toHaveCount(1);
  await page.getByRole('button', { name: /Add another recipe · Upgrade/ }).click();
  await expect(page.getByText('Shop for several recipes at once')).toBeVisible();
  await expect(page.getByTestId('to-spend')).toBeVisible();
  await page.getByRole('button', { name: 'Dismiss' }).click();
  await page.getByRole('button', { name: /Add another recipe · Upgrade/ }).click();
  await page.getByRole('link', { name: 'Choose a plan' }).click();
  await expect(page.getByText('One shopping list for several recipes is available on Hobbyist and Business.')).toBeVisible();
});

for (const tier of ['hobbyist', 'business']) {
  test(`batch, ${tier}: two recipes become one list`, async ({ page }) => {
    await start(page, tier);
    await page.goto('/dashboard/dishes/batch?dishes=cookies');
    await page.getByLabel('Add another recipe to this list').selectOption({ label: 'Butter cake' });
    await expect(page.getByTestId('batch-dish')).toHaveCount(2);
    await expect(shop(page, 'All-purpose flour')).toHaveCount(1);
    await expect(shop(page, 'All-purpose flour')).toContainText('Need 680 g');
    await expect(shop(page, 'Butter')).toContainText('3 × 250 g');
    await expect(shop(page, 'Eggs')).toContainText('1 × 1 dozen');
    await page.reload();
    await expect(page.getByTestId('batch-dish')).toHaveCount(2);
    await page.getByRole('button', { name: /Remove Butter cake/ }).click();
    await expect(shop(page, 'Butter')).toContainText('1 × 250 g');
  });
}

test('batch: an old recipe, and packaging that cannot be loaded', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), fails: [{ name: 'recipe_extra_costs', method: 'GET', times: 99 }] });
  await page.goto('/dashboard/dishes/batch?dishes=old-dish:10');
  await expect(shop(page, 'Beef mince')).toContainText('3 × 1 kg');
  await expect(shop(page, 'Burger buns')).toContainText('3 × pack of 4');
  await expect(page.getByText('Couldn’t load your packaging')).toBeVisible();
  await page.goto('/dashboard/dishes/batch?dishes=nope');
  await expect(page.getByText('This recipe doesn’t exist or was deleted.')).toBeVisible();
});

const weightOf = (page, name) => page.getByRole('group', { name: 'Ingredients and weights in the recipe' }).locator('div.rounded-xl').filter({ has: page.locator(`input[value="${name}"]`) });
const checked = (page) => page.getByLabel(/I checked the allergens/);

test('label: filled from the recipe, saved, reused, checked again when the recipe changes', async ({ page }) => {
  await catchPrints(page);
  await start(page, 'free');
  await page.goto('/dashboard/dishes/view?id=cookies');
  await page.getByRole('link', { name: 'Make a label' }).click();
  const print = page.getByRole('button', { name: 'Print or save as PDF' });
  await expect(page.getByLabel('Product name')).toHaveValue('Chocolate chip cookies');
  // What we could fill in is one line each, eggs too
  await expect(page.getByTestId('label-row-short').filter({ hasText: 'Salt' })).toContainText('usual weight');
  await expect(page.getByTestId('label-row-short')).toHaveCount(5);
  await expect(page.getByTestId('label-row-short').filter({ hasText: 'Eggs' })).toContainText('100 g');
  await expect(page.getByTestId('allergens-found')).toContainText('in Butter');
  if (await page.getByTestId('label-mini').isVisible()) await expect(page.getByTestId('label-mini')).toBeInViewport();
  await expect(page.getByLabel('Milk')).toBeChecked();
  await expect(checked(page)).not.toBeChecked();
  await expect(print).toBeDisabled();
  // No print without a weight
  await page.getByRole('button', { name: 'Change Eggs' }).click();
  await weightOf(page, 'Eggs').getByLabel('Weight').fill('');
  await checked(page).check();
  await expect(page.getByText(/Add the weight of Eggs before you print/)).toBeVisible();
  await expect(print).toBeDisabled();
  await weightOf(page, 'Eggs').getByLabel('Weight').fill('100');
  await expect(checked(page)).not.toBeChecked();
  await page.getByRole('button', { name: 'Change Chocolate chips' }).click();
  await weightOf(page, 'Chocolate chips').getByLabel(/Made of/).fill('sugar, cocoa butter, soy lecithin');
  await expect(page.getByLabel('Soy')).toBeChecked();
  await page.getByLabel('Net weight (food only)').fill('12');
  await page.getByLabel('Business name and address').fill('Test Bakery\n1 Main St, Austin, TX 78701');
  await page.getByLabel(/home-kitchen/).check();
  // A state we have read fills in its exact words, at the size its law asks for
  await page.getByRole('combobox', { name: 'Your state' }).selectOption('WA');
  await expect(page.getByTestId('state-source')).toContainText('Made in a home kitchen that has not been subject to standard inspection criteria.');
  await expect(page.getByTestId('state-source').getByRole('link')).toHaveAttribute('href', /app\.leg\.wa\.gov/);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/label-new-${test.info().project.name}.png`, fullPage: true });
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/label-view-${test.info().project.name}.png` });
  await page.getByRole('combobox', { name: 'Your state' }).selectOption('');
  await page.getByLabel(/Statement: replace/).fill('Made in a home kitchen.');
  await checked(page).check();

  // Every sheet prints; printing saves the label
  for (const [sheet, count] of [['4x3.33', 6], ['4x2', 10], ['4x6', 1]]) {
    await page.getByLabel('Label sheet').selectOption(sheet);
    const before = await page.evaluate(() => window.prints.length);
    await print.click();
    await expect.poll(() => page.evaluate(() => window.prints.length)).toBe(before + 1);
    const html = await lastPrint(page);
    expect(html.match(/class="label"/g)).toHaveLength(count);
    expect(html).toContain('Chocolate chips (sugar, cocoa butter, soy lecithin), All-purpose flour, Butter, Eggs, Salt');
    expect(html).toContain('Contains: Milk, Egg, Wheat, Soy');
    expect(html).toContain('Made in a home kitchen.');
  }
  // Too much text for the smallest label: it says so instead of cutting it off
  await page.getByLabel('Label sheet').selectOption('2.63x1');
  await expect(page.getByText(/This text doesn’t fit/)).toBeVisible();
  await expect(print).toBeDisabled();
  await page.getByLabel('Label sheet').selectOption('4x2');
  const saveButton = page.getByRole('button', { name: 'Save label' });
  if (await saveButton.isEnabled()) await saveButton.click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  let data = await db(user);
  expect(data.recipe_labels).toHaveLength(1);
  expect(data.recipe_labels[0].checked_at).toBeTruthy();
  expect(data.ingredient_label_info).toEqual([expect.objectContaining({ ingredient_id: 'chips', made_of: 'sugar, cocoa butter, soy lecithin' })]);
  expect(data.web_label_settings).toEqual([expect.objectContaining({ business: 'Test Bakery\n1 Main St, Austin, TX 78701', home_kitchen: true, statement: 'Made in a home kitchen.' })]);
  expect(data.saves).toEqual([]);
  expect(data.recipe_ingredients).toEqual(BAKERY.recipe_ingredients);

  // Comes back as saved, ready to print
  await page.getByRole('link', { name: '← Back to recipe' }).click();
  await page.getByRole('link', { name: 'Open the label' }).click();
  await expect(checked(page)).toBeChecked();
  await expect(page.getByLabel('Label sheet')).toHaveValue('4x2');
  await expect(print).toBeEnabled();

  await expect.poll(names).toEqual(expect.arrayContaining(['dish_label_saved', 'tool_printed']));

  // The recipe changes, for example in the phone app
  data = await db(user);
  await db(user, { recipe_ingredients: data.recipe_ingredients.map((row) => (row.id === 'c3' ? { ...row, quantity: 3 } : row)) });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByTestId('action-note')).toHaveText('Your recipe changed. Check this label again.');
  await page.getByRole('link', { name: 'Check the label' }).click();
  await expect(page.getByTestId('recipe-changed')).toContainText('The amount of Eggs changed');
  await expect(page.getByTestId('label-row-short').filter({ hasText: 'Eggs' })).toContainText('150 g');
  await expect(checked(page)).not.toBeChecked();
  await expect(print).toBeDisabled();
  await checked(page).check();
  await saveButton.click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  await expect(page.getByTestId('recipe-changed')).toHaveCount(0);

  // The next label starts with the business details and home-kitchen wording
  await page.goto('/dashboard/dishes/label?id=cake');
  await expect(page.getByLabel('Business name and address')).toHaveValue(/Test Bakery/);
  await expect(page.getByLabel(/Statement: replace/)).toHaveValue('Made in a home kitchen.');
});

test('label: too much text says so instead of failing to save, and shorter text saves', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/dishes/label?id=cookies');
  const madeOf = page.getByLabel(/^Made of/);
  await expect(page.getByTestId('label-row-short').first()).toBeVisible();
  const own = await madeOf.count();
  for (let index = 0; index < 9; index += 1) {
    await page.getByRole('button', { name: '+ Add ingredient' }).click();
    await page.getByRole('textbox', { name: 'Ingredient', exact: true }).last().fill(`Extra ${index}`);
    await madeOf.last().fill('sugar, '.repeat(280));
  }
  await page.getByRole('button', { name: 'Save label' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'too much text to save' })).toBeVisible();
  expect((await db(user)).recipe_labels).toEqual([]);
  for (let index = own; index < own + 9; index += 1) await madeOf.nth(index).fill('sugar');
  await page.getByRole('button', { name: 'Save label' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  expect((await db(user)).recipe_labels).toHaveLength(1);
});

test('label: removing an ingredient keeps it in sight, and it can be put back', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/dishes/label?id=cake');
  await page.getByRole('button', { name: 'Remove Butter' }).click();
  await expect(page.getByText('Not on the label: Butter')).toBeVisible();
  await expect(page.getByLabel('Milk')).not.toBeChecked();
  await page.getByRole('button', { name: 'Put back' }).click();
  await expect(page.getByLabel('Milk')).toBeChecked();
});

const LABEL_TABLES = ['recipe_labels', 'ingredient_label_info', 'web_label_settings'];
test('label tables unreachable: the recipe opens, and a label can still be made and printed', async ({ page }) => {
  await catchPrints(page);
  await start(page, 'free', { fails: LABEL_TABLES.flatMap((name) => ['GET', 'POST'].map((method) => ({ name, method, times: 99 }))) });
  await page.goto('/dashboard/dishes/view?id=cake');
  await expect(page.getByText('Ingredient costs')).toBeVisible();
  await page.getByRole('link', { name: 'Make a label' }).click();
  await expect(page.getByTestId('label-offline')).toContainText('it won’t be saved');
  await page.getByRole('button', { name: 'Change Eggs' }).click();
  await weightOf(page, 'Eggs').getByLabel('Weight').fill('240');
  await checked(page).check();
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  expect(await lastPrint(page)).toContain('All-purpose flour, Butter, Eggs');
  await db(user, { fails: [] });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: 'Save label' })).toBeVisible();
  // Only the save fails
  await db(user, { fails: [{ name: 'recipe_labels', method: 'POST', times: 1 }] });
  await page.getByRole('button', { name: 'Save label' }).click();
  await expect(page.getByText('Your label wasn’t saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Save label' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
});

test('the public label maker works as before', async ({ page }) => {
  await catchPrints(page);
  await page.goto('/food-label-maker');
  await expect(page.getByRole('heading', { name: 'Make your label' })).toBeVisible();
  await expect(page.getByLabel('Product name')).toHaveValue('Brown sugar cookies');
  await checked(page).check();
  await page.getByRole('button', { name: 'Remove Eggs' }).click();
  await expect(page.getByText('Not on the label')).toHaveCount(0);
  await expect(page.getByLabel('Egg', { exact: true })).not.toBeChecked();
  await checked(page).check();
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  expect((await lastPrint(page)).match(/class="label"/g)).toHaveLength(6);
  await page.getByRole('button', { name: 'Print blank labels' }).click();
  await expect(page.getByText('Everything you type stays in your browser.')).toBeVisible();
});
