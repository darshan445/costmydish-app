// The dish form (new and edit), and packaging, labour and overhead on the saved dish.
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { LIBRARY, OLD_DISH, addIngredient, cards, db, dishBasics, fillCard, isolate, refusals, saveExtras, savedNote, signIn, viewSaved } from './helpers.mjs';

let net;
let user;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  await page.addInitScript(() => { if (!window.localStorage.getItem('cmd_currency')) window.localStorage.setItem('cmd_currency', 'USD'); });
  user = `df-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside, 'requests to other hosts').toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 'sideways scrolling').toBeLessThanOrEqual(0);
});

const events = (name) => net.events.filter((event) => event.event === name);
const result = (page) => page.locator('#calculator-result');
const save = (page, name = 'Save recipe') => result(page).getByRole('button', { name, exact: true });
const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};
async function openNew(page, data = { ingredients: structuredClone(LIBRARY) }) {
  await signIn(page, user, data);
  await page.goto('/dashboard/calculate');
  await expect(page.getByLabel('What are you making?')).toBeVisible();
}
const BUSINESS = () => ({ profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'business' }] });
const SUGAR = { name: 'Sugar', price: '2', size: '1', unit: 'kg', use: '100', useUnit: 'g' };

test('new recipe: only the form, a Library ingredient, a new one, saved and opened', async ({ page }) => {
  await openNew(page);
  await shot(page, 'new-dish-empty');
  await expect(page.locator('input[type=file]')).toHaveCount(0);
  // The steps wait, folded
  await expect(page.getByLabel('Steps, one per line')).toBeHidden();
  await dishBasics(page, 'Butter cookies', '20');
  await page.getByRole('button', { name: '+ Add ingredient' }).click();
  await cards(page).last().getByLabel('Name', { exact: true }).fill('but');
  await page.getByRole('option', { name: /Butter/ }).click();
  await expect(cards(page).last()).toContainText('✓ Saved price · $8.00 for 1 kg');
  // The Library has the price, so nothing is asked
  await expect(page.getByTestId('prices')).toHaveCount(0);
  await fillCard(cards(page).last(), { use: '250', useUnit: 'g' });
  await expect(cards(page).last()).toContainText('Saved price');
  await addIngredient(page, SUGAR);
  await expect(cards(page).last()).toContainText('$2.00 for 1 kg');
  await expect(page.getByTestId('prices')).toContainText('✓ Every price is in');
  // 2.00 + 0.20
  await expect(result(page)).toContainText('$2.20');
  await shot(page, 'new-dish-filled');
  await save(page).click();
  await expect(savedNote(page)).toContainText('Saved “Butter cookies”');
  await shot(page, 'new-dish-saved');
  await viewSaved(page);
  await expect(page.getByRole('heading', { name: 'Butter cookies' })).toBeVisible();
  await expect(page.getByText('$2.20').first()).toBeVisible();
  const data = await db(user);
  expect(data.recipe_ingredients.map(({ quantity, unit }) => [quantity, unit])).toEqual([[250, 'g'], [100, 'g']]);
  expect(data.ingredients).toHaveLength(4);
});

test('an unfinished ingredient is left out of an early save, and it says so', async ({ page }) => {
  await openNew(page);
  await dishBasics(page, 'Early cake', '8');
  await addIngredient(page, SUGAR);
  await addIngredient(page, { name: 'Vanilla' });
  await expect(result(page)).toContainText('1 unfinished ingredient isn’t costed yet');
  await save(page).click();
  await expect(savedNote(page)).toBeVisible();
  expect((await db(user)).recipe_ingredients).toHaveLength(1);
});

test('suggest ingredients: names to pick from, no prices', async ({ page }) => {
  await openNew(page);
  await page.getByLabel('What are you making?').fill('Cookies');
  await page.getByRole('button', { name: 'Suggest ingredients' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toContainText('Vanilla extract');
  await dialog.getByRole('button', { name: /^Add/ }).click();
  await expect(cards(page).first()).toBeVisible();
  const vanilla = cards(page).filter({ has: page.getByRole('button', { name: 'Remove Vanilla extract' }) });
  await expect(vanilla).toContainText('Add its price below');
  await expect(page.getByRole('group', { name: 'Price of Vanilla extract' }).getByLabel('Price paid')).toHaveValue('');
});

test('autosave: the unsaved recipe comes back after a reload', async ({ page }) => {
  await openNew(page);
  await dishBasics(page, 'Draft pie', '6');
  await addIngredient(page, SUGAR);
  await expect(page.getByText('Draft saved')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Welcome back')).toContainText('Draft pie');
  await expect(cards(page)).toHaveCount(1);
  await page.getByRole('button', { name: 'Start a blank recipe instead' }).click();
  await expect(cards(page)).toHaveCount(0);
});

test('calculator to sign-up: the recipe is brought over and saves', async ({ page }) => {
  await page.goto('/recipe-cost-calculator');
  await expect(async () => {
    await page.getByLabel('What are you making?').fill('Handoff cookies');
    await expect(result(page)).toContainText('Handoff cookies', { ignoreCase: true, timeout: 1500 });
  }).toPass();
  await shot(page, 'public-calculator');
  await page.getByRole('link', { name: 'Save this free' }).click();
  await page.getByLabel('Your name').fill('Test Cook');
  await page.getByLabel('Email').fill(`${user}@example.test`);
  await page.getByLabel('Password', { exact: true }).fill('test-only-123');
  await page.getByRole('button', { name: 'Create free account' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Handoff cookies', { timeout: 20_000 });
  await save(page).click();
  await expect(savedNote(page)).toBeVisible();
  expect((await db(user.toLowerCase())).recipes).toHaveLength(1);
});

test('free plan: a fourth recipe is stopped, nothing typed is lost', async ({ page }) => {
  const three = ['a', 'b', 'c'].map((id) => ({ ...OLD_DISH.recipes[0], id }));
  await openNew(page, { ingredients: structuredClone(LIBRARY), recipes: three });
  await dishBasics(page, 'Fourth', '4');
  await addIngredient(page, SUGAR);
  await save(page).click();
  await expect(result(page).getByRole('alert')).toContainText('You have reached the 3 recipes included in the Free plan.');
  await shot(page, 'dish-limit');
  await result(page).getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('What are you making?')).toHaveValue('Fourth');
  expect((await db(user)).recipes).toHaveLength(3);
});

test('edit: a changed Library price is asked about, keep editing goes on', async ({ page }) => {
  await signIn(page, user, structuredClone(OLD_DISH));
  await page.goto('/dashboard/dishes/edit?id=old-dish');
  await fillCard(cards(page).first(), { price: '14' });
  await shot(page, 'edit-dish');
  await save(page, 'Save changes').click();
  await expect(result(page)).toContainText('You have a saved price for these');
  await result(page).getByRole('checkbox').check();
  await result(page).getByRole('button', { name: 'Save recipe', exact: true }).click();
  await expect(savedNote(page)).toContainText('Saved changes to “House burger”');
  expect((await db(user)).ingredients[0].purchase_price).toBe(14);
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(save(page, 'Save changes')).toBeEnabled();
});

// ---- Packaging, labour and overhead, on the saved dish ----

const extras = { what: 'Burger box', cost: '0.50', minutes: '22', rate: '15' };
const fullCost = (page) => page.getByTestId('full-cost');
async function downloadCsv(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Cost sheet CSV' }).click()]);
  return readFile(await download.path(), 'utf8');
}

test('extra costs: added, changed and removed on the saved recipe; food cost % stays the same', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), ...BUSINESS() });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await expect(page.getByText('30.0%').first()).toBeVisible();
  await expect(fullCost(page)).toBeHidden();
  expect(await downloadCsv(page)).not.toContain('FULL COST');

  await page.getByRole('button', { name: 'Add these costs' }).click();
  const form = page.getByTestId('extra-costs-form');
  await form.getByLabel('Cost each').fill('1,5');
  await expect(form.getByRole('button', { name: 'Save these costs' })).toBeDisabled();
  await shot(page, 'extra-costs-form');
  await form.getByRole('button', { name: 'Cancel' }).click();
  expect((await db(user)).recipe_extra_costs).toEqual([]);

  // 4.20 + 0.50 + 22 min at $15 (5.50) = 10.20, sold at 14
  await saveExtras(page, extras);
  await expect(fullCost(page)).toContainText('$10.20');
  await expect(fullCost(page)).toContainText('$3.80');
  await expect(fullCost(page)).toContainText('website only');
  await expect(page.getByText('30.0%').first()).toBeVisible();
  await shot(page, 'extra-costs-saved');
  const csv = await downloadCsv(page);
  expect(csv).toContain('FULL COST,$10.20,$10.20');
  await expect.poll(() => events('extra_costs_saved').length).toBe(1);
  expect(JSON.stringify(events('extra_costs_saved')[0].properties)).not.toMatch(/burger/i);

  // Still there after a reload, and an edit of the dish keeps them
  await page.goto('/dashboard/dishes/edit?id=old-dish');
  await page.getByLabel('What are you making?').fill('House burger XL');
  await save(page, 'Save changes').click();
  await viewSaved(page);
  await expect(fullCost(page)).toContainText('$10.20');
  await page.getByRole('button', { name: 'Change them' }).click();
  await expect(form.getByLabel('What')).toHaveValue('Burger box');
  await form.getByRole('button', { name: /^Remove packaging/ }).click();
  await form.getByLabel('Minutes per batch').fill('');
  await form.getByRole('button', { name: 'Save these costs' }).click();
  await expect(page.getByRole('button', { name: 'Add these costs' })).toBeVisible();

  // The hourly pay is remembered for the next dish
  await page.getByRole('button', { name: 'Add these costs' }).click();
  await expect(form.getByLabel('Pay per hour')).toHaveValue('15');
});

test('PDF sheet includes the full cost', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), ...BUSINESS() });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await saveExtras(page, extras);
  await expect(fullCost(page)).toBeVisible();
  // Keep what is sent to the print window
  await page.evaluate(() => {
    window.printed = '';
    new MutationObserver((changes) => changes.forEach((change) => change.addedNodes.forEach((node) => {
      if (node.tagName !== 'IFRAME') return;
      const read = () => { window.printed = node.srcdoc || node.contentDocument?.documentElement.outerHTML || window.printed; };
      read();
      node.addEventListener('load', read);
    }))).observe(document.body, { childList: true, subtree: true });
  });
  await page.getByRole('button', { name: 'Cost sheet PDF' }).click();
  await expect.poll(() => page.evaluate(() => window.printed)).toContain('Full cost and real profit');
  expect(await page.evaluate(() => window.printed)).toContain('$3.80');
});

test('extra costs fail to save: it says so, keeps what was typed, and trying again works', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), fails: [{ name: 'recipe_extra_costs', method: 'POST', times: 1 }] });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await saveExtras(page, extras);
  const form = page.getByTestId('extra-costs-form');
  await expect(form.getByRole('alert')).toContainText('Couldn’t save these costs');
  await expect(form.getByLabel('What')).toHaveValue('Burger box');
  await form.getByRole('button', { name: 'Save these costs' }).click();
  await expect(fullCost(page)).toContainText('$10.20');
  expect((await db(user)).recipe_extra_costs).toHaveLength(1);
});

test('extra costs fail to load: the recipe still opens, they can’t be overwritten, and an edit keeps them', async ({ page }) => {
  await signIn(page, user, { ...structuredClone(OLD_DISH), fails: [{ name: 'recipe_extra_costs', method: 'GET', times: 20 }] });
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await expect(page.getByText('Couldn’t load the packaging')).toBeVisible();
  await expect(page.getByRole('button', { name: /Add these costs|Change them/ })).toHaveCount(0);
  await page.goto('/dashboard/dishes/edit?id=old-dish');
  await page.getByLabel('What are you making?').fill('House burger XL');
  await save(page, 'Save changes').click();
  await expect(savedNote(page)).toBeVisible();
  expect((await db(user)).calls.filter((call) => /^(POST|PATCH|DELETE) recipe_extra_costs/.test(call))).toEqual([]);
});

test('packaging that is already an ingredient gets a note', async ({ page }) => {
  const data = structuredClone(OLD_DISH);
  data.ingredients[1].name = 'Cake box';
  await signIn(page, user, data);
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await page.getByRole('button', { name: 'Add these costs' }).click();
  await expect(page.getByTestId('extra-costs-form')).toContainText('already in your ingredients');
});

test('a recipe with an ingredient deleted from the Library doesn’t look cheaper than it is', async ({ page }) => {
  const data = structuredClone(OLD_DISH);
  data.recipe_ingredients[1].ingredient_id = 'gone';
  await signIn(page, user, data);
  await page.goto('/dashboard/dishes');
  await expect(page.getByText('1 without a cost').first()).toBeVisible();
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await expect(page.getByText('Cost so far').first()).toBeVisible();
});

test('delete a recipe', async ({ page }) => {
  await signIn(page, user, structuredClone(OLD_DISH));
  await page.goto('/dashboard/dishes/view?id=old-dish');
  await page.getByRole('button', { name: /^Delete/ }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /Delete/ }).click();
  await expect(page).toHaveURL(/\/dashboard\/dishes$/);
  const data = await db(user);
  expect(data.recipes.filter((recipe) => !recipe.is_archived)).toHaveLength(0);
});
