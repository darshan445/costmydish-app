// One visitor's whole way through the product, as Free, Hobbyist and Business.
import { expect, test } from '@playwright/test';
import { db, isolate, refusals } from './helpers.mjs';

const RECEIPT = new URL('./files/receipt.png', import.meta.url).pathname;
let net;
let user;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  await page.addInitScript(() => window.localStorage.setItem('cmd_currency', 'USD'));
  user = `jr-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async () => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
});

const save = (page, name) => page.locator('#calculator-result').getByRole('button', { name, exact: true });
const fits = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

for (const tier of ['free', 'hobbyist', 'business']) {
  test(`${tier}: homepage recipe to a priced dish, batch, label, nutrition, stock and receipt`, async ({ page }) => {
    test.setTimeout(120_000);
    const paid = tier !== 'free';
    await page.goto('/');
    await page.getByLabel('Paste a recipe').fill('Shortbread\nMakes 16 pieces\n300 g flour\n200 g butter\n100 g sugar');
    await page.getByRole('button', { name: 'See the cost' }).click();
    const row = (name) => page.getByTestId('price-row').filter({ hasText: name });
    await row('Flour').getByLabel('You paid').fill('2.5');
    await row('Flour').getByLabel('For a pack of').fill('1');
    await row('Flour').getByRole('combobox', { name: /^Unit/ }).selectOption('kg');
    await page.locator('#calculator').getByRole('link', { name: /Save this free|Start free/ }).click();
    await page.getByLabel('Your name').fill('Test Cook');
    await page.getByLabel('Email').fill(`${user}@example.test`);
    await page.locator('#password').fill('test-only-1');
    await db(user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }] });
    await page.getByRole('button', { name: 'Create free account' }).click();

    // The two missing prices, packaging, and the dish is saved
    await expect(page.getByLabel('Dish name')).toHaveValue('Shortbread');
    for (const [name, price, size] of [['Butter', '4', '250'], ['Sugar', '1.5', '1000']]) {
      await page.getByLabel(`Price you paid for ${name}`).fill(price);
      await page.getByLabel(`Pack size of ${name}`).fill(size);
      await page.getByTestId('ingredient-row').filter({ hasText: name }).getByRole('combobox', { name: /unit/i }).first().selectOption('g');
    }
    const extras = page.getByRole('button', { name: /Packaging, labour and overhead/ });
    if ((await extras.getAttribute('aria-expanded')) === 'false') await extras.click();
    await page.locator('#extra-costs').getByLabel('What').fill('Bag');
    await page.locator('#extra-costs').getByLabel('Cost each').fill('0.10');
    await fits(page);
    await save(page, 'Save dish').click();
    await expect(page.getByTestId('saved-notice')).toBeVisible();
    await expect(page.getByTestId('full-cost')).toBeVisible();
    const dish = (await db(user)).recipes[0].id;
    // 0.75 + 3.20 + 0.15
    await expect(page.getByText('$4.10').first()).toBeVisible();

    await page.getByRole('link', { name: 'Make a batch' }).click();
    await page.getByLabel('How many to make').fill('48');
    await expect(page.getByTestId('shopping-list').getByRole('listitem').filter({ hasText: 'Butter' })).toContainText('3 × 250 g');
    await fits(page);

    await page.goto(`/dashboard/dishes/label?id=${dish}`);
    await expect(page.getByLabel('Product name')).toHaveValue('Shortbread');
    await expect(page.getByLabel('Milk')).toBeChecked();
    await expect(page.getByLabel('Wheat')).toBeChecked();
    await fits(page);

    await page.goto(`/dashboard/dishes/nutrition?id=${dish}`);
    await expect(page.getByTestId('calories')).not.toHaveText('0');
    await fits(page);

    await page.goto('/dashboard/stock');
    await page.getByLabel('Unit for Butter').selectOption('g');
    await page.getByLabel('Amount of Butter').fill('500');
    await expect(page.getByTestId('stock-total')).toHaveText('$8.00');
    await page.getByTestId('count-bar').getByRole('button', { name: 'Finish count' }).click();
    await page.getByRole('button', { name: 'Save count' }).click();
    await expect.poll(async () => (await db(user)).stock_counts.length).toBe(1);

    await db(user, { scan: { status: 200, body: { store: 'Test Mart', date: '2026-12-20', currency: 'USD', truncated: false, allowance: { limit: 3, used: 1, remaining: 2, period: 'total' }, items: [{ raw_text: 'BUTTER 250G', name: 'Butter', kind: 'food', packs: 1, pack_size: 250, pack_unit: 'g', line_total: 5, unsure: false }] } } });
    await page.goto('/dashboard/library/scan');
    await page.locator('input[type=file][multiple]').setInputFiles(RECEIPT);
    await page.getByRole('button', { name: 'Read this receipt' }).click();
    await page.getByTestId('save-bar').getByRole('button', { name: /^Save/ }).click();
    await expect(page.getByTestId('price-impact')).toContainText('Shortbread');
    await fits(page);

    // The new price reached the dish: 0.75 + 4.00 + 0.15
    await page.goto(`/dashboard/dishes/view?id=${dish}`);
    await expect(page.getByText('$4.90').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Download CSV' })).toHaveCount(paid ? 1 : 0);
    await fits(page);
  });
}
