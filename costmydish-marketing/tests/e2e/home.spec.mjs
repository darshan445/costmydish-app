// The homepage calculator, and the top menu and footer by mouse, touch and keyboard. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { addIngredient, cards, db, dishBasics, fillCard, isolate, refusals, signIn, viewSaved } from './helpers.mjs';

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
const box = (page) => page.locator('#calculator');
const phone = () => test.info().project.use.viewport.width < 1024;

test('homepage calculator: the example, own recipe, saved into a new account', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Recipe costing software for home bakers, caterers and restaurants');
  await expect(page.locator('#calculator-result').getByText('Suggested per piece')).toBeVisible();
  await shot(page, 'home', true);
  // On a busy machine the first tap can land before the page is ready to listen
  await expect(async () => {
    await box(page).getByRole('button', { name: 'Clear and start my own' }).click();
    await expect(page.getByLabel('What are you making?')).toHaveValue('', { timeout: 1500 });
  }).toPass();
  await dishBasics(page, 'Banana bread', '10', 'slice');
  await fillCard(cards(page).first(), { name: 'Flour', price: '2', size: '1', unit: 'kg', use: '250', useUnit: 'g' });
  await addIngredient(page, { name: 'Bananas', price: '1,50', size: '6', unit: 'each', use: '3', useUnit: 'each' });
  await expect(page.getByTestId('prices')).toContainText(/comma/i);
  await fillCard(cards(page).last(), { price: '1.50' });
  // 0.50 + 0.75 = 1.25, ten slices
  await expect(page.locator('#calculator-result')).toContainText('$1.25');
  await expect(page.locator('#calculator-result')).toContainText('$0.13');
  await box(page).getByRole('link', { name: 'Save this free' }).click();
  await expect(page).toHaveURL(/\/signup/);
  await expect(page.getByText(/Banana bread \(2 ingredients/)).toBeVisible();
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.locator('#password').fill('test-only-1');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page).toHaveURL(/\/dashboard\/calculate/);
  await expect(page.getByLabel('What are you making?')).toHaveValue('Banana bread');
  await expect(cards(page)).toHaveCount(2);
  await page.locator('#calculator-result').getByRole('button', { name: 'Save recipe', exact: true }).click();
  await viewSaved(page);
  await expect(page.getByText('$0.13').first()).toBeVisible();
  const data = await db(user);
  expect([data.recipes.length, data.recipe_ingredients.length]).toEqual([1, 2]);
});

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
