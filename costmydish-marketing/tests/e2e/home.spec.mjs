// The homepage recipe box, and the top menu and footer by mouse, touch and keyboard. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { db, isolate, refusals, signIn } from './helpers.mjs';

let net;
let user;
let errors;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  errors = [];
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => { if (!window.localStorage.getItem('cmd_currency')) window.localStorage.setItem('cmd_currency', 'USD'); });
  user = `hm-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

const shot = async (page, name, fullPage = false) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage });
};
const events = (name) => net.events.filter((event) => event.event === name);
const box = (page) => page.locator('#calculator');
const row = (page, name) => page.getByTestId('price-row').filter({ hasText: name });
const cost = (page) => page.getByTestId('home-cost');
const phone = () => test.info().project.use.viewport.width < 1024;
const RECIPE = 'Banana bread\nMakes 10 slices\n250 g flour\n1/2 cup butter\n3 bananas\nSalt to taste';
async function read(page, text = RECIPE) {
  await page.goto('/');
  await box(page).getByLabel('Type a dish name, or a whole recipe').fill(text);
  await box(page).getByRole('button', { name: 'Fill in my recipe' }).click();
}

test('recipe box: asks for prices, shows the cost, saved into a new account', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Recipe costing software for home bakers, caterers and restaurants');
  await expect(box(page).getByRole('button', { name: 'Fill in my recipe' })).toBeDisabled();
  await read(page);
  await expect(box(page).getByRole('heading', { name: 'Now type what you paid' })).toBeFocused();
  await expect(box(page).getByLabel('Dish name')).toHaveValue('Banana bread');
  await expect(box(page).getByLabel('Yield', { exact: true })).toHaveValue('10');
  await expect(page.getByTestId('price-row')).toHaveCount(3);
  await expect(page.getByTestId('paste-unread')).toContainText('Salt to taste');
  // Nothing is invented: no price until one is typed
  for (const field of await box(page).getByRole('textbox', { name: /^You paid/ }).all()) await expect(field).toHaveValue('');
  await expect(cost(page)).toContainText('0 of 3 priced');
  await shot(page, 'home-box-empty');

  await row(page, 'Flour').getByLabel('You paid').fill('2');
  await row(page, 'Flour').getByLabel('For a pack of').fill('1');
  await row(page, 'Flour').getByRole('combobox', { name: /^Unit/ }).selectOption('kg');
  await expect(cost(page)).toContainText('1 of 3 priced');
  await expect(cost(page)).toContainText('$0.50 so far');
  await expect(cost(page)).not.toContainText('Cost per slice');
  // A cup of butter against a pack in grams is converted
  await row(page, 'Butter').getByLabel('You paid').fill('4');
  await row(page, 'Butter').getByLabel('For a pack of').fill('454');
  await row(page, 'Butter').getByRole('combobox', { name: /^Unit/ }).selectOption('g');
  await row(page, 'Banana').getByLabel('You paid').fill('1,50');
  await expect(row(page, 'Banana')).toContainText(/comma|decimal|dot/i);
  await row(page, 'Banana').getByLabel('You paid').fill('1.50');
  await row(page, 'Banana').getByLabel('For a pack of').fill('6');
  await expect(cost(page)).toContainText('Cost per slice');
  await expect(cost(page)).toContainText('Price at 30% food cost');
  const shown = await cost(page).innerText();
  await shot(page, 'home-box-done');

  await box(page).getByRole('link', { name: 'Save this free' }).click();
  await expect(page).toHaveURL(/\/signup/);
  await expect(page.getByText(/Banana bread \(3 ingredients/)).toBeVisible();
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.locator('#password').fill('test-only-1');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page).toHaveURL(/\/dashboard\/calculate/);
  await expect(page.getByLabel('Dish name')).toHaveValue('Banana bread');
  await expect(page.getByTestId('ingredient-row')).toHaveCount(3);
  await page.locator('#calculator-result').getByRole('button', { name: 'Save dish', exact: true }).click();
  await expect(page.getByTestId('saved-notice')).toBeVisible();
  const perSlice = shown.match(/Cost per slice\s+(\$[\d.]+)/)[1];
  await expect(page.getByText(perSlice).first()).toBeVisible();
  const data = await db(user);
  expect(data.recipes).toHaveLength(1);
  expect(data.recipe_ingredients).toHaveLength(3);
  await expect.poll(() => events('home_recipe_read').map((event) => event.properties.ingredient_count)).toEqual([3]);
  expect(JSON.stringify(events('home_recipe_read').map((event) => ({ ...event.properties, $current_url: '' })))).not.toMatch(/banana/i);
});

test('recipe box: the example, another currency, start again, unreadable text', async ({ page }) => {
  await page.goto('/');
  await box(page).getByRole('button', { name: 'Try an example' }).click();
  await expect(box(page)).toContainText('This is an example with example prices');
  await expect(cost(page)).toContainText('Cost per piece');
  await shot(page, 'home-box-example');
  await box(page).getByLabel('Currency').selectOption('GBP');
  await expect(cost(page)).toContainText('£');
  await box(page).getByRole('button', { name: /^Remove/ }).first().click();
  await box(page).getByRole('button', { name: 'Paste my own recipe' }).click();
  await expect(box(page).getByLabel('Type a dish name, or a whole recipe')).toBeVisible();
  await read(page, '???');
  await expect(box(page).getByRole('heading', { name: 'We found no ingredients' })).toBeVisible();
  await box(page).getByRole('button', { name: 'Start again' }).click();
  // What was typed is still there
  await expect(box(page).getByLabel('Type a dish name, or a whole recipe')).toHaveValue('???');
});

test('recipe box: only a dish name opens an empty list to type into', async ({ page }) => {
  await read(page, 'Carrot cake');
  await expect(box(page).getByRole('heading', { name: 'What goes in Carrot cake?' })).toBeFocused();
  await box(page).getByLabel('Add the first ingredient').fill('200 g flour');
  await box(page).getByRole('button', { name: 'Add', exact: true }).click();
  await expect(row(page, 'Flour')).toContainText('uses 200');
  await expect(box(page).getByLabel('Dish name')).toHaveValue('Carrot cake');
  await box(page).getByLabel('Add an ingredient').fill('3 carrots');
  await box(page).getByLabel('Add an ingredient').press('Enter');
  await expect(page.getByTestId('price-row')).toHaveCount(2);
  for (const field of await box(page).getByRole('textbox', { name: /^You paid/ }).all()) await expect(field).toHaveValue('');
  await shot(page, 'home-box-name');
});

for (const [link, path] of [['calories per serving', '/recipe-nutrition-calculator'], ['nutrition label', '/nutrition-label-maker']]) {
  test(`recipe box: takes the recipe to ${path}`, async ({ page }) => {
    await read(page);
    await box(page).getByRole('link', { name: link }).click();
    await expect(page).toHaveURL(new RegExp(path));
    await expect(page.getByLabel('Ingredients, one per line')).toHaveValue(/250 g flour[\s\S]*3 bananas?/i);
    await expect(page.getByLabel('Recipe name')).toHaveValue('Banana bread');
  });
}

test('menu: opens, closes and keeps the keyboard in place', async ({ page }) => {
  await page.goto('/markup-calculator');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const menu = page.getByRole('button', { name: 'Menu' });
  if (phone()) {
    await expect(nav).toBeHidden();
    await menu.focus();
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
  }
  const tools = nav.getByRole('button', { name: 'Tools' });
  await tools.focus();
  await page.keyboard.press('Enter');
  await expect(tools).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('link', { name: 'Food cost calculator' })).toBeVisible();
  await shot(page, 'menu-tools');
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link', { name: 'Food cost calculator' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(tools).toBeFocused();
  await expect(nav.getByRole('link', { name: 'Food cost calculator' })).toBeHidden();

  const guides = nav.getByRole('button', { name: 'Guides' });
  if (phone()) await guides.tap(); else await guides.click();
  await expect(nav.getByRole('link', { name: 'How to start a food truck' })).toBeVisible();
  await expect(tools).toHaveAttribute('aria-expanded', 'false');
  await shot(page, 'menu-guides');
  // A click outside closes everything
  // On a phone the panel fills the screen, so the menu button closes it
  if (phone()) await menu.tap(); else await page.mouse.click(5, page.viewportSize().height - 5);
  await expect(nav.getByRole('link', { name: 'How to start a food truck' })).toBeHidden();
  if (phone()) {
    await expect(nav).toBeHidden();
    await menu.tap();
    await expect(nav.getByRole('link', { name: 'Sign in' })).toBeVisible();
  }
  await nav.getByRole('button', { name: 'Templates' }).click();
  await nav.getByRole('link', { name: 'Bakery order form and invoice' }).click();
  await expect(page).toHaveURL(/\/bakery-order-form/);
  await expect(nav.getByRole('link', { name: 'Bakery order form and invoice' })).toBeHidden();
  if (phone()) await menu.tap();
  await nav.getByRole('link', { name: 'Features' }).click();
  await expect(page).toHaveURL(/\/#features/);
  await expect(page.getByRole('heading', { name: 'A food cost app that remembers your recipes' })).toBeInViewport();
});

test('menu: signed-in visitors see Dashboard; the dashboard has a small app link', async ({ page }) => {
  await signIn(page, user);
  await page.goto('/');
  await expect(page.locator('header').getByRole('link', { name: 'Dashboard' }).filter({ visible: true })).toHaveCount(1);
  await expect(page.locator('header').getByRole('link', { name: 'Start free' }).filter({ visible: true })).toHaveCount(0);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading').first()).toBeVisible();
  if (phone()) await page.getByRole('button', { name: /account|menu/i }).first().click();
  const app = page.getByText('Get the phone app').filter({ visible: true });
  await expect(app).toHaveAttribute('href', '/get?c=dashboard-menu');
  await shot(page, 'dashboard-app-link');
  // /get sends a computer to the site's own download line
  const get = await page.request.get('/get?c=dashboard-menu', { maxRedirects: 0 });
  expect(get.status()).toBeGreaterThanOrEqual(302);
  expect(get.headers().location).toMatch(/#download|apps\.apple|play\.google/);
});
