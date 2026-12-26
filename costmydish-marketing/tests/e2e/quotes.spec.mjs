// Quotes and invoices: dishes and typed lines, own profit, what the customer gets, limits, copies, invoice and shopping list.
import { expect, test } from '@playwright/test';
import { BAKERY } from './fixtures.mjs';
import { addIngredient, db, dishBasics, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `q-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
  await page.addInitScript(() => {
    window.prints = [];
    new MutationObserver((changes) => changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => {
      if (node.tagName === 'IFRAME' && node.srcdoc && !node.title) {
        window.prints.push(node.srcdoc);
        node.addEventListener('load', () => { node.contentWindow.print = () => {}; }, { capture: true });
      }
    }))).observe(document, { childList: true, subtree: true });
  });
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

// The salt is weighed here: a teaspoon of something bought in grams has no cost
const PRICED = { ...BAKERY, recipe_ingredients: BAKERY.recipe_ingredients.map((line) => (line.id === 'c5' ? { ...line, quantity: 5, unit: 'g' } : line)) };
const start = (page, tier, extra = {}) => signIn(page, user, { ...structuredClone(PRICED), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }], ...extra });
const lines = (page) => page.getByTestId('quote-line');
const totals = (page) => page.getByTestId('quote-totals');
const profit = (page) => page.getByTestId('quote-profit');
const quotes = async () => (await db(user)).web_quotes;
const saved = (page) => expect(page.getByRole('status').filter({ hasText: /^Saved$/ })).toBeVisible();
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${page.viewportSize().width}.png`, fullPage: true }) : null);
async function pick(page, name) {
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByTestId('dish-picker').getByRole('button', { name: new RegExp(name) }).click();
}
async function type(page, name, price) {
  await page.getByRole('button', { name: '+ Add a custom item' }).click();
  await lines(page).last().getByLabel('Item', { exact: true }).fill(name);
  await lines(page).last().getByLabel('Price each').fill(price);
}
const row = (n, more = {}) => ({ id: `quote-${n}`, user_id: user, number: n, kind: 'quote', status: 'draft', customer_name: `Customer ${n}`, needed_on: null, total: 80, doc: { v: 1, currency: 'USD', lines: [{ id: 'a', name: 'Cake', qty: '1', price: '80' }] }, created_at: `2026-12-0${n}T00:00:00Z`, updated_at: `2026-12-0${n}T00:00:00Z`, ...more });

test('a quote from saved recipes and a typed line: profit for me, only prices for the customer', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await start(page, 'free');
  await page.goto('/dashboard/quotes');
  await expect(page.getByText('0 of 2 quotes used')).toBeVisible();
  await shot(page, 'quotes-empty');
  await page.getByRole('link', { name: '+ New quote' }).click();
  await pick(page, 'Chocolate chip cookies');
  await expect(lines(page).first().getByLabel('How many')).toHaveValue('24');
  await expect(lines(page).first().getByLabel('Price each')).toHaveValue('1.50');
  await expect(lines(page).first()).toContainText('Packaging, labor and other costs of the recipe are in it');
  await expect(lines(page).first()).toContainText('Profit');
  await saved(page);
  await expect(page.getByRole('heading', { name: 'Quote 1', level: 1 })).toBeVisible();
  expect(page.url()).toContain('id=');
  await lines(page).first().getByLabel('How many').fill('48');

  await type(page, 'Custom cake', '80');
  await expect(lines(page).last()).toContainText('Cost not known');
  await expect(totals(page)).toContainText('$152.00');
  await expect(profit(page)).toContainText('Profit on the rest');
  await expect(profit(page)).toContainText('Custom cake');
  await expect(profit(page)).not.toContainText('Margin');
  await lines(page).last().getByLabel('What one costs you').fill('31.31');
  await expect(profit(page)).toContainText('Your profit');
  await expect(profit(page)).toContainText('Margin');

  await page.getByLabel('Delivery and setup').fill('10');
  await page.getByLabel('Discount', { exact: true }).fill('10');
  await page.getByLabel('Discount: amount or percent').selectOption('percent');
  await page.getByRole('textbox', { name: /^Tax/ }).fill('8');
  // 152 − 15.20 + 10 + 10.94
  await expect(totals(page)).toContainText('$157.74');
  await expect(totals(page)).toContainText('$78.87');
  await expect(page.getByTestId('free-delivery')).toContainText('all $10.00 counts as profit');
  await page.getByText('What delivery, staff, card fees and other things cost you').click();
  await page.getByLabel('Delivery costs you').fill('4.44');
  await expect(page.getByTestId('free-delivery')).toHaveCount(0);
  await page.getByLabel('Customer name').fill('Ann Baker');
  await page.getByLabel('Date needed').fill('2027-02-14');
  await page.getByLabel('Name and contact details').fill('Bake Co\n555 0100');
  await saved(page);
  await shot(page, 'quote-editor');

  await page.getByRole('button', { name: /Print/ }).click();
  await expect.poll(() => page.evaluate(() => window.prints.length)).toBe(1);
  const paper = await page.evaluate(() => window.prints[0]);
  await page.getByRole('button', { name: 'Copy as message' }).click();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  await page.getByText('See what your customer gets').click();
  const preview = await page.getByTitle('What your customer gets').getAttribute('srcdoc');
  for (const out of [paper, message, preview]) {
    expect(out).toContain('Ann');
    expect(out).toContain('$157.74');
    expect(out).not.toContain('31.31');
    expect(out).not.toContain('4.44');
    expect(out.replace(/<style>[\s\S]*?<\/style>/, '')).not.toMatch(/profit|margin|cost/i);
  }
  await shot(page, 'quote-preview');

  await page.getByRole('button', { name: 'I sent it: mark as sent' }).click();
  await expect.poll(async () => (await quotes())[0].status).toBe('sent');
  const [stored] = await quotes();
  expect(stored).toMatchObject({ number: 1, status: 'sent', customer_name: 'Ann Baker', needed_on: '2027-02-14', total: 157.74 });
  expect(await quotes()).toHaveLength(1);
  // Names of customers never go to the statistics
  expect(JSON.stringify(net.events)).not.toMatch(/Ann Baker|Bake Co|555 0100/);

  // After a reload everything is there, and the next quote starts with the business details
  await page.reload();
  await expect(page.getByLabel('Customer name')).toHaveValue('Ann Baker');
  await expect(totals(page)).toContainText('$157.74');
  await page.getByRole('link', { name: 'Back to quotes' }).click();
  await expect(page.getByRole('link', { name: /Ann Baker/ })).toContainText('Sent');
  await expect(page.getByText('1 of 2 quotes used')).toBeVisible();
  await shot(page, 'quotes-list');
  await page.getByRole('link', { name: '+ New quote' }).click();
  await expect(page.getByLabel('Name and contact details')).toHaveValue('Bake Co\n555 0100');
  await expect(page.getByLabel('Customer name')).toHaveValue('');
  await page.waitForTimeout(1500);
  expect(await quotes()).toHaveLength(1);
  expect(await refusals(user)).toEqual([]);
});

test('one quote after another without a reload, and going back', async ({ page }) => {
  await start(page, 'business');
  await page.goto('/dashboard/quotes/edit?new=1');
  for (const name of ['Ann', 'Bob']) {
    await expect(page.getByLabel('Customer name')).toHaveValue('');
    await page.getByLabel('Customer name').fill(name);
    await saved(page);
    await page.getByRole('link', { name: 'Back to quotes' }).click();
    await page.getByRole('link', { name: '+ New quote' }).click();
  }
  await expect(page.getByLabel('Customer name')).toHaveValue('');
  // Leaving right after typing still saves
  await page.getByLabel('Customer name').fill('Cy');
  await page.getByRole('link', { name: 'Back to quotes' }).click();
  await expect.poll(async () => (await quotes()).map((item) => item.customer_name).sort()).toEqual(['Ann', 'Bob', 'Cy']);
  await page.getByRole('link', { name: /Ann/ }).click();
  await expect(page.getByLabel('Customer name')).toHaveValue('Ann');
  await page.goBack();
  await expect(page.getByRole('link', { name: /Bob/ })).toBeVisible();
});

test('below cost is said on the line and in the total', async ({ page }) => {
  await start(page, 'business');
  await page.goto('/dashboard/quotes/edit');
  await pick(page, 'Butter cake');
  await expect(lines(page).first()).toContainText('Ingredients only');
  await lines(page).first().getByLabel('Price each').fill('2');
  await expect(lines(page).first()).toContainText('Below cost');
  await expect(profit(page)).toContainText('You lose money at this price');
  await lines(page).first().getByRole('button', { name: /Use your usual price/ }).click();
  await expect(lines(page).first()).not.toContainText('Below cost');
  await lines(page).first().getByLabel('Price each').fill('4,5');
  await expect(lines(page).first()).toContainText('comma');
  await lines(page).first().getByLabel('Price each').fill('40');
  await saved(page);
  expect(await refusals(user)).toEqual([]);
});

test('a recipe with an ingredient without a cost: named, and no profit', async ({ page }) => {
  await start(page, 'business', { recipe_ingredients: BAKERY.recipe_ingredients });
  await page.goto('/dashboard/quotes/edit');
  await pick(page, 'Chocolate chip cookies');
  await expect(lines(page).first()).toContainText('Salt has no cost in this recipe');
  await expect(lines(page).first()).not.toContainText('Profit');
  await saved(page);
});

test('no recipe yet: make one from the quote and come back with it on the quote', async ({ page }) => {
  await signIn(page, user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'free' }] });
  await page.goto('/dashboard/quotes/edit');
  await type(page, 'Custom cake', '80');
  await page.getByLabel('Customer name').fill('Bo');
  await page.getByRole('button', { name: '+ Add a recipe' }).click();
  await page.getByTestId('dish-picker').getByRole('button', { name: '+ New recipe' }).click();
  await expect(page.getByTestId('coming-back')).toContainText('quote');
  await dishBasics(page, 'Brownies', '10', 'piece');
  await addIngredient(page, { name: 'Cocoa', price: '10', size: '1', unit: 'kg', use: '500', useUnit: 'g' });
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await page.waitForURL(/quotes\/edit/);
  await expect(lines(page)).toHaveCount(2);
  await expect(lines(page).last().getByLabel('Item', { exact: true })).toHaveValue('Brownies');
  await expect(lines(page).first().getByLabel('Item', { exact: true })).toHaveValue('Custom cake');
  await expect(page.getByLabel('Customer name')).toHaveValue('Bo');
  await saved(page);
  // Reloading doesn't add it again
  await page.reload();
  await expect(lines(page)).toHaveCount(2);
  expect(await quotes()).toHaveLength(1);
  expect(await refusals(user)).toEqual([]);
});

test('free limit: said before typing, printing still works, nothing is lost', async ({ page }) => {
  await start(page, 'free', { web_quotes: [row(1), row(2)], web_quote_settings: [{ user_id: user, business: {}, last_number: 2 }] });
  await page.goto('/dashboard/quotes');
  await expect(page.getByText('You’ve used your 2 quotes')).toBeVisible();
  await shot(page, 'quotes-limit');
  await page.getByRole('link', { name: 'Make one without saving it' }).click();
  await expect(page.getByTestId('quote-limit')).toBeVisible();
  await type(page, 'Third cake', '50');
  await expect(page.getByText('Kept in this browser')).toBeVisible();
  await page.getByRole('button', { name: /Print/ }).click();
  await expect.poll(() => page.evaluate(() => window.prints.length)).toBe(1);
  expect(await quotes()).toHaveLength(2);
  await page.reload();
  await expect(lines(page).getByLabel('Item', { exact: true })).toHaveValue('Third cake');
  // Saved ones can still be changed
  await page.goto('/dashboard/quotes/edit?id=quote-1');
  await page.getByLabel('Customer name').fill('Changed');
  await saved(page);
  expect((await quotes()).find((item) => item.id === 'quote-1').customer_name).toBe('Changed');
  // After an upgrade the kept one is saved
  await db(user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'hobbyist' }] });
  await page.goto('/dashboard/quotes/edit');
  await page.getByLabel('Customer name').fill('Cy');
  await saved(page);
  await expect(page.getByRole('heading', { name: 'Quote 3', level: 1 })).toBeVisible();
  expect(await refusals(user)).toEqual([]);
});

test('accepted: invoice, paid, shopping list, copy and delete', async ({ page }) => {
  await start(page, 'hobbyist');
  await page.goto('/dashboard/quotes/edit');
  await pick(page, 'Chocolate chip cookies');
  await page.getByLabel('Customer name').fill('Dee');
  await saved(page);
  await page.getByLabel('Status').selectOption('accepted');
  await page.getByRole('button', { name: 'Turn into invoice' }).click();
  await expect(page.getByRole('heading', { name: 'Invoice 1', level: 1 })).toBeVisible();
  // Half of $36.00 to book: the invoice asks before it takes anything off
  const question = page.getByTestId('deposit-question');
  await expect(question).toContainText('Did they pay the $18.00 deposit?');
  await expect(totals(page)).toContainText('Balance due$36.00');
  await shot(page, 'invoice-deposit');
  await question.getByRole('button', { name: 'Yes, take it off' }).click();
  await expect(question).toHaveCount(0);
  await expect(totals(page)).toContainText('Deposit paid−$18.00');
  await expect(totals(page)).toContainText('Balance due$18.00');
  await page.getByLabel('Paid so far').fill('');
  await question.getByRole('button', { name: 'No, not paid' }).click();
  await expect(question).toHaveCount(0);
  await expect(totals(page)).toContainText('Balance due$36.00');
  await page.getByLabel('Paid so far').fill('10');
  await expect(totals(page)).toContainText('$26.00');
  await saved(page);
  expect((await quotes())[0]).toMatchObject({ kind: 'invoice', status: 'accepted' });
  await shot(page, 'invoice');
  await page.getByRole('link', { name: 'Shopping list for this order' }).click();
  await expect(page.getByTestId('shopping-list')).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Copy to a new quote' }).click();
  await expect(page.getByText('A copy of your quote.')).toBeVisible();
  await expect(page.getByLabel('Customer name')).toHaveValue('Dee');
  await page.getByLabel('Customer name').fill('Eve');
  await saved(page);
  expect(await quotes()).toHaveLength(2);
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await page.waitForURL(/quotes$/);
  await page.waitForTimeout(1200);
  expect((await quotes()).map((item) => item.customer_name)).toEqual(['Dee']);
  expect(await refusals(user)).toEqual([]);
});

test('prices changed since the quote, and a failed save keeps what was typed', async ({ page }) => {
  await start(page, 'business');
  await page.goto('/dashboard/quotes/edit');
  await pick(page, 'Butter cake');
  await saved(page);
  const url = page.url();
  const { ingredients } = await db(user);
  await db(user, { ingredients: ingredients.map((item) => (item.id === 'butter' ? { ...item, purchase_price: 9 } : item)) });
  await page.goto(url);
  await expect(page.getByTestId('quote-changed')).toContainText('Butter cake');
  await page.getByRole('button', { name: 'Use today’s numbers' }).click();
  await expect(page.getByTestId('quote-changed')).toHaveCount(0);
  await saved(page);
  await page.route('**/rest/v1/web_quotes*', (route) => (route.request().method() === 'PATCH' ? route.abort() : route.fallback()));
  await page.getByLabel('Customer name').fill('Flo');
  await expect(page.getByText('Not saved. What you typed is still here.')).toBeVisible();
  await page.unroute('**/rest/v1/web_quotes*');
  await page.getByRole('button', { name: 'Try again' }).click();
  await saved(page);
  expect((await quotes())[0].customer_name).toBe('Flo');
});

for (const [path, fill] of [['/catering-invoice-template', async (page) => { await page.getByLabel('Price per person').fill('24'); await page.getByLabel('Guests').first().fill('80'); }], ['/bakery-order-form', async (page) => { await page.getByLabel('Item').first().fill('Birthday cake'); await page.getByLabel(/Price/).first().fill('80'); }]]) {
  test(`${path}: save it in my account`, async ({ page }) => {
    await start(page, 'free');
    await page.goto(path);
    await fill(page);
    await page.getByRole('link', { name: 'Save in my account' }).click();
    await page.waitForURL(/quotes\/edit/);
    await expect(page.getByText('We brought over what you typed.')).toBeVisible();
    await expect(lines(page).first()).toBeVisible();
    await saved(page);
    expect(await quotes()).toHaveLength(1);
    await page.reload();
    await expect(lines(page).first()).toBeVisible();
    expect(await quotes()).toHaveLength(1);
  });
}
