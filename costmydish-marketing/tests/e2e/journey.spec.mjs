// One visitor's whole way through the product, as Free, Hobbyist and Business.
import { expect, test } from '@playwright/test';
import { addIngredient, cards, db, fillCard, isolate, refusals, saveExtras, viewSaved } from './helpers.mjs';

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
  test(`${tier}: homepage recipe to a priced recipe, batch, label, nutrition, stock and receipt`, async ({ page }) => {
    test.setTimeout(120_000);
    const paid = tier !== 'free';
    await page.goto('/');
    // On a busy machine the first tap can land before the page is ready to listen
    await expect(async () => {
      await page.getByRole('button', { name: 'Clear and start my own' }).click();
      await expect(page.getByLabel('What are you making?')).toHaveValue('', { timeout: 1500 });
    }).toPass();
    await page.getByLabel('What are you making?').fill('Shortbread');
    await page.getByLabel('Yield').fill('16');
    await fillCard(cards(page).first(), { name: 'Flour', price: '2.5', size: '1', unit: 'kg', use: '300', useUnit: 'g' });
    await page.locator('#calculator').getByRole('link', { name: /Save this free|Start free/ }).click();
    await page.getByLabel('Your name').fill('Test Cook');
    await page.getByLabel('Email').fill(`${user}@example.test`);
    await page.locator('#password').fill('test-only-1');
    await db(user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }] });
    await page.getByRole('button', { name: 'Create free account' }).click();

    // The rest of the ingredients, the dish is saved, then packaging on the saved dish
    await expect(page.getByLabel('What are you making?')).toHaveValue('Shortbread');
    await addIngredient(page, { name: 'Butter', price: '4', size: '250', unit: 'g', use: '200', useUnit: 'g' });
    await addIngredient(page, { name: 'Sugar', price: '1.5', size: '1000', unit: 'g', use: '100', useUnit: 'g' });
    await fits(page);
    await save(page, 'Save recipe').click();
    await viewSaved(page);
    await saveExtras(page);
    await expect(page.getByTestId('full-cost')).toBeVisible();
    const dish = (await db(user)).recipes[0].id;
    // 0.75 + 3.20 + 0.15
    await expect(page.getByText('$4.10').first()).toBeVisible();

    await page.getByRole('main').getByRole('link', { name: 'Scale this recipe' }).click();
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
    await page.getByLabel('How much is left? Butter').fill('500');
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
    await expect(page.getByRole('button', { name: 'Cost sheet CSV' })).toHaveCount(paid ? 1 : 0);
    await fits(page);
  });
}
