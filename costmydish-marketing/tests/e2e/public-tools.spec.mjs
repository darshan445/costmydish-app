// Public tools and guides: serving and party calculators, start-up costs, full cost, menu list, sheet import, saved forms. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { db, isolate } from './helpers.mjs';

let net;
test.beforeEach(async ({ page }) => {
  net = await isolate(page);
  await page.addInitScript(() => {
    window.localStorage.setItem('cmd_currency', 'USD');
    window.prints = [];
    new MutationObserver((changes) => changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => {
      if (node.tagName === 'IFRAME' && node.srcdoc) { window.prints.push(node.srcdoc); node.addEventListener('load', () => { node.contentWindow.print = () => {}; }, { capture: true }); }
    }))).observe(document, { childList: true, subtree: true });
  });
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};
/** The value next to a label in a result box. */
const result = (page, label) => page.locator('main span', { hasText: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).locator('xpath=following-sibling::span[contains(@class, "text-right")]');
const lastPrint = (page) => page.evaluate(() => window.prints.at(-1) ?? '');
/** An input by the start of its label: the unit and the hint are part of its name. */
const field = (page, name) => page.getByRole('textbox', { name: new RegExp(`^${name}`) });

const NEW_PAGES = ['cake-serving-chart', 'sheet-cake-sizes', 'how-much-rice-per-person', 'how-much-pasta-per-person', 'how-much-meat-per-person', 'how-much-brisket-per-person', 'how-much-pulled-pork-per-person', 'wedding-alcohol-calculator', 'how-to-start-a-home-bakery', 'how-to-start-a-catering-business', 'how-to-start-a-food-truck'];
for (const slug of NEW_PAGES) {
  test(`${slug}: loads, one h1, byline, no errors`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/${slug}`);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main').getByText('founder of CostMyDish').first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
    await shot(page, slug);
    expect(errors).toEqual([]);
  });
}

test('cake servings: suggested tiers, wedding slices, kept top, own cakes, print', async ({ page }) => {
  await page.goto('/cake-serving-chart');
  await expect(result(page, 'Servings')).toHaveText('60');
  await expect(result(page, 'To spare')).toHaveText('10');
  await expect(result(page, 'Cost per serving')).toHaveText('$1.00');
  await page.getByText('+ Add a cake').click();
  // 60 and an 8 inch round of 20
  await expect(result(page, 'Servings')).toHaveText('80');
  await page.getByRole('button', { name: 'Remove cake 1' }).click();
  await expect(result(page, 'Servings')).toHaveText('60');
  await field(page, 'Guests who will have cake').fill('100');
  await page.getByText('Wedding', { exact: true }).click();
  const full = Number(await result(page, 'Servings').textContent());
  expect(full).toBeGreaterThanOrEqual(100);
  await page.getByText('Keep the top tier').click();
  expect(Number(await result(page, 'Servings').textContent())).toBeGreaterThanOrEqual(100);
  await page.getByRole('button', { name: 'Print the full chart' }).click();
  await expect.poll(() => lastPrint(page)).toContain('Cake serving chart');
  await field(page, 'Guests who will have cake').fill('');
  await expect(result(page, 'Cost per serving')).toHaveText('—');
});

test('sheet cakes: sizes, own size, piece size', async ({ page }) => {
  await page.goto('/sheet-cake-sizes');
  await expect(result(page, 'Pieces from one cake')).toHaveText('36');
  await expect(result(page, 'Cakes for 60 guests')).toHaveText('2');
  await page.locator('label', { hasText: '2 × 2 in' }).click();
  await expect(result(page, 'Pieces from one cake')).toHaveText('54');
  await page.getByLabel('Sheet cake size').selectOption('quarter');
  await expect(result(page, 'Pieces from one cake')).toHaveText('24');
  await field(page, 'Length').fill('1');
  await expect(page.getByLabel('Sheet cake size')).toHaveValue('own');
  await expect(result(page, 'Pieces from one cake')).toHaveText('—');
});

test('portions: brisket, kilos, children, a bad number, saved to an account', async ({ page }, info) => {
  await page.goto('/how-much-brisket-per-person');
  // 25 × 5.33 oz ÷ 16 ÷ 0.5 = 16.7 lb
  await expect(result(page, 'Raw brisket to buy')).toHaveText('17 lb');
  await expect(result(page, 'Cost')).toHaveText('$102.00');
  await field(page, 'Adults').fill('20');
  await field(page, 'Children').fill('10');
  await expect(result(page, 'Raw brisket to buy')).toHaveText('17 lb');
  await expect(result(page, 'Cost per person')).toHaveText('$3.40');
  await page.getByText('Kilograms', { exact: true }).click();
  await expect(result(page, 'Raw brisket to buy')).toContainText('kg');
  await page.getByText('Pounds', { exact: true }).click();
  await field(page, 'Portion per adult').fill('0');
  await expect(page.getByText('Enter how many people are eating')).toBeVisible();
  await field(page, 'Portion per adult').fill('5.33');
  await page.getByRole('link', { name: 'Save this free' }).click();
  await expect(page).toHaveURL(/\/signup/);
  await expect(page.getByTestId('pending-dish-card')).toContainText('for 30');
  const user = `pt-${info.project.name}-${info.testId}-${Date.now()}`.toLowerCase();
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('test-only-123');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Brisket for 30', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Save recipe', exact: true }).click();
  await expect(page.locator('#calculator-result').getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  await expect.poll(async () => (await db(user)).recipes?.[0]?.name).toBe('Brisket for 30');
  expect((await db(user)).ingredients[0].name).toBe('Beef brisket, whole');
});

test('portions: rice, pasta, pulled pork buns, chicken', async ({ page }) => {
  await page.goto('/how-much-rice-per-person');
  await expect(result(page, 'Dry rice to buy')).toHaveText('5.5 lb');
  await expect(result(page, 'In dry cups')).toHaveText('12.5 cups');
  await page.goto('/how-much-pasta-per-person');
  await expect(result(page, 'Dry pasta to buy')).toContainText('lb');
  await page.goto('/how-much-pulled-pork-per-person');
  await expect(result(page, 'Raw pork to buy')).toContainText('lb');
  await page.goto('/how-much-meat-per-person');
  const before = await result(page, 'Raw meat to buy').textContent();
  await page.getByLabel('Cut').selectOption({ index: 3 });
  await expect(result(page, 'Raw meat to buy')).not.toHaveText(before);
});

test('drinks: full bar, beer and wine, a split that is not 100, more drinkers than guests', async ({ page }) => {
  await page.goto('/wedding-alcohol-calculator');
  await expect(result(page, 'Drinks to plan for')).toHaveText('400');
  await expect(result(page, 'Wine')).toHaveText('40 bottles (3 cases + 4)');
  await expect(result(page, 'Beer')).toHaveText('80 bottles (4 cases)');
  await expect(result(page, 'Spirits')).toHaveText('8 bottles');
  await field(page, 'Beer').fill('30');
  await expect(page.getByText('add up to 110%')).toBeVisible();
  await page.getByText('Beer and wine', { exact: true }).click();
  await expect(result(page, 'Drinks to plan for')).toHaveText('400');
  await expect(result(page, 'Spirits')).toHaveCount(0);
  await page.getByText('Change the prices').click();
  await field(page, 'Wine, 750 ml').fill('0');
  await field(page, 'Guests who drink alcohol').fill('200');
  await expect(page.getByText('More people drinking than guests')).toBeVisible();
  await field(page, 'Guests who drink alcohol').fill('50');
  await page.getByRole('button', { name: 'Print the shopping list' }).click();
  await expect.poll(() => lastPrint(page)).toContain('50 drinking alcohol');
});

test('start-up costs: totals, a price below cost, quote template', async ({ page }) => {
  await page.goto('/how-to-start-a-home-bakery');
  await expect(result(page, 'Before you open')).toHaveText('$2,400');
  await expect(result(page, 'Money to have ready')).toHaveText('$2,697');
  await expect(result(page, 'Dozens a month to break even')).toHaveText('18');
  await field(page, 'Price per dozen').fill('10');
  await expect(page.getByText('doesn’t cover the cost of one dozen')).toBeVisible();
  await expect(result(page, 'Dozens a month to break even')).toHaveText('—');
  await page.goto('/how-to-start-a-food-truck');
  await expect(result(page, 'Plates a month to break even')).toHaveText('441');
  await page.goto('/how-to-start-a-catering-business');
  await page.getByRole('button', { name: 'Print a blank quote' }).click();
  await expect.poll(() => lastPrint(page)).toContain('Catering quote');
  expect(await lastPrint(page)).not.toContain('$1,530.00');
  await page.getByRole('button', { name: 'Print the example' }).click();
  await expect.poll(() => lastPrint(page)).toContain('$1,530.00');
});

test('recipe cost: packaging and time stay out of the food cost %', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  const calculator = page.locator('#calculator-result');
  await field(page, 'Your price per piece').fill('2');
  const foodCost = calculator.getByText('Food cost', { exact: true }).locator('..');
  await expect(foodCost).toContainText('9.4%');
  const extras = page.getByTestId('public-extra-costs');
  await extras.locator('summary').click();
  await extras.getByLabel('Minutes per batch').fill('30');
  await extras.getByLabel('Pay per hour').fill('20');
  await expect(extras).toContainText('Added per batch');
  await expect(extras).toContainText('$10.00');
  // One cost for everything, and the food cost % still counts ingredients only
  await expect(calculator.getByText('Full cost per piece').locator('..')).toContainText('$0.60');
  await expect(foodCost).toContainText('9.4%');
  await shot(page, 'recipe-cost-full-cost');
});

test('menu pricing: several recipes, rounding, download', async ({ page }) => {
  await page.goto('/menu-pricing-calculator');
  const list = page.locator('#menu-price-list');
  await list.getByText('+ Add a dish').click();
  const row = list.getByRole('listitem').last();
  await field(row, 'Dish').fill('=Soup');
  await field(row, 'Plate cost').fill('3');
  await field(row, 'Price now').fill('8');
  // $3 ÷ 30% = $10.00, up to the next .95
  await expect(row).toContainText('$10.95');
  await expect(row).toContainText('Now 37.5%');
  await shot(page, 'menu-price-list');
  const download = page.waitForEvent('download');
  await list.getByRole('button', { name: 'Download as a spreadsheet' }).click();
  expect((await download).suggestedFilename()).toBe('menu-prices.csv');
});

test('sheet import: a file that is not a sheet, then the template opens in the recipe form and saves', async ({ page }, info) => {
  await page.goto('/recipe-costing-template');
  const sheet = page.getByTestId('sheet-import');
  const input = sheet.locator('input[type=file]');
  await expect(async () => {
    await input.setInputFiles({ name: 'photo.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('not a sheet') });
    await expect(sheet.getByRole('alert')).toBeVisible({ timeout: 1500 });
  }).toPass();
  await input.setInputFiles('public/templates/recipe-costing-template.xlsx');
  await expect(sheet).toContainText('Batch cost');
  await shot(page, 'sheet-import');
  await sheet.getByRole('link', { name: 'Save this free' }).click();
  const user = `sh-${info.project.name}-${info.testId}-${Date.now()}`.toLowerCase();
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('test-only-123');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Chocolate chip cookies', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Save recipe', exact: true }).click();
  await expect(page.locator('#calculator-result').getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
  expect((await db(user)).recipe_ingredients).toHaveLength(8);
});

for (const [slug, label] of [['bakery-order-form', 'order'], ['catering-invoice-template', 'quote']]) {
  test(`${slug}: the ${label} is still there after a reload, and Clear empties it`, async ({ page }) => {
    await page.goto(`/${slug}`);
    // On a busy machine the first try can land before the page is ready to listen
    await expect(async () => {
      await field(page, 'Customer name').fill('');
      await field(page, 'Customer name').fill('Ana');
      await expect(page.getByRole('button', { name: 'Clear this form' })).toBeVisible({ timeout: 1500 });
    }).toPass();
    await page.reload();
    await expect(field(page, 'Customer name')).toHaveValue('Ana');
    await page.getByRole('button', { name: 'Clear this form' }).click();
    await expect(field(page, 'Customer name')).toHaveValue('');
    await page.reload();
    await expect(field(page, 'Customer name')).toHaveValue('');
  });
}

test('restaurant profit: break-even first, a daily target, and costs above sales', async ({ page }) => {
  await page.goto('/restaurant-profit-calculator');
  const box = page.locator('#break-even');
  await expect(box).toContainText('Break-even sales per month');
  await expect(box).toContainText('a day if you open');
  await field(page, 'Sales, without').fill('100');
  await expect(box).toContainText('None');
});
