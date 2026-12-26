// Labels and business details: My business with a logo, on quotes and labels; the states; round labels, start position, lot number; two nutrition columns.
import { readFile, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { BAKERY } from './fixtures.mjs';
import { db, isolate, refusals, signIn } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  await page.addInitScript(() => { window.localStorage.setItem('cmd_currency', 'USD'); window.print = () => {}; });
  user = `bu-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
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
const row = async () => (await db(user)).web_business[0];
const LOGO = await readFile(new URL('./files/logo.png', import.meta.url));
/** What the last print button would have put on paper. */
const catchPrint = (page) => page.evaluate(() => {
  window.printed = [];
  const create = document.createElement.bind(document);
  document.createElement = (name, ...rest) => {
    const element = create(name, ...rest);
    if (name === 'iframe') setTimeout(() => window.printed.push(element.srcdoc), 50);
    return element;
  };
});
const printed = (page) => page.evaluate(() => window.printed.at(-1));

test('My business: filled in from before, saved with a logo, and on a new quote', async ({ page }) => {
  await start(page, 'hobbyist', {
    web_label_settings: [{ user_id: user, business: 'Oak Bakery\n1 Oak Rd, Austin, TX 78701', home_kitchen: false, statement: null, state: null }],
    web_quote_settings: [{ user_id: user, business: { details: 'Oak Bakery\noak@mail.com', payment: 'Venmo @oak', terms: 'Pay before pickup.', tax: '', taxFees: false, deposit: '50', depositType: 'percent' }, last_number: 4 }],
  });
  await page.goto('/dashboard/business');
  await expect(page.getByText('We filled this in from your quotes and labels')).toBeVisible();
  await expect(page.getByLabel('Business name')).toHaveValue('Oak Bakery');
  await expect(page.getByLabel('Address', { exact: false }).first()).toHaveValue('1 Oak Rd, Austin, TX 78701');
  await expect(page.getByLabel('Email (optional)')).toHaveValue('oak@mail.com');
  await page.getByLabel('Phone (optional)').fill('512-555-0134');
  await page.getByLabel('Tax rate (optional)').fill('8.25');
  await page.getByLabel('Deposit to book').fill('30');
  await page.setInputFiles('input[type=file]', { name: 'logo.png', mimeType: 'image/png', buffer: LOGO });
  await expect(page.getByAltText('Your logo')).toBeVisible();
  await page.getByLabel('I sell food made in my home kitchen').check();
  await page.getByLabel('Your state').first().selectOption('TX');
  await expect(page.getByTestId('state-source')).toContainText('PRIVATE RESIDENCE');
  await expect(page.getByTestId('business-on-invoice')).toContainText('512-555-0134');
  await expect(page.getByTestId('business-on-label')).not.toContainText('512-555-0134');
  await shot(page, 'business');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved. New quotes')).toBeVisible();
  const saved = await row();
  expect(saved.profile).toMatchObject({ name: 'Oak Bakery', phone: '512-555-0134', tax: '8.25', deposit: '30', state: 'TX', homeKitchen: true, terms: 'Pay before pickup.' });
  expect(saved.logo).toMatch(/^data:image\/png;base64,/);

  // A new quote starts with it. Other words on that quote stay there
  await page.goto('/dashboard/quotes/edit?new=1');
  await expect(page.getByLabel('Name and contact details')).toHaveValue('Oak Bakery\n1 Oak Rd, Austin, TX 78701\n512-555-0134\noak@mail.com');
  await expect(page.getByLabel(/^Tax/)).toHaveValue('8.25');
  await expect(page.getByLabel(/^Deposit/).first()).toHaveValue('30');
  await page.getByLabel('Customer name').fill('Emily Carter');
  await page.getByRole('button', { name: '+ Add a custom item' }).click();
  await page.getByLabel('Item', { exact: true }).fill('Birthday cake');
  await page.getByLabel('Price each').fill('100');
  await page.getByLabel(/^Deposit/).first().fill('25');
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.getByText('See what your customer gets').click();
  const paper = page.frameLocator('iframe[title="What your customer gets"]');
  await expect(paper.locator('img.doc-logo')).toBeVisible();
  await expect(paper.getByText('oak@mail.com')).toBeVisible();
  await shot(page, 'business-quote');
  expect((await row()).profile.deposit).toBe('30');
  expect((await db(user)).web_quote_settings[0].business.deposit).toBe('50');
});

test('label: My business, a state without a set sentence, own words for one label, and back again', async ({ page }) => {
  await start(page, 'free', { web_business: [{ user_id: user, profile: { name: 'Oak Bakery', address: '1 Oak Rd, Austin, TX 78701', homeKitchen: true, state: 'TX', statement: '' }, logo: `data:image/png;base64,${LOGO.toString('base64')}` }] });
  await page.goto('/dashboard/dishes/label?id=cake');
  const business = page.getByLabel('Business name and address');
  await expect(business).toHaveValue('Oak Bakery\n1 Oak Rd, Austin, TX 78701');
  await expect(page.getByLabel('Your state')).toHaveValue('TX');
  await page.getByLabel('Your state').selectOption('PA');
  await expect(page.getByTestId('state-source')).toContainText('No sentence needed');
  await page.getByLabel('Your state').selectOption('NY');
  await expect(page.getByTestId('state-source')).toContainText('New York Department of Agriculture');
  await page.getByLabel('Your state').selectOption('UT');
  await expect(page.getByLabel(/^Utah says what this has to say/)).toHaveValue('Not for resale. Processed and prepared without state or local inspection.');
  await page.getByLabel('Add my logo').check();
  await business.fill('Oak at the market');
  await page.getByLabel('Net weight (food only)').fill('24');
  await page.getByLabel('Lot number (optional)').fill('1226-A');
  await page.getByLabel(/^I checked the allergens/).check();
  await shot(page, 'label-business');
  // A round label keeps the logo and the text inside the circle
  const sheet = page.getByLabel('Label sheet');
  const usual = await sheet.inputValue();
  await sheet.selectOption('round-2.5');
  await expect(page.getByTestId('label-preview').last().getByRole('presentation')).toBeVisible();
  await page.getByLabel(/^Front sticker/).check();
  await expect(page.getByText(/This text doesn’t fit/)).toHaveCount(0);
  const inside = () => page.getByTestId('label-preview').last().evaluate((box) => { const name = [...box.querySelectorAll('p')].find((line) => line.textContent === 'Butter cake'); const [a, b] = [box.getBoundingClientRect(), name.getBoundingClientRect()]; return b.top > a.top && b.bottom < a.bottom; });
  expect(await inside()).toBe(true);
  await shot(page, 'label-round-logo');
  await sheet.selectOption(usual);
  await page.getByRole('button', { name: 'Save label' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  const data = await db(user);
  expect(data.recipe_labels[0].label).toMatchObject({ business: 'Oak at the market', logo: true });
  expect(data.web_business[0].profile).toMatchObject({ name: 'Oak Bakery', state: 'UT' });
  expect(data.web_label_settings).toEqual([]);
  await page.getByRole('button', { name: 'Open My business' }).click();
  await expect(page.getByLabel('Business name')).toHaveValue('Oak Bakery');
  await page.getByRole('link', { name: '← Back' }).click();
  await expect(business).toHaveValue('Oak at the market');
});

test('label sheets: Avery numbers, a round front sticker, and a sheet that is partly used', async ({ page }) => {
  await start(page, 'free', { web_label_settings: [{ user_id: user, business: 'Oak Bakery\nAustin, TX', home_kitchen: false, statement: null, state: null }] });
  await page.goto('/dashboard/dishes/label?id=cake');
  await catchPrint(page);
  await page.getByLabel('Net weight (food only)').fill('24');
  await page.getByLabel(/^I checked the allergens/).check();
  const sheet = page.getByLabel('Label sheet');
  await sheet.selectOption({ label: '4 × 2 in, 10 per sheet (Avery 5163, 8163)' });
  await page.getByText('Some labels on the sheet already used?').click();
  await page.getByRole('button', { name: 'Start at label 4', exact: true }).click();
  await expect(page.getByLabel('Labels', { exact: true })).toHaveValue('7');
  await shot(page, 'label-start');
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  await expect.poll(() => printed(page)).toContain('class="sheet"><div></div><div></div><div></div><div class="label">');
  expect((await printed(page)).split('class="label"').length - 1).toBe(7);

  await sheet.selectOption('round-2.5');
  await expect(page.getByLabel('Labels', { exact: true })).toHaveValue('12');
  await shot(page, 'label-round-full');
  await page.getByLabel(/^Front sticker/).check();
  await expect(page.getByText('Put a second label with the ingredients')).toBeVisible();
  await shot(page, 'label-round-front');
  await page.getByRole('button', { name: 'Print or save as PDF' }).click();
  await expect.poll(() => printed(page)).toContain('border-radius:50%');
  expect(await printed(page)).not.toContain('Ingredients:');
  if (process.env.SHOTS) await writeFile(`${process.env.SHOTS}/round-print.html`, await printed(page));
});

test('public label maker: every state, lot number and round labels without an account', async ({ page }) => {
  await page.goto('/food-label-maker');
  await page.getByLabel('Add a home-kitchen (cottage food) statement').check();
  expect(await page.getByLabel('Your state').first().locator('option').count()).toBe(53);
  await page.getByLabel('Your state', { exact: false }).first().selectOption('CO');
  await expect(page.getByTestId('state-source')).toContainText('not intended for resale');
  await expect(page.getByRole('button', { name: /My business/ })).toHaveCount(0);
  await page.getByLabel('Lot number (optional)').fill('77');
  await expect(page.getByText('Lot 77').last()).toBeVisible();
  await page.getByLabel('Label sheet').selectOption('round-2.5');
  await shot(page, 'public-label-round');
});

test('nutrition label: a pack of 2.5 servings gets a second column', async ({ page }) => {
  await page.goto('/nutrition-label-maker');
  await page.getByText('Numbers I have', { exact: true }).click();
  await page.getByLabel('Weight of one serving').fill('52');
  await page.getByLabel('Servings in one pack').fill('2.5');
  await page.getByRole('button', { name: 'Add the second column' }).click();
  await expect(page.getByTestId('two-columns')).toHaveCount(0);
  await expect(page.getByLabel('Layout')).toHaveValue('dual');
  await expect(page.getByTestId('nutrition-label')).toContainText('Per container');
  await shot(page, 'nutrition-two-columns');
});
