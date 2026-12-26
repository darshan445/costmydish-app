// Scanning a receipt with a made-up answer from the scan-receipt function: no picture ever leaves this machine. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { BAKERY } from './fixtures.mjs';
import { db, isolate, refusals, signIn } from './helpers.mjs';

const FILES = new URL('./files/', import.meta.url).pathname;
let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  await page.addInitScript(() => window.localStorage.setItem('cmd_currency', 'USD'));
  user = `rc-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  // Nothing of the receipt goes to analytics
  const sent = JSON.stringify(net.events.filter((event) => /receipt|paywall/.test(event.event)).map((event) => ({ ...event.properties, $current_url: '' })));
  expect(sent).not.toMatch(/UNSLTD|FreshMart|Butter|Oat milk/i);
});

const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};
const line = (raw, name, packs, size, unit, total, extra = {}) => ({ raw_text: raw, name, kind: 'food', packs, pack_size: size, pack_unit: unit, line_total: total, unsure: false, ...extra });
const ITEMS = [
  line('BUTTER UNSLTD 250G 2X', 'Unsalted butter', 2, 250, 'g', 9.5),
  line('AP FLOUR 5LB', 'All purpose flour', 1, 5, 'lb', 6.49),
  line('EGGS LRG', 'Eggs', 1, null, null, 4.2),
  line('CHOC CHIPS 300G', 'Chocolate chips', 1, 300, 'g', 8.9),
  line('OAT MILK 1L', 'Oat milk', 2, 1, 'l', 5.98),
  line('FOIL TRAY X10', 'Foil trays', 1, 10, 'piece', 3.5, { kind: 'packaging' }),
  line('SALT', 'Salt', 1, 500, 'g', 1),
  line('RECIPE SOAP', 'Recipe soap', 1, null, null, 2.99, { kind: 'other' }),
];
const answer = (items = ITEMS, extra = {}) => ({ status: 200, body: { store: 'FreshMart', date: '2026-12-20', currency: 'USD', items, truncated: false, allowance: { limit: 3, used: 1, remaining: 2, period: 'total' }, ...extra } });
const start = (page, tier, extra = {}) => signIn(page, user, { ...structuredClone(BAKERY), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }], scan: answer(), ...extra });
const row = (page, raw) => page.getByTestId('receipt-row').filter({ has: page.locator('.font-mono', { hasText: new RegExp(raw.replace(/[?]/g, '\\?')) }) });
const bar = (page) => page.getByTestId('save-bar');
const upload = (page, ...names) => page.locator('input[type=file][multiple]').setInputFiles(names.map((name) => FILES + name));
const read = async (page, ...names) => {
  await page.goto('/dashboard/library/scan');
  await upload(page, ...(names.length ? names : ['receipt.png']));
  await page.getByRole('button', { name: 'Read this receipt' }).click();
};
const ingredient = async (id) => (await db(user)).ingredients.find((item) => item.id === id);
const events = (name) => net.events.filter((event) => event.event === name);

test('free: from the Library to new prices, recipes that change, and the stock count', async ({ page }) => {
  // Salt by weight, so every ingredient has a cost and a new price can be suggested
  const recipe_ingredients = structuredClone(BAKERY.recipe_ingredients).map((item) => (item.id === 'c5' ? { ...item, unit: 'g' } : item));
  await start(page, 'free', { recipe_ingredients, ingredient_stock: [{ ingredient_id: 'butter', user_id: user, quantity: 0.25, unit: 'kg', low_level: 1, counted_at: '2026-12-15T10:00:00Z' }] });
  await page.goto('/dashboard/library');
  await page.getByRole('link', { name: 'Scan receipt' }).click();
  await expect(page.getByText('3 of 3 free scans left')).toBeVisible();
  await expect(page.getByText('It is sent to OpenAI to be read')).toBeVisible();
  // The camera button is for touch screens
  const touch = await page.evaluate(() => !window.matchMedia('(pointer: fine)').matches);
  await expect(page.getByText('Take a photo', { exact: true })).toBeVisible({ visible: touch });
  await expect(page.getByText('Choose a photo or PDF', { exact: true })).toBeVisible({ visible: touch });
  await expect(page.getByText('Choose a file', { exact: true })).toBeVisible({ visible: !touch });
  await shot(page, 'scan-start');
  await upload(page, 'receipt.png');
  await expect(page.getByAltText('Receipt photo 1')).toBeVisible();
  await shot(page, 'scan-photo');
  await page.getByRole('button', { name: 'Read this receipt' }).click();

  await expect(page.getByRole('heading', { name: 'Check your receipt' })).toBeVisible();
  await expect(page.getByText('FreshMart · Dec 20 · 8 lines')).toBeVisible();
  await expect(row(page, 'BUTTER UNSLTD')).toHaveAttribute('data-status', 'ready');
  await expect(row(page, 'BUTTER UNSLTD')).toContainText('$4.00 for 250 g');
  await expect(row(page, 'BUTTER UNSLTD').getByTestId('new-price')).toHaveText('$4.75 for 250 g+18.8%');
  await expect(row(page, 'AP FLOUR').getByTestId('new-price')).toContainText('$6.49 for 5 lb');
  await expect(row(page, 'AP FLOUR')).toContainText('the size changes with the price');
  await expect(row(page, 'EGGS LRG')).toContainText('No pack size on the receipt');
  await expect(row(page, 'CHOC CHIPS')).toContainText('goes up by 78%');
  await expect(row(page, 'SALT')).toHaveAttribute('data-status', 'same');
  await expect(row(page, 'RECIPE SOAP')).toHaveAttribute('data-status', 'skip');
  await expect(bar(page)).toContainText('3 ready · 1 unchanged');
  await expect(bar(page)).toContainText('3 lines need you');
  // The foil trays are a box, not an ingredient
  await expect(row(page, 'FOIL TRAY')).toContainText('$0.35 each ($3.50 for 10)');
  await expect(row(page, 'FOIL TRAY')).toContainText('New packaging');
  // What needs the person comes first, the sure ones are short, the soap is folded away
  await expect(page.getByTestId('lines-first').getByRole('heading')).toHaveText('Look at these 3 first');
  await expect(page.getByTestId('lines-sure').getByTestId('receipt-row')).toHaveCount(4);
  await expect(page.getByTestId('lines-unused')).toContainText('Not used: 1');
  await shot(page, 'scan-review');
  // Looking changes nothing
  expect((await ingredient('butter')).purchase_price).toBe(4);

  await row(page, 'OAT MILK').getByRole('button', { name: 'Add as new' }).click();
  await row(page, 'EGGS LRG').getByLabel('This line is right').check();
  await row(page, 'CHOC CHIPS').getByRole('button', { name: 'Change the numbers' }).click();
  await row(page, 'CHOC CHIPS').getByLabel('Paid for this line').fill('5.90');
  await expect(row(page, 'CHOC CHIPS')).toHaveAttribute('data-status', 'ready');
  await expect(bar(page)).toContainText('Nothing is saved until you tap Save');

  // A reload doesn't cost another scan
  await page.reload();
  await expect(row(page, 'CHOC CHIPS').getByTestId('new-price')).toContainText('$5.90 for 300 g');
  await bar(page).getByRole('button', { name: 'Save 6 prices' }).click();
  await expect(page.getByText('6 lines saved to your ingredients, 1 to your packaging.')).toBeVisible();

  await expect(page.getByRole('heading', { name: 'Receipt saved' })).toBeVisible();
  const data = await db(user);
  expect(data.scans).toHaveLength(1);
  expect(data.ingredients).toHaveLength(6);
  expect(data.web_packaging.find((item) => item.name === 'Foil trays')).toMatchObject({ cost: 0.35, pack_price: 3.5, pack_quantity: 10, user_id: user });
  expect(data.ingredients.find((item) => item.id === 'butter')).toMatchObject({ name: 'Butter', purchase_price: 4.75, purchase_quantity: 250, purchase_unit: 'g', waste_percent: 0 });
  expect(data.ingredients.find((item) => item.id === 'flour')).toMatchObject({ purchase_price: 6.49, purchase_quantity: 5, purchase_unit: 'lb' });
  expect(data.ingredients.find((item) => item.id === 'eggs')).toMatchObject({ purchase_price: 4.2, purchase_quantity: 1, purchase_unit: 'dozen' });
  expect(data.ingredients.find((item) => item.name === 'Oat milk')).toMatchObject({ purchase_price: 2.99, purchase_quantity: 1, purchase_unit: 'l', user_id: user });
  // The unchanged salt wasn't written
  expect(data.calls.filter((call) => call === 'PATCH ingredients')).toHaveLength(4);

  // Cookies: 280 g flour, 220 g butter, 2 eggs, 340 g chips, and a $0.10 bag each. $10.49 → $12.37 for 24
  const impact = page.getByTestId('price-impact');
  await expect(impact.getByRole('link').first()).toContainText('Chocolate chip cookies');
  await expect(impact).toContainText('Real profit per piece: $0.96 → $0.88');
  await expect(impact).toContainText('Full cost $0.54 → $0.62');
  await expect(impact).toContainText('34.4% food cost, target 30.0%');
  // The new price is only an offer, and can be taken back
  const price = async () => (await db(user)).recipe_selling_formats.find((item) => item.id === 'f1').selling_price;
  expect(await price()).toBe(1.5);
  await expect(impact.getByRole('button', { name: 'Change prices' })).toBeDisabled();
  await impact.getByLabel('Change the price of Chocolate chip cookies').check();
  await impact.getByRole('button', { name: 'Change 1 price' }).click();
  await expect(impact).toContainText('Price per piece changed from $1.50 to $1.58');
  expect(await price()).toBe(1.58);
  await impact.getByRole('button', { name: /^Undo/ }).click();
  await expect(impact.getByLabel('Change the price of Chocolate chip cookies')).not.toBeChecked();
  expect(await price()).toBe(1.5);

  const stock = page.getByTestId('receipt-stock');
  expect((await db(user)).ingredient_stock[0].quantity).toBe(0.25);
  await stock.getByRole('button', { name: 'Show the new amounts' }).click();
  await expect(stock.getByRole('row').filter({ hasText: 'Butter' })).toContainText('0.25 kg0.5 kg0.75 kg');
  // Never counted: it starts with what she bought, unless she leaves it out
  await expect(stock.getByRole('row').filter({ hasText: 'flour' })).toContainText('—5 lb5 lb');
  await expect(stock.getByRole('checkbox')).toHaveCount(5);
  await stock.getByLabel('Oat milk').uncheck();
  expect(await stock.evaluate((box) => box.querySelector('table').getBoundingClientRect().right <= box.getBoundingClientRect().right - 16)).toBe(true);
  await shot(page, 'scan-saved');
  await expect.poll(() => events('receipt_prices_saved').map(({ properties }) => [properties.updated_count, properties.new_count, properties.packaging_count, properties.failed_count])).toEqual([[4, 1, 1, 0]]);
  await stock.getByRole('button', { name: 'Update my inventory' }).click();
  await expect(stock).toContainText('Added to your inventory: Butter, All-purpose flour, Chocolate chips, Eggs, Salt.');
  const shelf = (await db(user)).ingredient_stock;
  expect(shelf[0]).toMatchObject({ quantity: 0.75, unit: 'kg', low_level: 1 });
  expect(shelf).toHaveLength(5);
  expect(shelf.find((item) => item.ingredient_id === 'flour')).toMatchObject({ quantity: 5, unit: 'lb', low_level: null, counted_at: null });
  await page.reload();
  // Not offered twice
  await expect(page.getByTestId('scan-result')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show the new amounts' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Done', exact: true }).click();
  await expect(page.getByText('$4.75 for 250 g').filter({ visible: true })).toBeVisible();
  await page.goto('/dashboard/library/scan');
  await expect(page.getByTestId('receipt-picker')).toBeVisible();
});

test('a box she has already: its new price reaches the recipe, and a line can move to packaging', async ({ page }) => {
  await start(page, 'hobbyist', {
    web_packaging: [{ id: 'pack-1', user_id: user, name: 'Window box', cost: 0.48, pack_price: 24, pack_quantity: 50 }],
    scan: answer([line('WINDOW BX 50CT', 'Window box', 1, 50, 'piece', 27, { kind: 'packaging' }), line('PARCHMENT', 'Parchment', 1, null, null, 9, { kind: 'packaging' }), line('CUPCAKE LINERS 100', 'Cupcake liners', 1, 100, 'piece', 5)]),
  });
  await read(page);
  await expect(row(page, 'WINDOW BX')).toContainText('$0.54 each ($27.00 for 50)');
  await expect(row(page, 'WINDOW BX')).toContainText('was $0.48 each');
  // The receipt doesn't say how many sheets
  await row(page, 'PARCHMENT').getByLabel('How many in a pack').fill('200');
  await expect(row(page, 'PARCHMENT').getByTestId('new-price')).toContainText('$0.04 each ($9.00 for 200)');
  await row(page, 'CUPCAKE LINERS').getByLabel('Ingredient for').selectOption('pack:new');
  await expect(row(page, 'CUPCAKE LINERS')).toHaveAttribute('data-status', 'ready');
  await shot(page, 'scan-boxes');
  await bar(page).getByRole('button', { name: 'Save 3 prices' }).click();
  await expect(page.getByText('3 lines saved to your packaging.')).toBeVisible();
  await expect(page.getByTestId('scan-result')).toContainText('Recipes that use these boxes or bags count the new price now.');
  await expect(page.getByTestId('scan-result')).not.toContainText('No recipe costs change');
  // Boxes aren't counted in the inventory
  await expect(page.getByTestId('receipt-stock')).toHaveCount(0);
  const data = await db(user);
  expect(data.web_packaging.map(({ name, cost, pack_quantity }) => [name, cost, pack_quantity])).toEqual([['Window box', 0.54, 50], ['Parchment', 0.045, 200], ['Cupcake liners', 0.05, 100]]);
  expect(data.ingredients).toHaveLength(structuredClone(BAKERY).ingredients.length);
  await page.getByRole('link', { name: 'See your packaging' }).click();
  await expect(page.getByText('Cupcake liners')).toBeVisible();
});

test('stock step can be undone, and is then offered again', async ({ page }) => {
  await start(page, 'hobbyist', { scan: answer([ITEMS[0]]), ingredient_stock: [{ ingredient_id: 'butter', user_id: user, quantity: 100, unit: 'g', low_level: null, counted_at: '2026-12-15T10:00:00Z' }] });
  await read(page);
  await bar(page).getByRole('button', { name: 'Save 1 price' }).click();
  await page.getByRole('button', { name: 'Show the new amounts' }).click();
  await page.getByRole('button', { name: 'Update my inventory' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByText('Undone. Your inventory is back as it was.')).toBeVisible();
  expect((await db(user)).ingredient_stock[0].quantity).toBe(100);
  await expect(page.getByRole('button', { name: 'Show the new amounts' })).toBeVisible();
});

test('a new user with an empty Library: all lines start as new, up to what fits', async ({ page }) => {
  const many = Array.from({ length: 22 }, (_, index) => line(`ITEM ${index}`, `Thing number${index}`, 1, 1, 'kg', index + 1));
  await signIn(page, user, { scan: answer(many) });
  await page.goto('/dashboard');
  await expect(page.getByRole('link', { name: 'Scan a receipt' })).toBeVisible();
  await page.goto('/dashboard/library');
  await shot(page, 'library-empty');
  await page.getByRole('link', { name: 'Scan a receipt' }).click();
  await upload(page, 'receipt.pdf');
  await expect(page.getByText('Ready to read.')).toBeVisible();
  await page.getByRole('button', { name: 'Read this receipt' }).click();
  await expect(bar(page)).toContainText('20 ready');
  const [sent] = (await db(user)).scans;
  expect(sent.files).toHaveLength(1);
  expect(sent.files[0].type).toBe('application/pdf');
  expect(Buffer.from(sent.files[0].data, 'base64').toString()).toMatch(/^%PDF/);
  await page.getByRole('button', { name: 'Add all 2 as new' }).click();
  await expect(bar(page)).toContainText('Your plan includes 20 ingredients, so 20 new ones fit. Skip 2');
  await expect(bar(page).getByRole('button', { name: 'Save 22 prices' })).toBeDisabled();
  await shot(page, 'scan-too-many');
  await page.getByTestId('receipt-row').nth(0).getByLabel('Ingredient for').selectOption('skip');
  await page.getByTestId('receipt-row').nth(1).getByLabel('Ingredient for').selectOption('skip');
  await bar(page).getByRole('button', { name: 'Save 20 prices' }).click();
  await expect(page.getByText('20 lines saved to your ingredients.')).toBeVisible();
  await expect(page.getByText('No recipe costs change')).toBeVisible();
  expect((await db(user)).ingredients).toHaveLength(20);
});

test('photos: the right way up, smaller, up to three; wrong files are explained', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/library/scan');
  await upload(page, 'photo.heic');
  await expect(page.getByRole('alert').filter({ hasText: 'can’t open HEIC' })).toBeVisible();
  await upload(page, 'receipt.png', 'receipt.pdf');
  await expect(page.getByText('Add one PDF, or up to 3 photos. Not both.')).toBeVisible();
  await upload(page, 'receipt.png', 'receipt.png', 'receipt.png', 'receipt.png');
  await expect(page.getByText('Add up to 3 photos of one receipt.')).toBeVisible();
  await upload(page, 'receipt-sideways.jpg', 'receipt.png');
  await expect(page.getByRole('heading', { name: 'Your 2 photos' })).toBeVisible();
  await upload(page, 'receipt.png');
  await expect(page.getByRole('heading', { name: 'Your 3 photos' })).toBeVisible();
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  await shot(page, 'scan-three-photos');
  await page.getByRole('button', { name: 'Remove photo 3' }).click();
  await page.getByRole('button', { name: 'Read this receipt' }).click();
  await expect(page.getByTestId('receipt-lines')).toBeVisible();
  const [sent] = (await db(user)).scans;
  expect(sent.files.map((file) => file.type)).toEqual(['image/jpeg', 'image/jpeg']);
  const size = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/jpeg;base64,${data}`;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, sent.files[0].data);
  // 2600 × 1300 with the camera held sideways
  expect(size).toEqual([1000, 2000]);
  // The camera's notes are gone
  expect(Buffer.from(sent.files[0].data, 'base64').includes('Exif')).toBe(false);
});

const ERRORS = [
  ['bad_file', 400, 'Use a JPG, PNG, WebP or PDF file.'],
  ['bad_file', 413, 'That file is too big. Use one under 6 MB.'],
  ['signed_out', 401, 'Sign in required.'],
  ['not_readable', 422, 'We could not find any items. Try a flat, well-lit photo of the whole receipt. This try did not use a scan.'],
  ['too_many_failed', 429, 'Too many scans failed today. Please try again tomorrow.'],
  ['failed', 500, 'Could not start the scan. Please try again.'],
  ['failed', 502, 'Could not read the receipt. Please try again. This try did not use a scan.'],
  ['unavailable', 503, 'Receipt scanning is temporarily unavailable.'],
];
test('every error is shown, the photo stays, and trying again works', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/library/scan');
  await upload(page, 'receipt.png');
  let button = 'Read this receipt';
  for (const [code, status, error] of ERRORS) {
    await db(user, { scan: { status, body: { error, code } } });
    await page.getByRole('button', { name: button }).click();
    await expect(page.getByRole('alert').filter({ hasText: error })).toBeVisible();
    await expect(page.getByAltText('Receipt photo 1')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in again' })).toHaveCount(code === 'signed_out' ? 1 : 0);
    if (code === 'not_readable') await shot(page, 'scan-error');
    button = 'Try again';
  }
  // Not even an answer
  await page.route('**/functions/v1/scan-receipt', (route) => route.abort());
  await page.getByRole('button', { name: button }).click();
  await expect(page.getByText('Couldn’t read the receipt. Check your connection and try again.')).toBeVisible();
  await page.unroute('**/functions/v1/scan-receipt');
  await db(user, { scan: answer() });
  await page.getByRole('button', { name: button }).click();
  await expect(page.getByTestId('receipt-lines')).toBeVisible();
  await expect.poll(() => events('receipt_scan_failed').map((event) => event.properties.code)).toEqual([...ERRORS.map(([code]) => code), 'connection']);
});

test('limit: free, Starter and Business each get a calm note', async ({ page }) => {
  await start(page, 'free', { scan: { status: 402, body: { error: 'You have used all your scans.', code: 'limit', allowance: { limit: 3, used: 3, remaining: 0, period: 'total' } } } });
  await read(page);
  const note = page.getByTestId('scan-limit');
  await expect(note).toContainText('You’ve used your 3 free scans');
  await expect(note).toContainText('Starter includes 10 receipt scans a month and Business 100');
  await expect(note).toContainText('Typing prices yourself stays free');
  await shot(page, 'scan-limit-free');
  await expect.poll(() => events('paywall_triggered').length).toBe(1);
  await note.getByRole('link', { name: 'Choose a plan' }).click();
  await expect(page.getByRole('dialog')).toContainText('Starter includes 10 receipt scans a month');
  await expect(page.getByRole('dialog')).toContainText('One shopping list for several recipes');
  await expect(page.getByRole('button', { name: 'Continue with Business' })).toBeInViewport({ ratio: 1 });
  // Nothing shows through below the buttons
  expect(await page.getByRole('dialog').evaluate((box) => Math.round(box.getBoundingClientRect().bottom - box.lastElementChild.getBoundingClientRect().bottom))).toBe(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/plan-picker-${test.info().project.name}.png` });
  await db(user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'hobbyist', subscription_product_id: 'pdt_mock' }], allowance: { limit: 10, used: 10, remaining: 0, period: 'month' } });
  await page.goto('/dashboard/library/scan');
  await expect(note).toContainText('You’ve used your 10 scans of this month');
  await expect(note).toContainText('New scans start on the 1st');
  await db(user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'business' }], allowance: { limit: 100, used: 100, remaining: 0, period: 'month' } });
  await page.goto('/dashboard/library/scan');
  await expect(note).toContainText('You’ve used all 100 scans of this month');
  await expect(note.getByRole('link', { name: 'Choose a plan' })).toHaveCount(0);
});

test('cancel while it reads', async ({ page }) => {
  await start(page, 'free', { scan: { ...answer(), delay: 4000 } });
  await read(page);
  await expect(page.getByTestId('scan-progress')).toContainText('Sending your receipt');
  await shot(page, 'scan-reading');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Stopped. If the receipt was already read by then')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read this receipt' })).toBeVisible();
  await expect(page.getByTestId('receipt-lines')).toHaveCount(0);
});

test('duplicate lines, another kind of unit, and a missing price', async ({ page }) => {
  await start(page, 'hobbyist', { scan: answer([
    line('BUTTER A 250G', 'Butter', 1, 250, 'g', 4.4),
    line('EGGS BY WEIGHT', 'Eggs', 1, 600, 'g', 4),
    line('BUTTER B 500G', 'Butter', 1, 500, 'g', 8.2),
    line('CHOC CHIPS ???', 'Chocolate chips', 1, 300, 'g', null, { unsure: true }),
  ]) });
  await read(page);
  await expect(row(page, 'BUTTER A')).toHaveAttribute('data-status', 'other');
  await expect(row(page, 'BUTTER B')).toHaveAttribute('data-status', 'ready');
  await row(page, 'BUTTER A').getByRole('button', { name: 'Use this line instead' }).click();
  await expect(row(page, 'BUTTER A')).toHaveAttribute('data-status', 'ready');
  await expect(row(page, 'BUTTER B')).toHaveAttribute('data-status', 'other');

  await expect(row(page, 'EGGS BY WEIGHT')).toHaveAttribute('data-status', 'choose');
  await expect(row(page, 'EGGS BY WEIGHT')).toContainText('Bought by g here, by dozen as you saved it');
  await row(page, 'EGGS BY WEIGHT').getByRole('button', { name: 'It’s Eggs' }).click();
  await expect(row(page, 'EGGS BY WEIGHT')).toContainText('You saved this by count, the receipt by weight');
  await row(page, 'EGGS BY WEIGHT').getByLabel('This line is right').check();

  await expect(row(page, 'CHOC CHIPS')).toHaveAttribute('data-status', 'fix');
  await row(page, 'CHOC CHIPS').getByLabel('Paid for this line').fill('5.25');
  await expect(row(page, 'CHOC CHIPS').getByLabel('Paid for this line')).toBeFocused();
  await expect(row(page, 'CHOC CHIPS')).toContainText('We couldn’t read the price');
  await row(page, 'CHOC CHIPS').getByLabel('This line is right').check();
  await shot(page, 'scan-duplicates');
  await bar(page).getByRole('button', { name: 'Save 3 prices' }).click();
  await expect(page.getByText('4 lines saved to your ingredients.')).toBeVisible();
  expect(await ingredient('butter')).toMatchObject({ purchase_price: 4.4, purchase_quantity: 250 });
  expect(await ingredient('eggs')).toMatchObject({ purchase_price: 4, purchase_quantity: 600, purchase_unit: 'g' });
  await expect(page.getByTestId('price-impact')).toContainText('new unit doesn’t fit this recipe');
});

test('another currency has to be confirmed; a long receipt says it was cut', async ({ page }) => {
  await start(page, 'free', { scan: answer([ITEMS[0]], { currency: 'EUR', truncated: true }) });
  await read(page);
  await expect(page.getByTestId('currency-warning')).toContainText('This receipt is in EUR, your account uses USD');
  await expect(page.getByText('only the first 1 line could be read')).toBeVisible();
  const save = bar(page).getByRole('button', { name: 'Save 1 price' });
  await expect(save).toBeDisabled();
  await shot(page, 'scan-currency');
  await page.getByLabel('Save these numbers as USD').check();
  await save.click();
  await expect(page.getByText('1 line saved to your ingredients.')).toBeVisible();
});

test('some lines fail: the rest is saved, trying again adds nothing twice', async ({ page }) => {
  await start(page, 'free', { scan: answer([ITEMS[0], ITEMS[3], ITEMS[4]]), fails: [{ name: 'ingredients', method: 'PATCH', times: 1 }] });
  await read(page);
  await row(page, 'CHOC CHIPS').getByLabel('This line is right').check();
  await row(page, 'OAT MILK').getByRole('button', { name: 'Add as new' }).click();
  // The new ingredient is saved, but its answer gets lost
  let lost = false;
  await page.route('**/rest/v1/ingredients*', async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback();
    lost = true;
    await route.fetch();
    return route.abort();
  });
  await bar(page).getByRole('button', { name: 'Save 3 prices' }).click();
  await expect(bar(page)).toContainText('1 line couldn’t be saved. The others are safe.');
  await expect(page.getByText('2 lines saved to your ingredients. The rest is below.')).toBeVisible();
  await expect(row(page, 'BUTTER UNSLTD')).toContainText('Not saved:');
  await shot(page, 'scan-partly-saved');
  // Oat milk got in, so it isn't asked for again
  await expect(row(page, 'OAT MILK')).toHaveCount(0);
  await bar(page).getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText('3 lines saved to your ingredients.')).toBeVisible();
  const data = await db(user);
  expect(data.ingredients.filter((item) => item.name === 'Oat milk')).toHaveLength(1);
  expect(data.ingredients.find((item) => item.id === 'butter').purchase_price).toBe(4.75);
  expect(data.ingredients.find((item) => item.id === 'chips').purchase_price).toBe(8.9);
});

test('discarding asks first and saves nothing', async ({ page }) => {
  await start(page, 'free');
  await read(page);
  await page.getByRole('button', { name: 'Discard this receipt' }).click();
  await expect(page.getByRole('dialog')).toContainText('reading it again uses another scan');
  await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByTestId('receipt-picker')).toBeVisible();
  await expect(page.getByText('2 of 3 free scans left')).toBeVisible();
  expect((await db(user)).calls.filter((call) => /^(PATCH|POST) ingredients$/.test(call))).toEqual([]);
});

test('changing a price by hand in the Library shows the same recipe panel', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/library');
  await page.getByRole('button', { name: /^Butter/ }).click();
  await page.getByLabel('Price paid').fill('6');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const impact = page.getByTestId('price-impact');
  // The cookies have salt without a cost, so their profit isn't known
  await expect(impact).toContainText('1 recipe earns less');
  await expect(impact).toContainText('Another ingredient has no cost yet, so the profit isn’t known.');
  await expect(impact).toContainText('Went up: Butter 50.0%');
  await expect(impact).toContainText('Left after ingredients per whole dish: $32.70 → $30.30');
  await shot(page, 'library-price-impact');
  await impact.getByRole('button', { name: 'Close' }).click();
  await expect(impact).toHaveCount(0);
  // Only a note: no dish is affected, so no panel
  await page.getByRole('button', { name: /^Butter/ }).click();
  await page.getByLabel('Notes (optional)').fill('Local brand');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(impact).toHaveCount(0);
});

test('plan lists and privacy text', async ({ page }) => {
  await page.goto('/#pricing');
  const pricing = page.locator('#pricing');
  await expect(pricing).toContainText('3 receipt scans to try');
  await expect(pricing).toContainText('10 receipt scans a month');
  await expect(pricing).toContainText('100 receipt scans a month');
  await pricing.scrollIntoViewIfNeeded();
  if (process.env.SHOTS) await pricing.screenshot({ path: `${process.env.SHOTS}/pricing-${test.info().project.name}.png` });
  await page.goto('/privacy');
  await expect(page.getByText('we don\'t keep the picture or PDF').first()).toBeVisible();
  await expect(page.getByText('reads the receipts, invoices and recipes you choose to have read')).toBeVisible();
});

/** The receipt photo as if it was dropped on, or pasted into, the page. */
const hand = async (page, type, names) => {
  const { readFile } = await import('node:fs/promises');
  const files = await Promise.all(names.map(async (name) => ({ name, data: (await readFile(FILES + name)).toString('base64') })));
  await page.evaluate(([event, list]) => {
    const transfer = new DataTransfer();
    for (const { name, data } of list) transfer.items.add(new File([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], name, { type: name.endsWith('.pdf') ? 'application/pdf' : 'image/png' }));
    const zone = document.querySelector('[data-testid=drop-zone]');
    if (event === 'paste') document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }));
    else for (const step of ['dragenter', 'dragover', 'drop']) zone.dispatchEvent(new DragEvent(step, { dataTransfer: transfer, bubbles: true, cancelable: true }));
  }, [type, files]);
};

test('laptop: a dropped file, a pasted screenshot, and a code for the phone', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/library/scan');
  await expect(page.getByTestId('receipt-picker')).toBeVisible();
  test.skip(await page.evaluate(() => !window.matchMedia('(pointer: fine)').matches), 'touch screens have the camera');
  await expect(page.getByText(/camera/i)).toHaveCount(1);
  await page.getByRole('button', { name: 'Use your phone’s camera instead' }).click();
  const address = await page.getByTestId('phone-code').getByRole('img').getAttribute('data-address');
  // Only the page's own address: no session, no email
  expect(address).toBe(`${new URL(page.url()).origin}/dashboard/library/scan`);
  await shot(page, 'scan-code');
  await hand(page, 'drop', ['receipt.png']);
  await expect(page.getByAltText('Receipt photo 1')).toBeVisible();
  await hand(page, 'paste', ['receipt.png']);
  await expect(page.getByAltText('Receipt photo 2')).toBeVisible();
  await page.getByRole('button', { name: 'Read this receipt' }).click();
  await expect(page.getByRole('heading', { name: 'Check your receipt' })).toBeVisible();
});
