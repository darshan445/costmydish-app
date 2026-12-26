// People who already have dishes, drafts or a paid plan must notice nothing.
// PAYLOADS and the old drafts were recorded from the version before extra costs existed (commit dc970e3).
import { expect, test } from '@playwright/test';
import { LIBRARY, OLD_DISH, addIngredient, cards, db, dishBasics, fillCard, isolate, refusals, saveExtras, savedNote, signIn, viewSaved } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `old-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async () => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
});

/** Everything a real saved dish can have: waste, decimals, ounces, no price yet, a second way it is sold, a category. */
export const FULL_DISH = {
  ingredients: [
    { ...LIBRARY[0], id: 'i-flour', name: 'Bread flour', purchase_price: 3.49, purchase_quantity: 5, purchase_unit: 'lb' },
    { ...LIBRARY[0], id: 'i-chicken', name: 'Chicken thighs', purchase_price: 11.2, purchase_quantity: 1.5, purchase_unit: 'kg', waste_percent: 12.5 },
    { ...LIBRARY[0], id: 'i-oil', name: 'Olive oil', purchase_price: 9, purchase_quantity: 750, purchase_unit: 'ml' },
  ],
  recipes: [{ id: 'full-dish', name: 'Chicken pie', category: 'baked_goods', description: 'Sunday special', target_food_cost_percent: 28, is_archived: false, created_at: '2026-09-02T00:00:00Z', updated_at: '2026-09-02T00:00:00Z' }],
  recipe_ingredients: [
    { id: 'l1', recipe_id: 'full-dish', ingredient_id: 'i-flour', quantity: 10.5, unit: 'oz' },
    { id: 'l2', recipe_id: 'full-dish', ingredient_id: 'i-chicken', quantity: 650, unit: 'g' },
    { id: 'l3', recipe_id: 'full-dish', ingredient_id: 'i-oil', quantity: 2, unit: 'tbsp' },
  ],
  recipe_selling_formats: [
    { id: 'f1', recipe_id: 'full-dish', name: '8 slices (Chicken pie)', unit_quantity: 8, selling_price: 4.5, is_default: true, selling_unit_id: 'unit-slice', created_at: '2026-09-02T00:00:00Z' },
    { id: 'f2', recipe_id: 'full-dish', name: '1 whole dish (Chicken pie)', unit_quantity: 1, selling_price: 32, is_default: false, selling_unit_id: 'unit-whole', created_at: '2026-09-02T00:00:01Z' },
  ],
};

// What save_recipe got when the old version saved these dishes unchanged
const PAYLOADS = {
  'old-dish': {"p_recipe_id":"old-dish","p_recipe":{"name":"House burger","target_food_cost_percent":30},"p_ingredients":[{"ingredient_id":"ing-beef","quantity":300,"unit":"g"},{"ingredient_id":"ing-bun","quantity":1,"unit":"piece"}],"p_formats":[{"name":"1 plate (House burger)","selling_unit_id":"unit-plate","unit_quantity":1,"selling_price":14,"is_default":true}]},
  'full-dish': {"p_recipe_id":"full-dish","p_recipe":{"name":"Chicken pie","target_food_cost_percent":28},"p_ingredients":[{"ingredient_id":"i-flour","quantity":10.5,"unit":"oz"},{"ingredient_id":"i-chicken","quantity":650,"unit":"g"},{"ingredient_id":"i-oil","quantity":2,"unit":"tbsp"}],"p_formats":[{"name":"8 slices (Chicken pie)","selling_unit_id":"unit-slice","unit_quantity":8,"selling_price":4.5,"is_default":true},{"name":"1 whole dish (Chicken pie)","selling_unit_id":"unit-whole","unit_quantity":1,"selling_price":32,"is_default":false}]},
};
// Every amount and percentage on the dish page, in order: the four at the top, the sizes, the ingredients, and the wholesale floor at the end
const NUMBERS = {
  'old-dish': ["30.0%","$4.20","$14.00","$14.00","$9.80","30.0%","$3.60","85.8%","$0.60","14.3%","$4.20","$4.20"],
  'full-dish': ["28.0%","$0.79","$4.50","$2.84","$3.71","17.7%","$0.79","$4.50","$3.71","$6.36","$32.00","$25.64","$0.46","7.3%","$5.55","87.3%","$0.35","5.6%","$6.36","$0.79"],
};
// The Share column makes room on phones
const SHARES = ['85.8%', '14.3%', '7.3%', '87.3%', '5.6%'];

const save = (page, name = 'Save changes') => page.getByRole('button', { name, exact: true });
// The wholesale box loads after the dish
const numbers = (page) => expect(page.getByText(/^Below .* you lose money/)).toBeVisible().then(() => page.locator('main').innerText()).then((text) => text.match(/[$][\d,.]+|\d+(\.\d+)?%/g));

for (const [id, data] of [['old-dish', OLD_DISH], ['full-dish', FULL_DISH]]) {
  test(`1+2. ${id}: opens with the same numbers, an edit saves the same payload and loses nothing`, async ({ page }, info) => {
    await signIn(page, user, structuredClone(data));
    await page.goto(`/dashboard/dishes/view?id=${id}`);
    await expect(page.getByText('Ingredient costs')).toBeVisible();
    const before = await numbers(page);
    expect(before).toEqual(NUMBERS[id].filter((number) => info.project.use.viewport.width >= 640 || !SHARES.includes(number)));

    await page.getByRole('link', { name: 'Edit recipe' }).click();
    await expect(save(page)).toBeEnabled();
    await save(page).click();
    await viewSaved(page);
    await expect(page.getByText('Ingredient costs')).toBeVisible();
    expect(await numbers(page)).toEqual(before);

    const after = await db(user);
    expect(after.saves).toEqual([PAYLOADS[id]]);
    expect(after.ingredients).toEqual(data.ingredients);
    expect(after.recipes[0]).toMatchObject({ ...data.recipes[0], updated_at: expect.any(String) });
    const lines = (rows) => rows.map(({ ingredient_id: i, quantity, unit }) => [i, quantity, unit]);
    expect(lines(after.recipe_ingredients)).toEqual(lines(data.recipe_ingredients));
    const formats = (rows) => rows.map(({ name, unit_quantity: q, selling_price: price, is_default: main, selling_unit_id: unit }) => [name, q, price, main, unit]);
    expect(formats(after.recipe_selling_formats)).toEqual(formats(data.recipe_selling_formats));
    expect(after.calls.filter((call) => /^(POST|PATCH|DELETE) (recipe_extra_costs|web_cost_settings)/.test(call))).toEqual([]);
  });
}

const NEW_TABLES = ['recipe_extra_costs', 'web_cost_settings'];
const failing = NEW_TABLES.flatMap((name) => ['GET', 'POST', 'DELETE'].map((method) => ({ name, method, times: 99 })));

test('3a. new tables unreachable: an old recipe still opens, edits and saves', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), fails: failing });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await expect(page.getByText('30.0%').first()).toBeVisible();
  await page.getByRole('link', { name: 'Edit recipe' }).click();
  await fillCard(cards(page).first(), { use: '250' });
  await save(page).click();
  await expect(savedNote(page)).toContainText('Saved changes to “House burger”');
  expect((await db(user)).recipe_ingredients.find((line) => line.ingredient_id === 'ing-beef').quantity).toBe(250);
});

test('3b. new tables unreachable: a new recipe without extra costs saves', async ({ page }) => {
  await signIn(page, user, { ingredients: structuredClone(LIBRARY), fails: failing });
  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'Toast', '2');
  await addIngredient(page, { name: 'Butter', price: '8', size: '1', unit: 'kg', use: '20', useUnit: 'g' });
  await save(page, 'Save recipe').click();
  await expect(savedNote(page)).toContainText('Saved “Toast”');
  expect((await db(user)).recipes).toHaveLength(1);
});

test('3c. only the remembered hourly pay fails: the extra costs are saved', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), fails: failing.filter((fail) => fail.name === 'web_cost_settings') });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await saveExtras(page, { what: '', minutes: '10', rate: '12' });
  await expect(page.getByTestId('full-cost')).toBeVisible();
  expect((await db(user)).recipe_extra_costs).toHaveLength(1);
});

const OLD_ROWS = [
  { name: 'Butter', buyPrice: '8', buyQty: '1', buyUnit: 'kg', useQty: '250', useUnit: 'g', wastePercent: '' },
  { name: 'Sugar', buyPrice: '', buyQty: '1', buyUnit: 'kg', useQty: '200', useUnit: 'g', wastePercent: '' },
];
const OLD_FIELDS = { name: 'Shortbread', yieldQty: '16', yieldUnit: 'piece', targetPercent: '25', sellingPrice: '1.50', ingredients: OLD_ROWS };

for (const [label, key, value] of [
  ['4a. autosaved draft', (id) => `cmd-wizard-draft:${id}`, { v: 1, dish: OLD_FIELDS }],
  ['4b. pending calculator recipe', () => 'cmd-pending-dish:v1', { v: 1, dish: OLD_FIELDS, currencyCode: 'USD', fromPath: '/recipe-cost-calculator', source: 'calculator' }],
  ['4c. pending calculator recipe, oldest format', () => 'cmd-dish-draft', { dish: OLD_FIELDS, currencyCode: 'USD', fromPath: '/recipe-cost-calculator' }],
]) {
  test(`${label} in the old format still loads`, async ({ page }) => {
    await signIn(page, user, {});
    await page.addInitScript(([name, text]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(name, text);
    }, [key(user), JSON.stringify({ ...value, savedAt: Date.now() - 3600_000 })]);
    await page.goto('/dashboard/calculate');
    await expect(page.getByLabel('What are you making?')).toHaveValue('Shortbread');
    await expect(page.getByLabel('Yield')).toHaveValue('16');
    await expect(page.getByLabel('Your price per piece')).toHaveValue('1.50');
    await expect(page.getByLabel('Food cost target')).toHaveValue('25');
    await expect(cards(page)).toHaveCount(2);
    await expect(cards(page).first()).toContainText('$2.00');
    await expect(cards(page).nth(1)).toContainText('—');
    // Still there after another reload
    await page.reload();
    await expect(page.getByLabel('What are you making?')).toHaveValue('Shortbread');
  });
}

const SAFFRON = { name: 'Saffron', price: '5', size: '10', unit: 'g', use: '2', useUnit: 'g' };
const CHEDDAR = { name: 'Cheddar', price: '8', size: '1', unit: 'kg', use: '50', useUnit: 'g' };
const many = (count) => Array.from({ length: count }, (_, i) => ({ ...LIBRARY[1], id: `m${i}`, name: `Item ${i}` }));
const dishes = (count) => Array.from({ length: count }, (_, i) => ({ ...OLD_DISH.recipes[0], id: `d${i}`, name: `Recipe ${i}` }));

for (const tier of ['free', 'hobbyist', 'business']) {
  test(`5. ${tier}: limits and paid access`, async ({ page }) => {
    const paid = tier !== 'free';
    const data = structuredClone(OLD_DISH);
    data.recipes.push(...dishes(2));
    data.ingredients.push(...many(28));
    data.profiles = [{ id: user, full_name: 'Test Cook', subscription_tier: tier }];
    await signIn(page, user, data);

    // Cost sheet: paid plans download, free is offered the plans
    await page.goto('/dashboard/dishes/view?id=old-dish');
    await expect(page.getByRole('button', { name: 'Cost sheet CSV' })).toHaveCount(paid ? 1 : 0);
    await expect(page.getByRole('button', { name: /Cost sheet · Upgrade/ })).toHaveCount(paid ? 0 : 1);

    // A fourth dish with a new ingredient, 30 already in the Library
    await page.goto('/dashboard/calculate');
    await dishBasics(page, 'Fourth recipe', '2');
    await addIngredient(page, SAFFRON);
    await save(page, 'Save recipe').click();
    if (paid) await expect(savedNote(page)).toBeVisible();
    else await expect(page.getByText('You have reached the 3 recipes included in the free plan.')).toBeVisible();
    expect((await db(user)).recipes).toHaveLength(paid ? 4 : 3);
  });
}

// ---- Free accounts that already hold more than 20 ingredients ----

const result = (page) => page.locator('#calculator-result');
const overLimit = (extra = {}) => {
  const data = structuredClone(OLD_DISH);
  data.ingredients.push(...many(22), { ...LIBRARY[1], id: 'cheddar', name: 'Cheddar' });
  return { ...data, profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'free' }], ...extra };
};
const openEdit = async (page) => {
  await page.goto('/dashboard/dishes/edit?id=old-dish');
  await expect(save(page)).toBeEnabled();
};
const dishLines = async () => (await db(user)).recipe_ingredients.map(({ ingredient_id: id, quantity }) => [id, quantity]);

test('6a. free with 25 ingredients: amounts, a price and extra costs of a saved recipe can be changed', async ({ page }) => {
  await signIn(page, user, overLimit());
  await openEdit(page);
  await fillCard(cards(page).first(), { price: '13', use: '250' });
  await page.getByLabel('Your price per plate').fill('15');
  await save(page).click();
  // The changed price is asked about, as always
  await result(page).getByRole('checkbox').check();
  await result(page).getByRole('button', { name: 'Save recipe', exact: true }).click();
  await viewSaved(page);
  await saveExtras(page, { what: '', minutes: '10', rate: '12' });
  await expect(page.getByTestId('full-cost')).toBeVisible();
  const after = await db(user);
  expect(await dishLines()).toEqual([['ing-beef', 250], ['ing-bun', 1]]);
  expect(after.ingredients).toHaveLength(25);
  expect(after.ingredients.find(({ id }) => id === 'ing-beef').purchase_price).toBe(13);
  expect(after.recipe_selling_formats[0].selling_price).toBe(15);
  expect(after.recipe_extra_costs).toEqual([expect.objectContaining({ recipe_id: 'old-dish', labour_minutes: 10 })]);
});

test('6b. free with 25 ingredients: one can be swapped for another from the Library', async ({ page }) => {
  await signIn(page, user, overLimit());
  await openEdit(page);
  await page.getByRole('button', { name: 'Remove Burger buns' }).click();
  await addIngredient(page, CHEDDAR);
  await save(page).click();
  await expect(savedNote(page)).toBeVisible();
  expect(await dishLines()).toEqual([['ing-beef', 300], ['cheddar', 50]]);
  expect((await db(user)).ingredients).toHaveLength(25);
});

test('6c. free with 25 ingredients: a new one is stopped with a way out, and nothing typed is lost', async ({ page }) => {
  await signIn(page, user, overLimit());
  await openEdit(page);
  await fillCard(cards(page).first(), { use: '250' });
  await addIngredient(page, SAFFRON);
  await save(page).click();
  const note = result(page).getByRole('alert');
  await expect(note).toContainText('would go over the 20 ingredients');
  await expect(note).toContainText('Remove the new ingredient, or swap it for one you saved, and your other changes will save.');
  await expect(note.getByRole('link', { name: 'Choose a plan' })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/over-limit-${page.viewportSize().width}.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect((await db(user)).saves).toEqual([]);
  expect((await db(user)).ingredients).toHaveLength(25);

  await note.getByRole('button', { name: 'Back' }).click();
  await expect(cards(page)).toHaveCount(3);
  await page.getByRole('button', { name: 'Remove Saffron' }).click();
  await save(page).click();
  await expect(savedNote(page)).toBeVisible();
  expect(await dishLines()).toEqual([['ing-beef', 250], ['ing-bun', 1]]);
});

test('6d. free with 25 ingredients: a new recipe is stopped as before', async ({ page }) => {
  await signIn(page, user, overLimit());
  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'Second recipe', '2');
  await addIngredient(page, CHEDDAR);
  await save(page, 'Save recipe').click();
  await expect(result(page).getByRole('alert')).toContainText('would go over the 20 ingredients');
  await expect(result(page).getByRole('alert')).not.toContainText('your other changes will save');
  expect((await db(user)).recipes).toHaveLength(1);
});

test('6e. free with 25 ingredients: label, nutrition and stock of a saved recipe still save', async ({ page }) => {
  await signIn(page, user, overLimit());
  await page.goto('/dashboard/dishes/label?id=old-dish');
  await page.getByLabel('Product name').fill('Burger');
  await page.getByRole('button', { name: 'Save label' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  await page.goto('/dashboard/dishes/nutrition?id=old-dish');
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  await page.goto('/dashboard/stock');
  await page.getByLabel(/Beef mince/).and(page.getByRole('textbox')).first().fill('2');
  await expect.poll(async () => (await db(user)).ingredient_stock.map(({ ingredient_id: id, quantity }) => [id, quantity])).toEqual([['ing-beef', 2]]);
  const after = await db(user);
  expect([after.recipe_labels.length, after.recipe_nutrition.length]).toEqual([1, 1]);
});
