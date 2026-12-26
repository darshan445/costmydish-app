// Stock count, low-stock shopping list, taking a batch off the count, past counts, and /food-inventory-software. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { BAKERY } from './fixtures.mjs';
import { db, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  // Public pages guess the currency from the computer's region
  await page.addInitScript(() => window.localStorage.setItem('cmd_currency', 'USD'));
  user = `st-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};
const start = (page, tier, extra = {}) => signIn(page, user, { ...structuredClone(BAKERY), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }], ...extra });
const have = (id, quantity, unit, low = null, daysAgo = 7) => ({ ingredient_id: id, user_id: user, quantity, unit, low_level: low, counted_at: new Date(Date.now() - daysAgo * 86400000).toISOString() });
const row = (page, name) => page.getByTestId('stock-row').filter({ hasText: name });
const more = (page, name) => page.getByRole('button', { name: `More for ${name}`, exact: true }).click();
const amount = (page, name) => page.getByLabel(`How much is left? ${name}`, { exact: true });
const bar = (page) => page.getByTestId('count-bar');
const saved = async (id) => (await db(user)).ingredient_stock.find((entry) => entry.ingredient_id === id);
const names = () => net.events.map((event) => event.event);

test('free: a first count on the phone, value, 0 is not "never counted", finish saves one count a day', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard');
  if (page.viewportSize().width < 1024) await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('navigation', { name: 'Dashboard' }).getByRole('link', { name: 'Inventory' }).filter({ visible: true }).click();
  await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
  await expect(page.getByTestId('stock-total')).toHaveText('—');
  await expect(bar(page).getByRole('button', { name: 'Finish count' })).toBeDisabled();
  await shot(page, 'stock-first-time');

  // Enter goes to the next ingredient, in name order
  await amount(page, 'All-purpose flour').fill('2.5');
  await amount(page, 'All-purpose flour').press('Enter');
  await expect(amount(page, 'Butter')).toBeFocused();
  await page.getByLabel('Unit for Butter').selectOption('kg');
  await amount(page, 'Butter').fill('0.5');
  await more(page, 'Eggs');
  await page.getByRole('button', { name: 'Eggs is out of stock' }).click();
  await expect(amount(page, 'Eggs')).toHaveValue('0');
  await expect(row(page, 'Eggs')).toContainText('Out of stock');
  await expect(page.getByTestId('low-stock')).toContainText('Eggs');
  await amount(page, 'Salt').fill('1,5');
  await expect(row(page, 'Salt')).toContainText('Remove the comma');
  await amount(page, 'Salt').fill('');
  await amount(page, 'Salt').blur();
  await expect(row(page, 'Salt')).toHaveAttribute('data-state', 'none');
  await expect(row(page, 'Eggs')).toContainText('0 dozen × $3.60 per dozen = $0.00');
  await expect(row(page, 'All-purpose flour').getByTestId('stock-worth')).toHaveText('$6.25');
  await more(page, 'All-purpose flour');
  await expect(row(page, 'All-purpose flour')).toContainText('2.5 kg × $2.50 per kg = $6.25');
  // 2.5 kg at $2.50 and half a kilo at $4 for 250 g
  await expect(page.getByTestId('stock-total')).toHaveText('$14.25');
  await expect(page.getByText('3 of 5 ingredients counted')).toBeVisible();
  await expect(bar(page)).toContainText('All saved');
  expect(await saved('butter')).toMatchObject({ quantity: 0.5, unit: 'kg' });
  expect(await saved('eggs')).toMatchObject({ quantity: 0 });
  expect(await saved('salt')).toBeFalsy();

  // Counted rows stay in place until the filter is tapped again
  await page.getByRole('button', { name: 'Still to count (2)' }).click();
  await expect(page.getByTestId('stock-row')).toHaveCount(2);
  await amount(page, 'Salt').fill('250');
  await expect(row(page, 'Salt')).toContainText('$0.50');
  await expect(page.getByTestId('stock-row')).toHaveCount(2);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByPlaceholder('Search your inventory…').fill('butt');
  await expect(page.getByTestId('stock-row')).toHaveCount(1);
  await page.getByPlaceholder('Search your inventory…').fill('');
  await shot(page, 'stock-counting-free');

  await bar(page).getByRole('button', { name: 'Finish count' }).click();
  await expect(page.getByRole('dialog')).toContainText('1 ingredient was never counted and is left out');
  await shot(page, 'stock-finish');
  await page.getByRole('button', { name: 'Save count' }).click();
  await expect(page.getByText('Count saved. Your inventory is worth $14.75.')).toBeVisible();
  await expect(page.getByTestId('after-count')).toContainText('1 ingredient is low or out.');
  await shot(page, 'stock-after-count');
  await amount(page, 'Eggs').fill('2');
  await expect(bar(page)).toContainText('All saved');
  await bar(page).getByRole('button', { name: 'Finish count' }).click();
  await page.getByRole('button', { name: 'Save count' }).click();
  await expect(page.getByText('Count saved. Your inventory is worth $21.95.')).toBeVisible();
  const { stock_counts: counts } = await db(user);
  expect(counts).toHaveLength(1);
  expect(counts[0].total_value).toBe(21.95);
  expect(counts[0].items).toContainEqual({ name: 'Eggs', quantity: 2, unit: 'dozen', value: 7.2 });

  // Past counts are saved for free accounts and visible on a paid plan
  await expect(page.getByTestId('past-counts')).toContainText('1 count is saved');
  await expect(page.getByTestId('past-count')).toHaveCount(0);
  await page.getByRole('button', { name: /See past counts/ }).click();
  await expect(page.getByRole('alert').getByText('Past inventory counts')).toBeVisible();
  await expect.poll(names).toEqual(expect.arrayContaining(['stock_viewed', 'stock_count_finished', 'paywall_triggered']));
});

test('weekly count: last amounts, same as last time, units, taking back a slip, clearing', async ({ page }) => {
  await start(page, 'free', { ingredient_stock: [have('flour', 3, 'kg', 1), have('butter', 500, 'g')] });
  await page.goto('/dashboard/stock');
  await expect(amount(page, 'All-purpose flour')).toHaveValue('');
  await expect(amount(page, 'All-purpose flour')).toHaveAttribute('placeholder', 'Last: 3');
  await row(page, 'All-purpose flour').getByRole('button', { name: 'Still 3 kg' }).click();
  await expect(amount(page, 'All-purpose flour')).toHaveValue('3');
  await expect(row(page, 'All-purpose flour')).toContainText('Counted today');
  // The unit of a saved amount converts, with its low level
  await page.getByLabel('Unit for All-purpose flour').selectOption('g');
  await expect(amount(page, 'All-purpose flour')).toHaveValue('3000');
  await expect(row(page, 'All-purpose flour')).toContainText('Buy more below 1000 g');
  // Typed in the wrong row and emptied again: the old count is back
  await amount(page, 'Butter').fill('9');
  await expect(row(page, 'Butter')).toContainText('$0.14');
  await amount(page, 'Butter').fill('');
  await amount(page, 'Butter').blur();
  await expect(row(page, 'Butter')).toContainText('$8.00');
  await more(page, 'Butter');
  await expect(row(page, 'Butter')).toContainText('500 g at $4.00 for 250 g = $8.00');
  await expect(bar(page)).toContainText('All saved');
  expect(await saved('butter')).toMatchObject({ quantity: 500, unit: 'g' });
  // Low level, then clearing
  // Exactly at the level is still enough
  await page.getByLabel('Tell me to buy when I have less than (g)').fill('500');
  await expect(row(page, 'Butter')).not.toHaveAttribute('data-low', 'true');
  await page.getByLabel('Tell me to buy when I have less than (g)').fill('750');
  await expect(row(page, 'Butter')).toHaveAttribute('data-low', 'true');
  await row(page, 'Butter').getByRole('button', { name: 'Clear this count' }).click();
  await expect(row(page, 'Butter')).toHaveAttribute('data-state', 'none');
  await expect(row(page, 'Butter')).not.toHaveAttribute('data-low', 'true');
  await expect(bar(page)).toContainText('All saved');
  expect(await saved('butter')).toMatchObject({ quantity: null, low_level: 750 });
});

test('the connection drops: amounts stay in the browser, a reload keeps them, and they save by themselves', async ({ page, context }) => {
  await start(page, 'free');
  await page.goto('/dashboard/stock');
  await expect(amount(page, 'Eggs')).toBeVisible();
  await context.setOffline(true);
  await amount(page, 'All-purpose flour').fill('4');
  await amount(page, 'Eggs').fill('3');
  await expect(bar(page)).toContainText('2 not saved yet, kept in this browser');
  await expect(page.getByTestId('stock-total')).toHaveText('$20.80');
  await bar(page).getByRole('button', { name: 'Finish count' }).click();
  await page.getByRole('button', { name: 'Save count' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('kept in this browser');
  await page.getByRole('button', { name: 'Keep counting' }).click();
  await shot(page, 'stock-offline');
  expect((await db(user)).ingredient_stock).toEqual([]);
  expect((await db(user)).stock_counts).toEqual([]);

  // Back online, but the first save after a reload still fails
  await db(user, { fails: [{ name: 'ingredient_stock', method: 'POST', times: 1 }] });
  await context.setOffline(false);
  await page.reload();
  await expect(amount(page, 'All-purpose flour')).toHaveValue('4');
  await expect.poll(async () => (await saved('eggs'))?.quantity, { timeout: 20000 }).toBe(3);
  await expect(bar(page)).toContainText('All saved');
});

test('an ingredient deleted on another device doesn’t block the other counts', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/stock');
  await expect(amount(page, 'Eggs')).toBeVisible();
  const { ingredients } = await db(user);
  await db(user, { ingredients: ingredients.filter(({ id }) => id !== 'salt') });
  await amount(page, 'Salt').fill('100');
  await amount(page, 'Eggs').fill('1');
  await expect.poll(async () => (await saved('eggs'))?.quantity).toBe(1);
  await expect(bar(page)).toContainText('All saved');
  // The first try is refused because of the deleted one, the second goes through
  expect((await refusals(user)).every((text) => text.includes('ingredient_stock') && text.includes('row-level security'))).toBe(true);
  await db(user, { refused: [] });
});

test('near midnight the count goes on the person’s own day', async ({ browser }, info) => {
  const context = await browser.newContext({ timezoneId: 'America/Los_Angeles', viewport: info.project.use.viewport, userAgent: info.project.use.userAgent });
  const page = await context.newPage();
  net = await isolate(page);
  // 22:50 on 1 Feb in Los Angeles is already 2 Feb in UTC
  await page.clock.install({ time: new Date('2027-02-02T06:50:00Z') });
  await start(page, 'business', { stock_counts: [{ id: 'old', user_id: user, counted_on: '2027-01-25', total_value: 10, items: [] }] });
  await page.goto('/dashboard/stock');
  await amount(page, 'All-purpose flour').fill('2');
  const finish = async () => {
    await page.clock.runFor(2000);
    await bar(page).getByRole('button', { name: 'Finish count' }).click();
    await page.getByRole('button', { name: 'Save count' }).click();
    await expect(page.getByText(/^Count saved/)).toBeVisible();
  };
  await finish();
  const days = async () => (await db(user)).stock_counts.map((count) => count.counted_on).sort();
  expect(await days()).toEqual(['2027-01-25', '2027-02-01']);
  await expect(page.getByTestId('past-count').first()).toContainText('Today');
  await expect(page.getByTestId('past-count').first()).toContainText('−$5.00 since the last one');
  // After midnight: same count, so nothing asks to be counted again, but a new day
  await page.clock.runFor(75 * 60 * 1000);
  await amount(page, 'Butter').fill('250');
  await expect(amount(page, 'All-purpose flour')).toHaveValue('2');
  await finish();
  expect(await days()).toEqual(['2027-01-25', '2027-02-01', '2027-02-02']);
  await context.close();
});

test('paid: low stock first, a list with changed packs, joined with a recipe', async ({ page }) => {
  await start(page, 'business', { ingredient_stock: [have('flour', 0.5, 'kg', 2), have('salt', 100, 'g', 200), have('eggs', 2, 'dozen', 1), have('chips', 1000, 'g')] });
  await page.goto('/dashboard/stock');
  await expect(page.getByTestId('stock-row').first()).toContainText('All-purpose flour');
  await expect(page.getByTestId('stock-row').nth(1)).toContainText('Salt');
  const low = page.getByTestId('low-stock');
  await expect(low.getByRole('listitem')).toHaveCount(2);
  await expect(page.getByLabel('Packs of All-purpose flour to buy')).toHaveValue('2');
  await page.getByLabel('Packs of Salt to buy').fill('3');
  await shot(page, 'stock-low-paid');
  await low.getByRole('link', { name: 'Make a shopping list' }).click();
  await expect(page.getByRole('heading', { name: 'Shopping list', level: 1 })).toBeVisible();
  const shop = (name) => page.getByTestId('shopping-list').getByRole('listitem').filter({ hasText: name });
  await expect(shop('All-purpose flour')).toContainText('2 × 1 kg');
  await expect(shop('Salt')).toContainText('3 × 500 g');
  await expect(page.getByTestId('to-spend')).toHaveText('$8.00');
  await shot(page, 'shopping-low-only');

  // Cookies need 280 g of flour: 1.5 kg for the shelf and 0.28 kg for the dish still fit in 2 bags
  await page.getByLabel('Add a recipe to this list').selectOption({ label: 'Chocolate chip cookies' });
  await expect(page.getByRole('heading', { name: 'Scale & shopping list', level: 1 })).toBeVisible();
  await expect(shop('All-purpose flour')).toHaveCount(1);
  await expect(shop('All-purpose flour')).toContainText('2 × 1 kg');
  await expect(shop('All-purpose flour')).toContainText('Need 1.78 kg');
  await expect(shop('Salt')).toContainText('3 × 500 g');
  await expect(shop('Salt')).toContainText('you may need more');
  await page.getByRole('button', { name: '2×' }).click();
  await expect(shop('All-purpose flour')).toContainText('3 × 1 kg');
  await page.reload();
  await expect(shop('All-purpose flour')).toContainText('3 × 1 kg');
  await shot(page, 'shopping-low-with-dish');
  await page.getByRole('button', { name: 'Take low stock off the list' }).click();
  await expect(shop('All-purpose flour')).toContainText('1 × 1 kg');
  await page.getByRole('button', { name: '+ Add 2 low-stock items to the list' }).click();
  await expect(shop('All-purpose flour')).toContainText('3 × 1 kg');
});

test('free: low items are shown, the list for them is a paid feature', async ({ page }) => {
  await start(page, 'free', { ingredient_stock: [have('flour', 0.5, 'kg', 2)] });
  await page.goto('/dashboard/stock');
  await expect(page.getByTestId('low-stock')).toContainText('All-purpose flour');
  await page.getByRole('button', { name: /Make a shopping list/ }).click();
  await expect(page.getByRole('alert').getByText('A shopping list of everything that is low')).toBeVisible();
  // The address doesn't get around it
  await page.goto('/dashboard/dishes/batch?low=flour&dishes=cookies');
  await expect(page.getByTestId('shopping-list')).toContainText('Enough in stock: 1');
  await page.getByRole('button', { name: /low-stock item to the list · Upgrade/ }).click();
  await expect(page.getByRole('alert').getByText('A shopping list of everything that is low')).toBeVisible();
});

for (const tier of ['free', 'business']) {
  test(`${tier}: a batch comes off the count after a look, and Undo puts it back`, async ({ page }) => {
    const stock = [have('flour', 1, 'kg', 0.5), have('butter', 100, 'g'), have('eggs', 2, 'dozen'), have('salt', 200, 'g')];
    await start(page, tier, { ingredient_stock: structuredClone(stock) });
    await page.goto('/dashboard/dishes/batch?dishes=cookies');
    const card = page.getByTestId('batch-stock');
    await card.getByRole('button', { name: 'I made it: update my inventory' }).click();
    await expect(card.getByRole('row', { name: /All-purpose flour/ })).toContainText('0.72 kg');
    await expect(card.getByRole('row', { name: /Butter/ })).toContainText('goes to 0');
    await expect(card.getByRole('row', { name: /Eggs/ })).toContainText('22 pieces');
    await expect(card).toContainText('never counted: Chocolate chips');
    await expect(card).toContainText('doesn’t fit the pack: Salt');
    // Nothing is written before the person says so
    expect((await db(user)).ingredient_stock).toEqual(stock);
    await shot(page, `batch-stock-review-${tier}`);
    await card.getByRole('button', { name: 'Update my inventory' }).click();
    await expect(card.getByRole('status')).toContainText('Taken off your inventory');
    expect((await saved('flour')).quantity).toBe(0.72);
    expect(await saved('butter')).toMatchObject({ quantity: 0, unit: 'g', counted_at: stock[1].counted_at });
    expect((await saved('salt')).quantity).toBe(200);
    await shot(page, `batch-stock-done-${tier}`);
    // Butter is counted again before the undo: that count stays
    const { ingredient_stock: now } = await db(user);
    await db(user, { ingredient_stock: now.map((entry) => (entry.ingredient_id === 'butter' ? { ...entry, quantity: 750 } : entry)) });
    await card.getByRole('button', { name: 'Undo' }).click();
    await expect(card.getByRole('status')).toContainText('except Butter');
    expect((await saved('flour')).quantity).toBe(1);
    expect((await saved('butter')).quantity).toBe(750);
    expect((await saved('eggs')).quantity).toBe(2);
    await expect.poll(names).toEqual(expect.arrayContaining(['stock_batch_taken', 'stock_batch_undone']));
  });
}

test('a count changed elsewhere is shown before anything is taken off', async ({ page }) => {
  await start(page, 'free', { ingredient_stock: [have('flour', 1, 'kg')] });
  await page.goto('/dashboard/dishes/batch?dishes=cookies');
  const card = page.getByTestId('batch-stock');
  await card.getByRole('button', { name: 'I made it: update my inventory' }).click();
  await db(user, { ingredient_stock: [have('flour', 5, 'kg')] });
  await card.getByRole('button', { name: 'Update my inventory' }).click();
  await expect(card.getByRole('alert')).toContainText('check it again');
  expect((await saved('flour')).quantity).toBe(5);
  await card.getByRole('button', { name: 'Update my inventory' }).click();
  await expect(card.getByRole('status')).toContainText('Taken off');
  expect((await saved('flour')).quantity).toBe(4.72);
});

test('paid: past counts, and the Library changes the value but not old counts', async ({ page }) => {
  const count = (id, day, total, items) => ({ id, user_id: user, counted_on: day, total_value: total, items });
  await start(page, 'business', {
    ingredient_stock: [have('flour', 2, 'kg'), have('butter', 500, 'g', 1000)],
    stock_counts: [count('a', '2026-10-05', 20, [{ name: 'Old flour', quantity: 8, unit: 'kg', value: 20 }]), count('b', '2026-10-12', 26.5, [{ name: 'Flour', quantity: 2, unit: 'kg', value: 5 }, { name: 'Oil', quantity: 1, unit: 'kg', value: null }])],
  });
  await page.goto('/dashboard/stock');
  await expect(page.getByTestId('stock-total')).toHaveText('$13.00');
  const past = page.getByTestId('past-count');
  await expect(past).toHaveCount(2);
  await expect(past.first()).toContainText('+$6.50 since the last one');
  await past.first().locator('summary').click();
  await expect(past.first()).toContainText('2 kg · $5.00');
  await expect(past.first()).toContainText('1 kg · no price');
  await shot(page, 'stock-past-counts-paid');
  // A new price, a new pack size, and a pack that is now sold by volume
  const { ingredients } = await db(user);
  await db(user, { ingredients: ingredients.map((item) => (item.id === 'flour' ? { ...item, purchase_price: 5 } : item.id === 'butter' ? { ...item, purchase_unit: 'l', purchase_quantity: 1 } : item)) });
  await page.reload();
  await expect(page.getByTestId('stock-total')).toHaveText('$10.00');
  await expect(row(page, 'Butter')).toContainText('Last count was 500 g, but you now buy it in L');
  await expect(past.first()).toContainText('$26.50');
  await amount(page, 'Butter').fill('2');
  await expect(row(page, 'Butter')).toContainText('$8.00');
  await expect(bar(page)).toContainText('All saved');
  expect(await saved('butter')).toMatchObject({ quantity: 2, unit: 'l', low_level: null });
});

test('the stock tables fail: Library, recipes and the shopping list still work', async ({ page }) => {
  await start(page, 'business', { fails: [{ name: 'ingredient_stock', method: 'GET', times: 99 }, { name: 'stock_counts', method: 'GET', times: 99 }] });
  await page.goto('/dashboard/library');
  await expect(page.getByText('Chocolate chips')).toBeVisible();
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByRole('heading', { name: 'Chocolate chip cookies' }).first()).toBeVisible();
  await page.goto('/dashboard/dishes/batch?dishes=cookies');
  await expect(page.getByTestId('shopping-list')).toContainText('2 × 300 g');
  await expect(page.getByTestId('batch-stock')).toHaveCount(0);
  await page.goto('/dashboard/stock');
  await expect(page.getByText('Couldn’t load your inventory.')).toBeVisible();
  await expect(page.getByTestId('stock-list')).toHaveCount(0);
  await db(user, { fails: [{ name: 'stock_counts', method: 'GET', times: 99 }] });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('stock-list')).toBeVisible();
  await expect(page.getByTestId('past-counts')).toContainText('Couldn’t load your past counts');
});

test('an empty Library points to the Library', async ({ page }) => {
  await signIn(page, user);
  await page.goto('/dashboard/stock');
  await expect(page.getByRole('link', { name: 'Go to ingredients' })).toBeVisible();
  await shot(page, 'stock-empty');
});

const item = (page, n) => page.getByTestId('count-item').nth(n);

test('public page: the example, own numbers, a reload keeps them, print', async ({ page }) => {
  await page.addInitScript(() => {
    window.prints = [];
    new MutationObserver((changes) => changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => {
      if (node.tagName === 'IFRAME' && node.srcdoc) { window.prints.push(node.srcdoc); node.addEventListener('load', () => { node.contentWindow.print = () => {}; }, { capture: true }); }
    }))).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/food-inventory-software');
  const result = page.getByTestId('count-result');
  // 11.52 + 27.00 + 21.00 + 32.20 + 28.50, tomatoes not counted
  await expect(result).toContainText('$120.22');
  await expect(result).toContainText('5 of 6');
  await expect(result).toContainText('Butter (4 × 1 lb), Chicken thighs (1 × 40 lb)');
  await shot(page, 'public-inventory');
  await item(page, 5).getByLabel('Counted', { exact: true }).fill('0');
  await expect(item(page, 5)).toContainText('Worth $0.00');
  await expect(item(page, 5)).toContainText('buy 1 pack');
  // Another kind of pack unit moves the counting unit with it
  await item(page, 0).getByLabel('Pack unit').selectOption('l');
  await expect(item(page, 0).getByRole('combobox').nth(1)).toHaveValue('l');
  await item(page, 1).getByLabel('Counted', { exact: true }).fill('2,5');
  await expect(item(page, 1)).toContainText('Remove the comma');
  await page.reload();
  await expect(page.getByText('This is the count you made here before.')).toBeVisible();
  await expect(item(page, 5).getByLabel('Counted', { exact: true })).toHaveValue('0');
  await page.getByRole('button', { name: 'Start with an empty list' }).click();
  await expect(page.getByTestId('count-item')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Save this free' })).toHaveCount(0);
  await item(page, 0).getByRole('textbox', { name: 'Item' }).fill('Rice & <b>beans</b>');
  await item(page, 0).getByLabel('Pack price').fill('10');
  await item(page, 0).getByLabel('Pack size').fill('20');
  await item(page, 0).getByLabel('Counted', { exact: true }).fill('5');
  await expect(result).toContainText('$2.50');
  await page.getByRole('button', { name: 'Print this count' }).click();
  await expect.poll(() => page.evaluate(() => window.prints.at(-1) ?? '')).toContain('Rice &amp; &lt;b&gt;beans');
});

test('public page: "Save this free" ends in the Library and stock of the account, after a look', async ({ page }) => {
  await page.goto('/food-inventory-software');
  await item(page, 1).getByLabel('Counted', { exact: true }).fill('3');
  await page.getByRole('link', { name: 'Save this free' }).click();
  await expect(page).toHaveURL(/\/signup\?next=%2Fdashboard%2Fstock&from=stock-count/);
  await expect(page.getByTestId('pending-count-card')).toContainText('6 items');
  await shot(page, 'signup-with-count');
  // The account already has butter at another price, and 15 other ingredients
  const butter = { ...structuredClone(BAKERY).ingredients[1], purchase_price: 9 };
  const others = Array.from({ length: 15 }, (_, index) => ({ ...butter, id: `x${index}`, name: `Other ${index}` }));
  await signIn(page, user, { ingredients: [butter, ...others], profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'free' }] });
  await page.goto('/dashboard/stock');
  const card = page.getByTestId('import-count');
  await expect(card.getByRole('listitem').filter({ hasText: 'Butter' })).toContainText('Already in your ingredients');
  // Room for 4 new ones on the free plan, and 5 are new
  await expect(card).toContainText('you can add 4 new ones');
  await expect(card.getByRole('checkbox', { checked: true })).toHaveCount(5);
  await shot(page, 'stock-import');
  expect((await db(user)).ingredients).toHaveLength(16);
  await card.getByRole('listitem').filter({ hasText: 'Canned tomatoes' }).getByRole('checkbox').check();
  await expect(card.getByRole('button', { name: /^Save 6/ })).toBeDisabled();
  await card.getByRole('listitem').filter({ hasText: 'Canned tomatoes' }).getByRole('checkbox').uncheck();
  await card.getByRole('button', { name: 'Save 5 to my inventory' }).click();
  await expect(page.getByText('Saved 5 items to your ingredients and inventory.')).toBeVisible();
  const data = await db(user);
  expect(data.ingredients).toHaveLength(20);
  expect(data.ingredients.find(({ name }) => name === 'Butter').purchase_price).toBe(9);
  expect(await saved('butter')).toMatchObject({ quantity: 3, unit: 'lb', low_level: 10 });
  await expect(row(page, 'Chicken thighs')).toContainText('$32.20');
  await page.reload();
  await expect(page.getByTestId('stock-list')).toBeVisible();
  await expect(page.getByTestId('import-count')).toHaveCount(0);
});

test('public page to an empty new account, and discard', async ({ page }) => {
  await page.goto('/food-inventory-software');
  await page.getByRole('link', { name: 'I have an account' }).click();
  await expect(page.getByTestId('pending-count-card')).toBeVisible();
  await signIn(page, user);
  await page.goto('/dashboard/stock');
  await page.getByTestId('import-count').getByRole('button', { name: 'Save 6 to my inventory' }).click();
  await expect(page.getByTestId('stock-row')).toHaveCount(6);
  await expect(row(page, 'Canned tomatoes')).toHaveAttribute('data-state', 'none');
  await expect(page.getByTestId('stock-total')).toHaveText('$120.22');
  await page.goto('/food-inventory-software');
  await page.getByRole('link', { name: 'Save to my inventory' }).click();
  await page.getByTestId('import-count').getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByTestId('import-count')).toHaveCount(0);
});
