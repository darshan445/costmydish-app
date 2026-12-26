// After a receipt: what each dish earns, and a price that brings it back. The answers are what the live reader gave on 25 December 2026
// for a US warehouse receipt, a US grocery receipt, an Indian shop bill (photos) and a US supplier invoice (PDF). Expected numbers were
// worked out outside the app. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, db, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `pr-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};

const line = (raw_text, name, packs, pack_size, pack_unit, line_total, kind = 'food') => ({ raw_text, name, kind, packs, pack_size, pack_unit, line_total, unsure: false });
const CLUB = [
  line('120533 BREAD FLOUR 25LB', 'bread flour', 1, 25, 'lb', 21.49), line('339142 BUTTER UNSLTD 4/1LB', 'butter', 1, 4, 'lb', 18.99), line('551207 LRG EGGS 24CT', 'eggs', 1, 24, 'piece', 8.98),
  line('771034 VANILLA EXT PURE 16OZ', 'vanilla extract', 1, 16, 'oz', 26.99), line('220418 LT BRN SUGAR 7LB', 'brown sugar', 1, 7, 'lb', 7.49), line('221006 PWDR SUGAR 7LB', 'powdered sugar', 1, 7, 'lb', 7.89),
  line('803122 HVY WHIP CRM 640Z', 'heavy whipping cream', 1, 640, 'ml', 10.79), line('991760 CLR COOKIE BAGS 200CT', 'cookie bags', 1, 200, 'piece', 12.99, 'packaging'), line('441055 PAPER TOWEL 12ROLL', 'paper towels', 1, 12, 'piece', 21.99, 'packaging'),
];
const INVOICE = [
  line('1 CS 36/1 LB BUTTER SOLID UNSALTED AA 104.40 104.40', 'BUTTER', 1, 36, 'lb', 104.4), line('2 BG 50 LB FLOUR BREAD UNBLEACHED 22.85 45.70', 'FLOUR', 2, 50, 'lb', 45.7), line('1 CS 15/1 DZ EGG LARGE GRADE AA 43.50 43.50', 'EGG', 1, 15, 'dozen', 43.5),
  line('1 CS 4/1 GAL MILK WHOLE 16.20 16.20', 'MILK', 1, 4, 'gallon', 16.2), line('2 EA 32 OZ VANILLA EXTRACT PURE 48.75 97.50', 'VANILLA EXTRACT', 2, 32, 'oz', 97.5), line('1 BG 25 LB SUGAR POWDERED 10X 21.10 21.10', 'SUGAR', 1, 25, 'lb', 21.1),
];
const INDIA = [
  line('AMUL BUTTER 500G 2 285.00 570.00', 'butter', 2, 500, 'g', 570), line('MAIDA 1KG 5 46.00 230.00', 'maida', 5, 1000, 'g', 230), line('SUGAR LOOSE 2.500 44.00 110.00', 'sugar', 1, 2500, 'g', 110),
  line('COCOA PWDR 150G 2 210.00 420.00', 'cocoa powder', 2, 150, 'g', 420), line('EGGS TRAY 30PC 1 195.00 195.00', 'eggs', 1, 30, 'piece', 195),
];
const scanOf = (items, receipt) => ({ status: 200, body: { store: 'TEST WAREHOUSE CLUB #482', date: '2026-12-24', currency: 'USD', items, truncated: false, allowance: { limit: 100, used: 1, remaining: 99, period: 'month' }, ...receipt } });

const item = (id, name, price, size, unit) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit });
const recipe = (id, name, at) => ({ id, name, category: 'dessert', target_food_cost_percent: 30, is_archived: false, created_at: `2026-10-0${at}T00:00:00Z`, updated_at: '2026-10-02T00:00:00Z' });
const uses = (recipe_id, rows) => rows.map(([ingredient_id, quantity, unit], index) => ({ id: `${recipe_id}-${index}`, recipe_id, ingredient_id, quantity, unit }));
const format = (id, recipe_id, unit_quantity, selling_price, unit, is_default = true) => ({ id, recipe_id, name: id, unit_quantity, selling_price, is_default, selling_unit_id: `unit-${unit}`, created_at: '2026-10-02T00:00:00Z' });
const extras = (recipe_id, packaging, labour_minutes, labour_hourly_rate, overhead_value) => ({ recipe_id, packaging, labour_minutes, labour_hourly_rate, overhead_type: 'amount', overhead_value });

/** Sarah, a home baker in Austin: cookies and cupcakes with packaging and labor, rolls without. */
const US = {
  ingredients: [item('flour', 'Bread flour', 18.99, 25, 'lb'), item('butter', 'Unsalted butter', 14.8, 4, 'lb'), item('eggs', 'Eggs', 7.98, 24, 'piece'), item('vanilla', 'Vanilla extract', 22.99, 16, 'fl_oz'), item('brown', 'Light brown sugar', 2.79, 2, 'lb'), item('powdered', 'Powdered sugar', 2.79, 2, 'lb'), item('cream', 'Heavy whipping cream', 9.49, 64, 'fl_oz'), item('gran', 'Granulated sugar', 3.49, 4, 'lb'), item('ap', 'All-purpose flour', 2.99, 5, 'lb')],
  recipes: [recipe('cookies', 'Brown sugar cookies', 1), recipe('cupcakes', 'Vanilla cupcakes', 2), recipe('rolls', 'Cinnamon rolls', 3)],
  recipe_ingredients: [
    ...uses('cookies', [['flour', 360, 'g'], ['butter', 226.8, 'g'], ['brown', 330, 'g'], ['eggs', 2, 'piece'], ['vanilla', 2, 'tsp']]),
    ...uses('cupcakes', [['flour', 300, 'g'], ['butter', 453.6, 'g'], ['powdered', 500, 'g'], ['eggs', 4, 'piece'], ['vanilla', 3, 'tsp'], ['cream', 0.5, 'cup']]),
    ...uses('rolls', [['flour', 600, 'g'], ['butter', 250, 'g'], ['brown', 220, 'g'], ['eggs', 2, 'piece'], ['cream', 1, 'cup']]),
  ],
  recipe_selling_formats: [format('cookies-each', 'cookies', 24, 2.07, 'piece'), format('cupcakes-each', 'cupcakes', 24, 3.5, 'piece'), format('rolls-each', 'rolls', 12, 4.5, 'piece'), format('rolls-box', 'rolls', 1, 42, 'box', false)],
  recipe_extra_costs: [extras('cookies', [{ name: 'Bag', cost: 0.45, quantity: 1, per: 'item' }, { name: 'Sticker', cost: 0.15, quantity: 1, per: 'item' }], 60, 20, 2), extras('cupcakes', [{ name: 'Liner and box', cost: 0.35, quantity: 1, per: 'item' }], 90, 20, null)],
};
const start = (page, scan, data = US, currency = 'USD') => signIn(page, user, { ...structuredClone(data), scan, profiles: [{ id: user, full_name: 'Sarah', subscription_tier: 'business' }], user_settings: [{ user_id: user, currency, default_food_cost_percent: 30, unit_system: currency === 'USD' ? 'imperial' : 'metric' }] });
const read = async (page) => {
  await page.goto('/dashboard/library/scan');
  await page.locator('input[type=file][multiple]').setInputFiles(new URL('./files/receipt.png', import.meta.url).pathname);
  await page.getByRole('button', { name: 'Read this receipt' }).click();
  await expect(page.getByRole('heading', { name: 'Check your receipt' })).toBeVisible();
};
const receiptRow = (page, raw) => page.getByTestId('receipt-row').filter({ hasText: raw });
const saveAll = (page) => page.getByTestId('save-bar').getByRole('button', { name: /^Save/ }).click();
const report = (page) => page.getByTestId('price-impact');
const dish = (page, name) => page.getByTestId('impact-dish').filter({ hasText: name });
const price = async (id) => (await db(user)).recipe_selling_formats.find((entry) => entry.id === id).selling_price;

test('US warehouse receipt: only the cookies need a new price; it survives a reload until closed', async ({ page }) => {
  await start(page, scanOf(CLUB));
  await read(page);
  // The reader said 640 ml and "brown sugar"
  await expect(receiptRow(page, 'HVY WHIP CRM').getByTestId('new-price')).toContainText('$10.79 for 64 fl oz');
  await expect(receiptRow(page, 'LT BRN SUGAR')).toHaveAttribute('data-status', 'ready');
  await expect(receiptRow(page, 'COOKIE BAGS')).toContainText('New packaging');
  await receiptRow(page, 'PAPER TOWEL').getByRole('button', { name: /^Change/ }).click();
  await receiptRow(page, 'PAPER TOWEL').getByLabel(/Packaging for/).selectOption('skip');
  await shot(page, 'us-1-review');
  await saveAll(page);

  await expect(report(page).getByRole('heading')).toHaveText('3 recipes earn less');
  await expect(report(page)).toContainText('Went up: Unsalted butter 28.3%, Vanilla extract 17.4%, Heavy whipping cream 13.7% and 2 more');
  await expect(report(page)).toContainText('Went down: Light brown sugar 23.3%, Powdered sugar 19.2%');
  await expect(page.getByTestId('impact-dish').first()).toContainText('Brown sugar cookies');
  await expect(dish(page, 'cookies').getByTestId('impact-profit')).toHaveText('Real profit per piece: $0.36 → $0.34');
  await expect(dish(page, 'cookies')).toContainText('Full cost $1.71 → $1.73');
  await expect(dish(page, 'cookies')).toContainText('$2.10 keeps the $0.36 you earned on each.');
  await expect(dish(page, 'cupcakes').getByTestId('impact-profit')).toHaveText('Real profit per piece: $1.55 → $1.50');
  await expect(dish(page, 'cupcakes')).toContainText('That’s less than 5%, so your price can stay.');
  await expect(dish(page, 'rolls')).toContainText('Left after ingredients per piece: $4.03 → $3.97');
  await expect(dish(page, 'rolls')).toContainText('Packaging and labor aren’t in this yet');
  await expect(page.getByTestId('impact-offer')).toHaveCount(1);
  // Nothing changes by itself
  await expect(report(page).getByRole('button', { name: 'Change prices' })).toBeDisabled();
  expect(await price('cookies-each')).toBe(2.07);
  await shot(page, 'us-2-report');

  // She wants a rounder price
  const field = report(page).getByLabel('New price per piece for Brown sugar cookies');
  await expect(field).toHaveValue('2.10');
  await field.fill('2,25');
  await expect(report(page)).toContainText('Remove the comma');
  await expect(report(page).getByRole('button', { name: 'Change 1 price' })).toBeDisabled();
  await field.fill('2.25');
  await report(page).getByRole('button', { name: 'Change 1 price' }).click();
  await expect(dish(page, 'cookies')).toContainText('Price per piece changed from $2.07 to $2.25.');
  await expect(dish(page, 'cookies').getByTestId('impact-profit')).toHaveText('Real profit per piece: $0.36 → $0.52');
  expect(await price('cookies-each')).toBe(2.25);
  await expect(page.getByTestId('impact-offer')).toHaveCount(0);
  await shot(page, 'us-3-changed');

  await page.reload();
  await expect(dish(page, 'cookies')).toContainText('changed from $2.07 to $2.25');
  await dish(page, 'cookies').getByRole('button', { name: /^Undo/ }).click();
  await expect(dish(page, 'cookies')).toContainText('$2.10 keeps the $0.36');
  expect(await price('cookies-each')).toBe(2.07);
  // On to the Library: still there, until she closes it
  await page.getByRole('link', { name: 'Done', exact: true }).click();
  await page.waitForURL(/\/dashboard\/library$/);
  await expect(page.getByRole('heading', { name: 'Ingredients', exact: true })).toBeVisible();
  await expect(report(page).getByRole('heading')).toHaveText('3 recipes earn less');
  await shot(page, 'us-4-library');
  await report(page).getByRole('button', { name: 'Close' }).click();
  await expect(report(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Unsalted butter/ })).toBeVisible();
  await expect(report(page)).toHaveCount(0);
});

test('US supplier invoice (PDF): cheaper by the case, so recipes earn more and no price is asked for', async ({ page }) => {
  await start(page, scanOf(INVOICE, { store: 'LONE STAR FOODSERVICE SUPPLY' }));
  await read(page);
  // "SUGAR" is powdered and "FLOUR" is bread flour: the printed text says so
  await expect(receiptRow(page, 'SUGAR POWDERED').getByTestId('new-price')).toContainText('$21.10 for 25 lb');
  await receiptRow(page, 'MILK WHOLE').getByLabel('Ingredient for').selectOption('skip');
  await saveAll(page);
  await expect(report(page).getByRole('heading')).toHaveText('3 recipes earn more');
  await expect(dish(page, 'cookies').getByTestId('impact-profit')).toHaveText('Real profit per piece: $0.36 → $0.39');
  await expect(dish(page, 'cupcakes').getByTestId('impact-profit')).toHaveText('Real profit per piece: $1.55 → $1.63');
  await expect(page.getByTestId('impact-offer')).toHaveCount(0);
  const { ingredients } = await db(user);
  const packOf = (id) => { const found = ingredients.find((entry) => entry.id === id); return [found.purchase_price, found.purchase_quantity, found.purchase_unit]; };
  expect([packOf('powdered'), packOf('flour'), packOf('gran'), packOf('ap')]).toEqual([[21.1, 25, 'lb'], [22.85, 50, 'lb'], [3.49, 4, 'lb'], [2.99, 5, 'lb']]);
  await shot(page, 'pdf-report');
});

test('Indian shop bill: the same in rupees', async ({ page }) => {
  await start(page, scanOf(INDIA, { store: 'SHREE KIRANA STORES', currency: 'INR' }), {
    ingredients: [item('butter', 'Butter', 250, 500, 'g'), item('maida', 'Maida', 40, 1, 'kg'), item('sugar', 'Sugar', 42, 1, 'kg'), item('cocoa', 'Cocoa powder', 195, 150, 'g'), item('eggs', 'Eggs', 180, 30, 'piece')],
    recipes: [recipe('cake', 'Chocolate cake 1 kg', 1)],
    recipe_ingredients: uses('cake', [['butter', 250, 'g'], ['maida', 300, 'g'], ['sugar', 400, 'g'], ['cocoa', 60, 'g'], ['eggs', 5, 'piece']]),
    recipe_selling_formats: [format('cake-whole', 'cake', 1, 550, 'whole')],
    recipe_extra_costs: [extras('cake', [{ name: 'Cake box', cost: 14, quantity: 1, per: 'item' }], 60, 60, 20)],
  }, 'INR');
  await read(page);
  await saveAll(page);
  await expect(dish(page, 'Chocolate cake').getByTestId('impact-profit')).toHaveText('Real profit per whole dish: ₹194.20 → ₹165.60');
  await expect(report(page)).toContainText('₹578.60 keeps the ₹194.20 you earned on each.');
  await report(page).getByLabel('Change the price of Chocolate cake 1 kg').check();
  await report(page).getByRole('button', { name: 'Change 1 price' }).click();
  await expect(dish(page, 'Chocolate cake').getByTestId('impact-profit')).toHaveText('Real profit per whole dish: ₹194.20 → ₹194.20');
  expect(await price('cake-whole')).toBe(578.6);
  await shot(page, 'india-report');
});

test('US grocery receipt: "2 @ 5.79" read as one pack is caught before it reaches a price', async ({ page }) => {
  await start(page, scanOf([line('LAND BTR UNSLT 1LB 11.58 F', 'butter', 1, 1, 'lb', 11.58), line('GM AP FLOUR 5 LB 3.29 F', 'flour', 1, 5, 'lb', 3.29), line('GM GRAN SUGAR 4 LB 3.99 F', 'sugar', 1, 4, 'lb', 3.99)], { store: 'GREEN MARKET GROCERY' }));
  await read(page);
  const butter = receiptRow(page, 'LAND BTR');
  await expect(butter).toHaveAttribute('data-status', 'check');
  await expect(butter).toContainText('If you bought more than one, change “Packs bought”');
  await shot(page, 'grocery-review');
  await butter.getByRole('button', { name: 'Change the numbers' }).click();
  await butter.getByLabel('Packs bought').fill('2');
  await butter.getByLabel('This line is right').check();
  await saveAll(page);
  await expect(report(page)).toContainText('Unsalted butter 56.5%');
  await expect(dish(page, 'rolls')).toContainText('Left after ingredients');
  await shot(page, 'grocery-report');
});

test('several recipes at once, both ways a recipe is sold, and a save that fails', async ({ page }) => {
  await start(page, scanOf([line('339142 BUTTER UNSLTD 4/1LB', 'butter', 1, 4, 'lb', 21.99)]), { ...US, recipe_selling_formats: US.recipe_selling_formats.map((entry) => (entry.id === 'rolls-each' ? { ...entry, selling_price: 1.2 } : entry.id === 'rolls-box' ? { ...entry, selling_price: 12 } : entry.id === 'cupcakes-each' ? { ...entry, selling_price: 2.5 } : entry)) });
  await read(page);
  await saveAll(page);
  await expect(page.getByTestId('impact-offer')).toHaveCount(4);
  await expect(dish(page, 'rolls').getByTestId('impact-offer')).toHaveCount(2);
  await report(page).getByRole('button', { name: 'Select all 3' }).click();
  await db(user, { fails: [{ name: 'recipe_selling_formats', method: 'PATCH', times: 1 }] });
  await report(page).getByRole('button', { name: 'Change 4 prices' }).click();
  await expect(report(page).getByRole('alert')).toHaveText('Couldn’t change the price. Try again.');
  await report(page).getByRole('button', { name: /^Change \d price/ }).click();
  await expect(report(page).getByRole('alert')).toHaveCount(0);
  await expect(page.getByTestId('impact-offer')).toHaveCount(0);
  for (const id of ['cookies-each', 'cupcakes-each', 'rolls-each', 'rolls-box']) expect(await price(id)).toBeGreaterThan({ 'cookies-each': 2.07, 'cupcakes-each': 2.5, 'rolls-each': 1.2, 'rolls-box': 12 }[id]);
  await shot(page, 'several');
});
