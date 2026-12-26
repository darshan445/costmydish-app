// One recipe sold as a single, a box of 6 and a dozen; a copy for another flavor; steps, photo and the kitchen sheet.
// Expected numbers were worked out outside the app. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, db, isolate, refusals, savedNote, signIn, viewSaved } from './helpers.mjs';

const FILES = new URL('./files/', import.meta.url).pathname;
let user;
let net;
let crashes;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  crashes = [];
  // The preview of a quote is a sandboxed frame without storage
  page.on('pageerror', (error) => { if (!/sandboxed/.test(error.message)) crashes.push(error.message); });
  user = `sz-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
  await page.addInitScript(() => {
    // The preview of a quote is a sandboxed frame without storage
    try { window.localStorage.setItem('cmd_currency', 'USD'); } catch { return; }
    window.prints = [];
    const append = Node.prototype.appendChild;
    Node.prototype.appendChild = function add(node) {
      if (node.tagName === 'IFRAME' && node.srcdoc) { window.prints.push(node.srcdoc); node.srcdoc = ''; }
      return append.call(this, node);
    };
  });
});
test.afterEach(async ({ page }) => {
  expect(crashes).toEqual([]);
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name, info) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${info.project.name}.png`, fullPage: true }) : null);

const ing = (id, name, price, size, unit) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: 0 });
const T = '2026-12-01T00:00:00Z';
/** 24 cookies: $7.20 of ingredients, a $0.60 bag and sticker each, an hour at $18, sold at $3. */
const bakery = (more = {}) => ({
  user_settings: [{ user_id: user, currency: 'USD', default_food_cost_percent: 30, unit_system: 'imperial' }],
  profiles: [{ id: user, full_name: 'Sarah', subscription_tier: 'business' }],
  ingredients: [ing('butter', 'Unsalted butter', 14.4, 4, 'lb'), ing('flour', 'Bread flour', 18, 25, 'lb')],
  recipes: [{ id: 'cookies', name: 'Brown sugar cookies', category: 'dessert', target_food_cost_percent: 30, is_archived: false, created_at: T, updated_at: T }],
  recipe_ingredients: [{ id: 'r1', recipe_id: 'cookies', ingredient_id: 'butter', quantity: 1.5, unit: 'lb' }, { id: 'r2', recipe_id: 'cookies', ingredient_id: 'flour', quantity: 2.5, unit: 'lb' }],
  recipe_selling_formats: [{ id: 'one', recipe_id: 'cookies', name: '24 pieces (Brown sugar cookies)', unit_quantity: 24, selling_price: 3, is_default: true, selling_unit_id: 'unit-piece', created_at: T }],
  recipe_extra_costs: [{ recipe_id: 'cookies', user_id: user, packaging: [{ name: 'Cookie bag', cost: 0.6, quantity: 1, per: 'item' }], labour_minutes: 60, labour_hourly_rate: 18, overhead_type: 'amount', overhead_value: null, profit_type: null, profit_value: null }],
  web_packaging: [{ id: 'pack-box', user_id: user, name: 'Window box', cost: 0.8, pack_price: 40, pack_quantity: 50 }, { id: 'pack-bag', user_id: user, name: 'Cookie bag', cost: 0.6, pack_price: 60, pack_quantity: 100 }],
  ...more,
});
const sizeCard = (page, name) => page.getByTestId('size').filter({ has: page.getByRole('heading', { name, exact: true }) });
/** The same bakery with the box of 6 at $12 already there, in its window box without the cookie bags. */
const withBox = () => {
  const data = bakery();
  data.recipe_selling_formats.push({ id: 'six', recipe_id: 'cookies', name: '4 boxes (Brown sugar cookies)', unit_quantity: 4, selling_price: 12, is_default: false, selling_unit_id: 'unit-box', created_at: T });
  data.recipe_extra_costs[0].sizes = [{ unit: 'box', holds: 6, packaging: [{ name: 'Window box', cost: 0.8, quantity: 1 }], each: false }];
  return data;
};

test('a box of 6 and a dozen from one recipe, each with its own box and price', async ({ page }, info) => {
  await signIn(page, user, bakery());
  await page.goto('/dashboard/dishes/view?id=cookies');
  await page.getByTestId('add-size').getByRole('link', { name: 'Add a size' }).click();
  await page.getByRole('button', { name: '+ Box of 6' }).click();
  const box = sizeCard(page, 'Box of 6');
  await expect(box.getByLabel('How many in it')).toHaveValue('6');
  // Its box comes from her packaging, and the cookies go in without their bags
  await box.getByLabel('Its box or bag').fill('win');
  await page.getByRole('option', { name: /Window box/ }).click();
  await expect(box).toContainText('✓ From your packaging');
  await box.getByLabel(/Each piece in it also has its own cookie bag/).uncheck();
  // 6 × ($0.30 + $0.75) + $0.80 = $7.10. $1.80 ÷ 30% + $5.30 = $11.30
  await expect(box).toContainText('$7.10');
  await expect(box.getByRole('button', { name: 'Use $11.30' })).toBeVisible();
  await box.getByLabel('Your price for a box of 6').fill('12');
  await expect(box.getByTestId('size-profit')).toContainText('You earn $4.90 on each one (40.9%)');
  await page.getByRole('button', { name: '+ Dozen' }).click();
  const dozen = sizeCard(page, 'Dozen');
  await dozen.getByRole('button', { name: /^Remove packaging/ }).click();
  // 12 × ($0.30 + $0.75 + $0.60) = $19.80
  await expect(dozen).toContainText('$19.80');
  await shot(page, 'sizes-form', info);
  // Twice the same size can't be saved
  await page.getByRole('button', { name: '+ Other size' }).click();
  await page.getByTestId('size').last().getByLabel('How many in it').fill('6');
  await expect(page.getByTestId('size').last()).toContainText('You have this size already');
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeDisabled();
  await page.getByTestId('size').last().getByRole('button', { name: /^Remove Box of 6/ }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(savedNote(page)).toBeVisible();

  const data = await db(user);
  // The phone app gets them the way it writes them itself
  expect(data.recipe_selling_formats.map(({ name, unit_quantity, selling_price, is_default, selling_unit_id }) => [name, unit_quantity, selling_price, is_default, selling_unit_id])).toEqual([
    ['24 pieces (Brown sugar cookies)', 24, 3, true, 'unit-piece'], ['4 boxes (Brown sugar cookies)', 4, 12, false, 'unit-box'], ['2 dozen (Brown sugar cookies)', 2, null, false, 'unit-dozen'],
  ]);
  expect(data.recipe_extra_costs[0].sizes).toEqual([{ unit: 'box', holds: 6, packaging: [{ name: 'Window box', cost: 0.8, quantity: 1 }], each: false }]);

  await viewSaved(page);
  const table = page.getByTestId('sizes-table');
  await expect(table.getByRole('row').nth(1)).toContainText('One piece');
  await expect(table.getByRole('row').nth(2)).toContainText(/Box of 64 from one batch · Window box\$7\.10\$12\.00\$4\.90/);
  await expect(table.getByRole('row').nth(3)).toContainText(/Dozen2 from one batch\$19\.80/);
  await shot(page, 'sizes-page', info);

  // More cookies in a batch: the box still holds 6
  await table.getByRole('link', { name: 'Change sizes' }).click();
  await expect(sizeCard(page, 'Box of 6').getByLabel('Its box or bag')).toHaveValue('Window box');
  await expect(sizeCard(page, 'Box of 6').getByLabel('Your price for a box of 6')).toHaveValue('12');
  await page.getByLabel('Yield', { exact: false }).first().fill('36');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(savedNote(page)).toBeVisible();
  expect((await db(user)).recipe_selling_formats.map((row) => row.unit_quantity)).toEqual([36, 6, 3]);
});

test('a quote for 3 boxes: her box price, and the right things to bake and buy', async ({ page }, info) => {
  await signIn(page, user, withBox());
  await page.goto('/dashboard/quotes/edit?new=1');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await shot(page, 'sizes-quote-pick', info);
  await page.getByTestId('dish-picker').getByRole('button', { name: /Brown sugar cookies, box of 6/ }).click();
  const line = page.getByTestId('quote-line');
  await expect(line.getByLabel('Item')).toHaveValue('Brown sugar cookies, box of 6');
  await expect(line.getByLabel('Price each')).toHaveValue('12');
  await line.getByLabel('How many (boxes)').fill('3');
  // 3 × $7.10 = $21.30 of $36
  await expect(line.getByTestId('line-private')).toContainText('Costs you $21.30 · Profit $14.70');
  await page.getByRole('main').getByRole('link', { name: 'Shopping list' }).click();
  await expect(page.getByLabel('How many to make')).toHaveValue('18');
  const list = page.getByTestId('shopping-list');
  await expect(list).toContainText('Window box');
  await expect(list).not.toContainText('Cookie bag');
});

test('copy a recipe for another flavor: everything comes along, the first one stays', async ({ page }, info) => {
  await signIn(page, user, { ...withBox(), web_recipe_method: [{ recipe_id: 'cookies', user_id: user, steps: 'Cream the butter\nBake', photo: null }] });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await page.getByRole('link', { name: 'Copy', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Copy recipe' })).toBeVisible();
  const name = page.getByLabel('What are you making?');
  await expect(name).toHaveValue('Brown sugar cookies (copy)');
  await name.fill('Lemon cookies');
  await shot(page, 'copy', info);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(savedNote(page)).toContainText('Saved “Lemon cookies”');
  const data = await db(user);
  expect(data.recipes.map((row) => row.name).sort()).toEqual(['Brown sugar cookies', 'Lemon cookies']);
  const copy = data.recipes.find((row) => row.name === 'Lemon cookies').id;
  expect(data.recipe_ingredients.filter((row) => row.recipe_id === copy)).toHaveLength(2);
  expect(data.recipe_selling_formats.filter((row) => row.recipe_id === copy).map((row) => [row.unit_quantity, row.selling_price])).toEqual([[24, 3], [4, 12]]);
  expect(data.recipe_extra_costs.find((row) => row.recipe_id === copy)).toMatchObject({ labour_minutes: 60, sizes: [{ unit: 'box', holds: 6 }] });
  expect(data.web_recipe_method.find((row) => row.recipe_id === copy).steps).toBe('Cream the butter\nBake');
  // No ingredient was added twice, and the first recipe is as it was
  expect(data.ingredients).toHaveLength(2);
  expect(data.recipe_selling_formats.filter((row) => row.recipe_id === 'cookies').map((row) => row.id)).toEqual(['one', 'six']);
});

test('steps and a photo, and a kitchen sheet without a price', async ({ page }, info) => {
  await signIn(page, user, withBox());
  await page.goto('/dashboard/dishes/view?id=cookies');
  const kitchen = page.getByTestId('kitchen');
  await kitchen.getByRole('link', { name: '+ Add steps' }).click();
  await page.getByLabel('Steps, one per line').fill('1. Cream the butter\n2. Bake 12 minutes at 350 °F');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(savedNote(page)).toBeVisible();
  await viewSaved(page);
  await expect(kitchen.getByTestId('steps-list').getByRole('listitem')).toHaveText(['Cream the butter', 'Bake 12 minutes at 350 °F']);
  await kitchen.getByLabel('Photo of the recipe').setInputFiles(`${FILES}receipt-sideways.jpg`);
  await expect(kitchen.getByRole('img', { name: 'Brown sugar cookies' })).toBeVisible();
  const saved = (await db(user)).web_recipe_method[0];
  expect(saved.photo).toMatch(/^data:image\/jpeg;base64,/);
  expect(saved.photo.length).toBeLessThan(300001);
  expect(saved.steps).toContain('Cream');
  await kitchen.getByLabel('Amounts for').fill('48');
  await shot(page, 'kitchen', info);
  await kitchen.getByRole('button', { name: 'Print kitchen sheet' }).click();
  await expect.poll(() => page.evaluate(() => window.prints.length)).toBe(1);
  const sheet = await page.evaluate(() => window.prints[0]);
  for (const words of ['Makes 48 pieces · 2 × the recipe', '3 lb', 'Unsalted butter', '<li>Cream the butter</li>', 'data:image/jpeg', '<b>Box of 6:</b> window box']) expect(sheet).toContain(words);
  expect(sheet.replace(/base64,[^"]+/, '')).not.toMatch(/[$]|price|cost/i);
  if (process.env.SHOTS) {
    const print = await page.context().newPage();
    await print.setContent(sheet);
    await print.screenshot({ path: `${process.env.SHOTS}/kitchen-sheet-${info.project.name}.png`, fullPage: true });
    await print.close();
  }
  // A reload keeps it, and it can go
  await page.reload();
  await expect(kitchen.getByRole('img', { name: 'Brown sugar cookies' })).toBeVisible();
  await kitchen.getByRole('button', { name: 'Remove the photo' }).click();
  await expect(kitchen.getByRole('button', { name: '+ Add a photo' })).toBeVisible();
  expect((await db(user)).web_recipe_method[0]).toMatchObject({ photo: null, steps: expect.stringContaining('Bake') });
});

test('a pasted recipe keeps its steps', async ({ page }) => {
  await signIn(page, user, bakery({ recipes: [], recipe_ingredients: [], recipe_selling_formats: [], recipe_extra_costs: [] }));
  await page.goto('/dashboard/calculate');
  await page.getByRole('button', { name: 'Write or paste my recipe' }).click();
  await page.getByRole('dialog').getByRole('textbox', { name: 'Your recipe' }).fill('Shortbread\nMakes 12\n\nIngredients\n2 lb bread flour\n1 lb unsalted butter\n\nInstructions\n1. Rub the butter in.\n2. Bake 20 minutes.');
  await page.getByRole('button', { name: 'Read my recipe' }).click();
  await expect(page.getByLabel(/Keep the 2 steps too/)).toBeChecked();
  await page.getByRole('button', { name: 'Add 2 ingredients' }).click();
  await expect(page.getByLabel('Steps, one per line')).toHaveValue('Rub the butter in.\nBake 20 minutes.');
  await expect(page.getByText('✓ Draft saved')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Steps, one per line')).toHaveValue('Rub the butter in.\nBake 20 minutes.');
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(savedNote(page)).toBeVisible();
  expect((await db(user)).web_recipe_method[0].steps).toBe('Rub the butter in.\nBake 20 minutes.');
});

test('public calculator: a box of 6 without an account, and it comes along at sign-up', async ({ page }, info) => {
  await page.goto('/recipe-cost-calculator');
  await page.getByTestId('sizes').getByText('Boxes, dozens and other sizes').click();
  await page.getByRole('button', { name: '+ Box of 6' }).click();
  const box = sizeCard(page, 'Box of 6');
  await box.getByLabel('Its box or bag').fill('Window box');
  await box.getByLabel('Cost each').fill('0.80');
  await expect(box).toContainText('It costs you');
  await expect(box.getByRole('button', { name: /^Use \$/ })).toBeVisible();
  await shot(page, 'sizes-public', info);
  await box.getByRole('button', { name: /^Use \$/ }).click();
  await expect(box.getByTestId('size-profit')).toContainText('You earn');
});
