// Move in, move out: a price list from a spreadsheet, everything in one Excel file, real PDF files, and what it costs to sell.
import { execFileSync } from 'node:child_process';
import { copyFile, readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { readSheetFile } from '../../lib/xlsx-read.js';
import { writeXlsx } from '../../lib/xlsx-write.js';
import { BAKERY } from './fixtures.mjs';
import { db, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  await page.addInitScript(() => { window.localStorage.setItem('cmd_currency', 'USD'); });
  user = `mo-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};
const start = (page, tier, extra = {}) => signIn(page, user, { ...structuredClone(BAKERY), user_settings: [{ user_id: user, currency: 'USD', default_food_cost_percent: 30, unit_system: 'imperial' }], profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }], ...extra });
const names = () => net.events.map((event) => event.event);
const sheet = (rows) => ({ name: 'prices.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.map((row) => row.join(',')).join('\n')) });
const file = (page) => page.locator('input[type=file]');
/** Taps the button and gives the file it saves: { name, bytes, path }. */
async function saved(page, button) {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const path = await download.path();
  if (process.env.SHOTS) await copyFile(path, `${process.env.SHOTS}/${test.info().project.name}-${download.suggestedFilename()}`);
  return { name: download.suggestedFilename(), bytes: await readFile(path), path };
}
const pagesOf = ({ bytes }) => bytes.toString('latin1').match(/\/Type\/Page\/Parent/g)?.length ?? 0;
/** The text of a PDF, or null on a computer without pdftotext. */
function textOf({ path }) {
  try {
    return execFileSync('pdftotext', ['-layout', path, '-'], { encoding: 'utf8' });
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
const has = (pdf, ...texts) => { const text = textOf(pdf); if (text != null) for (const part of texts) expect(text).toContain(part); };

test('import: a list with new prices, new ingredients and a row to fix; recipes follow', async ({ page }) => {
  await start(page, 'business');
  await page.goto('/dashboard/library');
  await page.getByRole('link', { name: 'Import' }).click();
  await expect(page.getByRole('heading', { name: 'Import ingredients' })).toBeVisible();
  await shot(page, 'import-start');
  await file(page).setInputFiles(sheet([['Item', 'Case Price', 'How much', 'Vendor'], ['butter', '$6.00', '250 g', 'Costco'], ['Eggs', '3.60', '1 dozen', ''], ['Bread flour', '$16.50', '25 lb', 'Costco'], ['Vanilla extract', '18', '12 fl oz', ''], ['Yeast', '', '2 lb', ''], ['Bread flour', '15', '25 lb', '']]));
  await page.getByTestId('import-columns').locator('summary').click();
  // A title we don't know: she picks it
  await page.getByLabel('Pack size (optional)').selectOption({ label: 'How much (250 g)' });
  await expect(page.getByTestId('import-update')).toContainText('was $4.00 for 250 g · used in 2 recipes');
  await expect(page.getByTestId('import-new')).toContainText('$16.50 for 25 lb');
  await expect(page.getByTestId('import-rest')).toContainText('Nothing to save: 2');
  const fix = page.getByTestId('import-fix');
  await expect(fix).toContainText('What did you pay?');
  await shot(page, 'import-check');
  // A row stays in its place while it is fixed
  await fix.getByLabel('Price paid').pressSequentially('9.99');
  await expect(fix.getByLabel('Price paid')).toBeFocused();
  await expect(fix).toContainText('These are done');
  await page.getByLabel('Save Vanilla extract').uncheck();
  await expect(page.getByTestId('save-bar')).toContainText('2 new · 1 to update');
  await page.getByRole('button', { name: 'Save 3 ingredients' }).click();
  await expect(page.getByTestId('import-result')).toContainText('2 added, 1 updated');
  // The dearer butter shows what it did to the recipes
  await expect(page.getByTestId('import-result')).toContainText('Butter cake');
  await expect(page.getByTestId('save-bar')).toHaveCount(0);
  await shot(page, 'import-done');
  const { ingredients } = await db(user);
  const of = (name) => ingredients.find((item) => item.name === name);
  expect(of('Butter')).toMatchObject({ purchase_price: 6, purchase_quantity: 250, purchase_unit: 'g', notes: 'Costco' });
  expect(of('Bread flour')).toMatchObject({ purchase_price: 16.5, purchase_quantity: 25, purchase_unit: 'lb', waste_percent: 0, notes: 'Costco' });
  expect(of('Yeast')).toMatchObject({ purchase_price: 9.99, purchase_unit: 'lb' });
  expect(ingredients).toHaveLength(7);
  await expect.poll(names).toEqual(expect.arrayContaining(['ingredient_list_read', 'ingredients_imported']));
});

test('import: pasted rows without titles, and only what fits the plan', async ({ page }) => {
  await start(page, 'free', { ingredients: [...structuredClone(BAKERY).ingredients, ...Array.from({ length: 13 }, (_, i) => ({ ...BAKERY.ingredients[0], id: `x${i}`, name: `Extra ${i}` }))] });
  await page.goto('/dashboard/library/import');
  await page.getByText('Or paste rows from a sheet').click();
  await page.getByLabel('Rows from your sheet').fill('Oats\t6.50\t10 lb\nHoney\t12.00\t3 lb\nSalt\t2.00\t500 g\nCocoa\t9.75\t1 bag');
  await page.getByRole('button', { name: 'Read these rows' }).click();
  await expect(page.getByTestId('import-new')).toContainText('$6.50 for 10 lb');
  await expect(page.getByTestId('import-new')).toContainText('“bag” doesn’t say how much is in it');
  // 18 of 20 are used
  await expect(page.getByTestId('save-bar')).toContainText('Your plan includes 20 ingredients, so 2 new ones fit');
  await expect(page.getByRole('button', { name: 'Save 4 ingredients' })).toBeDisabled();
  await page.getByRole('button', { name: 'Keep the first 2' }).click();
  await page.getByRole('button', { name: 'Save 3 ingredients' }).click();
  await expect(page.getByTestId('import-result')).toContainText('2 added, 1 updated. The rest is below.');
  expect((await db(user)).ingredients).toHaveLength(20);
});

test('import: an Excel file, a wrong file, and an empty account', async ({ page }) => {
  await start(page, 'free', { ingredients: [], recipes: [], recipe_ingredients: [], recipe_selling_formats: [], recipe_extra_costs: [] });
  await page.goto('/dashboard/library');
  await page.getByRole('link', { name: 'Import a spreadsheet' }).click();
  await file(page).setInputFiles({ name: 'old.xls', mimeType: 'application/vnd.ms-excel', buffer: Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3]) });
  await expect(page.getByRole('alert').filter({ hasText: 'We couldn’t open that file' })).toBeVisible();
  const template = await saved(page, page.getByRole('button', { name: 'No list yet? Download an empty one' }));
  expect(template.bytes.toString()).toContain('All-purpose flour,16.50,25,lb');
  await file(page).setInputFiles({ name: 'list.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(await writeXlsx([{ name: 'About', columns: [['Hello', 'text']], rows: [['Our list']] }, { name: 'Prices', columns: [['Ingredient', 'text'], ['Price paid (USD)', 'money'], ['Pack size', 'number'], ['Unit', 'text']], rows: [['Flour', 16.5, 25, 'lb'], ['Eggs', 4.2, 1, 'dozen']] }])) });
  await page.getByRole('button', { name: 'Save 2 ingredients' }).click();
  await expect(page.getByTestId('import-result')).toContainText('2 added.');
  await page.getByRole('link', { name: 'See my ingredients' }).click();
  await expect(page.getByText('Flour', { exact: true })).toBeVisible();
});

test('selling fees: Etsy and a market booth on a saved recipe, and one tap on the next', async ({ page }) => {
  await start(page, 'business', { recipe_extra_costs: [], recipe_ingredients: BAKERY.recipe_ingredients.filter((row) => row.id !== 'c5') });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await page.getByRole('button', { name: 'Add these costs' }).click();
  const form = page.getByTestId('extra-costs-form');
  const fees = form.getByTestId('selling-fees');
  await fees.getByRole('button', { name: '+ Etsy' }).click();
  // 9.5% of $1.50 + $0.45, shared by the 12 in an order
  await fees.getByLabel('In one order').fill('12');
  await expect(fees).toContainText('$0.18 of each piece at $1.50');
  await fees.getByRole('button', { name: '+ Market booth' }).click();
  await fees.getByLabel('Plus').last().fill('40');
  await expect(fees).toContainText('How many?');
  await expect(form.getByRole('button', { name: 'Save these costs' })).toBeDisabled();
  await fees.getByLabel('Sold that day').fill('200');
  await shot(page, 'fees-form');
  await form.getByRole('button', { name: 'Save these costs' }).click();
  const table = page.getByTestId('full-cost');
  await expect(table).toContainText('Etsy, 9.5% + $0.45');
  await expect(table).toContainText('Market booth, $40.00 a day');
  await expect(page.getByTestId('cost-summary')).toContainText('fees $0.38');
  await shot(page, 'fees-saved');
  const data = await db(user);
  expect(data.recipe_extra_costs[0].fees).toEqual([{ name: 'Etsy', percent: 9.5, amount: 0.45, per: 'sale', count: 12 }, { name: 'Market booth', percent: 0, amount: 40, per: 'day', count: 200 }]);
  expect(data.web_cost_settings[0].fees).toHaveLength(2);
  // The next recipe takes them over
  await page.goto('/dashboard/dishes/view?id=cake');
  await page.getByRole('button', { name: 'Add these costs' }).click();
  await fees.getByRole('button', { name: '+ Market booth' }).click();
  await expect(fees.getByLabel('Sold that day')).toHaveValue('200');
});

test('selling fees on the new recipe screen and on a public calculator', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  const extras = page.getByTestId('public-extra-costs').first();
  await extras.locator('summary').click();
  const suggested = page.getByText(/^Suggested per/).first().locator('..');
  const before = Number((await suggested.textContent()).match(/\$([\d.]+)/)[1]);
  await extras.getByRole('button', { name: '+ Etsy' }).click();
  await expect(page.getByText(/^Selling fees per/).first()).toBeVisible();
  // The price now also pays 9.5% + $0.45
  await expect.poll(async () => Number((await suggested.textContent()).match(/\$([\d.]+)/)[1])).toBeCloseTo((before + 0.45) / 0.905, 1);
  await shot(page, 'fees-public');
});

test('download all: one Excel file, a CSV, cost sheets and a recipe book', async ({ page }) => {
  await start(page, 'hobbyist', { web_recipe_method: [{ recipe_id: 'cake', user_id: user, steps: 'Cream the butter\nBake for 40 minutes', photo: null, category: null }], web_packaging: [{ id: 'p1', user_id: user, name: 'Cookie bag', cost: 0.1, pack_price: null, pack_quantity: null }] });
  await page.goto('/dashboard/dishes');
  const open = page.getByRole('button', { name: 'Download all' });
  await open.click();
  const menu = page.getByTestId('download-menu');
  await shot(page, 'download-menu');
  const book = await saved(page, menu.getByRole('button', { name: /Everything in one Excel file/ }));
  expect(book.name).toMatch(/^costmydish-everything-\d{4}-\d\d-\d\d\.xlsx$/);
  const sheets = Object.fromEntries((await readSheetFile(new Uint8Array(book.bytes), book.name)).map(({ name, rows }) => [name, rows]));
  expect(Object.keys(sheets)).toEqual(['Recipes', 'Recipe ingredients', 'Steps', 'Ingredients', 'Packaging']);
  expect(sheets.Recipes.map((row) => row[0])).toEqual(['Recipe', 'Butter cake', 'Chocolate chip cookies']);
  expect(sheets.Steps[2]).toEqual(['Butter cake', '2', 'Bake for 40 minutes']);
  expect(sheets.Ingredients.find((row) => row[0] === 'Butter').slice(1, 4)).toEqual(['4', '250', 'g']);
  await open.click();
  const csv = await saved(page, menu.getByRole('button', { name: /All recipes as CSV/ }));
  expect(csv.bytes.toString().split('\n')[1]).toMatch(/^Butter cake,Cakes?,1,Whole.*,40\.00,/);
  await open.click();
  const costs = await saved(page, menu.getByRole('button', { name: /All cost sheets as PDF/ }));
  expect(costs.name).toMatch(/cost-sheets-.*\.pdf$/);
  expect(pagesOf(costs)).toBe(2);
  has(costs, 'Butter cake', 'Chocolate chip cookies', 'Selling analysis');
  await open.click();
  const recipes = await saved(page, menu.getByRole('button', { name: /Recipe book as PDF/ }));
  expect(pagesOf(recipes)).toBe(2);
  has(recipes, 'Bake for 40 minutes', 'Makes 24 pieces');
  expect(textOf(recipes) ?? '').not.toContain('$');
  await expect.poll(() => names().filter((name) => name === 'export_all_completed').length).toBe(4);
});

test('download all is locked on the free plan', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/dishes');
  await page.getByRole('button', { name: 'Download · Upgrade' }).click();
  await expect(page.getByText('Downloads come with Hobbyist and Business')).toBeVisible();
});

test('PDF files: a quote, an invoice, a cost sheet, a kitchen sheet and labels', async ({ page }) => {
  const logo = `data:image/png;base64,${(await readFile(new URL('./files/logo.png', import.meta.url))).toString('base64')}`;
  await start(page, 'business', { web_business: [{ user_id: user, profile: { name: 'Oak Bakery', address: '1 Oak Rd, Austin, TX 78701', phone: '512-555-0134', tax: '8.25', deposit: '50', depositType: 'percent', payment: 'Venmo @oak', cardFee: '2.9' }, logo }] });
  await page.goto('/dashboard/quotes/edit?new=1');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByTestId('dish-picker').getByRole('button', { name: /Butter cake/ }).click();
  await page.getByLabel('Customer name').fill('Zoë Łukasz');
  // 2.9% of $43.30
  await expect(page.getByTestId('quote-profit')).toContainText('with a card fee of $1.26');
  await expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible();
  const pdf = (name = 'Download PDF') => page.getByRole('button', { name, exact: true });
  const quote = await saved(page, pdf());
  expect(quote.name).toMatch(/^Quote 1.*\.pdf$/);
  expect(pagesOf(quote)).toBe(1);
  has(quote, 'Oak Bakery', 'Zoë Łukasz', 'Butter cake', '$43.30', 'Venmo @oak', 'Customer signature');
  expect(textOf(quote) ?? '').not.toMatch(/card fee|profit/i);
  await shot(page, 'quote-pdf');

  await page.goto('/dashboard/dishes/view?id=cookies');
  const cost = await saved(page, page.getByRole('button', { name: 'Cost sheet PDF' }));
  expect(cost.name).toBe('chocolate-chip-cookies-cost-sheet.pdf');
  has(cost, 'Chocolate chip cookies', 'Cookie bag', 'Full cost and real profit');
  const kitchen = await saved(page, page.locator('#kitchen').getByRole('button', { name: 'Download PDF' }));
  has(kitchen, 'Makes 24 pieces', 'All-purpose flour');

  await page.goto('/dashboard/dishes/label?id=cake');
  await page.getByLabel('Net weight (food only)').fill('24');
  await page.getByLabel(/^I checked the allergens/).check();
  const label = await saved(page, pdf());
  has(label, 'Contains: Milk, Egg, Wheat', 'Net Wt 24 oz');
  // Saving the file saves the label too, as printing does
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  expect((textOf(label) ?? 'Contains:'.repeat(6)).match(/Contains:/g)).toHaveLength(6);
  await expect.poll(names).toContain('tool_pdf_saved');
});

test('PDF files on the public tools: a nutrition label and the kitchen chart', async ({ page }) => {
  await page.goto('/nutrition-label-maker');
  const blank = await saved(page, page.getByRole('button', { name: 'Download PDF: Blank nutrition labels' }));
  expect(pagesOf(blank)).toBe(1);
  has(blank, 'Nutrition Facts', 'Total Carbohydrate');
  await page.goto('/kitchen-conversion-chart');
  const chart = await saved(page, page.getByRole('button', { name: 'Download PDF' }).first());
  expect(pagesOf(chart)).toBe(1);
  has(chart, 'Kitchen conversion chart', '350°F');
});
