// A recipe inside another recipe, and packaging saved once: a US baker's buttercream in her vanilla cake.
// Expected numbers were worked out outside the app. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, addIngredient, cards, db, dishBasics, isolate, refusals, savedNote, signIn, viewSaved } from './helpers.mjs';

let user;
let net;
let crashes;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  crashes = [];
  page.on('pageerror', (error) => crashes.push(error.message));
  user = `in-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(crashes).toEqual([]);
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name, info) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${info.project.name}.png`, fullPage: true }) : null);

const ing = (id, name, price, size, unit) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: 0 });
const recipe = (id, name) => ({ id, name, category: 'dessert', target_food_cost_percent: 30, is_archived: false, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' });
const line = (id, recipeId, ingredientId, quantity, unit) => ({ id, recipe_id: recipeId, ingredient_id: ingredientId, quantity, unit });
const format = (id, recipeId, quantity, price, unit) => ({ id, recipe_id: recipeId, name: 'main', unit_quantity: quantity, selling_price: price, is_default: true, selling_unit_id: `unit-${unit}`, created_at: '2026-12-01T00:00:00Z' });
/** Buttercream: 227 g butter ($1.85) and 480 g powdered sugar ($1.48) = $3.33 for 707 g (24.9 oz). */
const KITCHEN = () => ({
  user_settings: [{ currency: 'USD', default_food_cost_percent: 30, unit_system: 'imperial' }],
  profiles: [{ full_name: 'Sarah', subscription_tier: 'business' }],
  ingredients: [ing('butter', 'Unsalted butter', 14.8, 4, 'lb'), ing('sugar', 'Powdered sugar', 2.79, 2, 'lb'), ing('flour', 'All-purpose flour', 18.99, 25, 'lb'), ing('eggs', 'Eggs', 7.98, 24, 'piece')],
  recipes: [recipe('buttercream', 'Vanilla buttercream')],
  recipe_ingredients: [line('b1', 'buttercream', 'butter', 227, 'g'), line('b2', 'buttercream', 'sugar', 480, 'g')],
  recipe_selling_formats: [format('bf', 'buttercream', 1, 12, 'whole')],
});
const kitchen = () => { const data = KITCHEN(); data.user_settings[0].user_id = user; data.profiles[0].id = user; return data; };
/** The same kitchen with a cake that uses half a batch already. */
const withCake = () => {
  const data = kitchen();
  data.ingredients.push(ing('bc', 'Vanilla buttercream', 3.3279, 24.9, 'oz'));
  data.recipes.push(recipe('cake', 'Vanilla cake'));
  data.recipe_ingredients.push(line('c1', 'cake', 'flour', 360, 'g'), line('c2', 'cake', 'eggs', 3, 'piece'), line('c3', 'cake', 'bc', 12.45, 'oz'));
  data.recipe_selling_formats.push(format('cf', 'cake', 1, 12, 'whole'));
  data.web_made_ingredients = [{ ingredient_id: 'bc', recipe_id: 'buttercream', user_id: user, makes_quantity: 24.9, makes_unit: 'oz', base_grams: 707, base_makes: 1 }];
  return data;
};

test('buttercream goes into a new cake, and its price follows', async ({ page }, info) => {
  await signIn(page, user, kitchen());
  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'Vanilla cake', '1', 'whole');
  await addIngredient(page, { name: 'All-purpose flour' });
  await cards(page).last().getByRole('button', { name: 'Use Library price' }).click().catch(() => {});
  await cards(page).last().getByLabel('Purchased cost').fill('18.99');
  await cards(page).last().getByLabel('Purchased quantity').fill('25');
  await cards(page).last().getByLabel('Used quantity').fill('3');
  await cards(page).last().getByRole('combobox', { name: 'Used unit' }).selectOption('cup');

  await page.getByRole('button', { name: '+ Use one of my recipes' }).click();
  const list = page.getByRole('dialog', { name: 'Use one of my recipes' });
  await expect(list.getByRole('button', { name: /Vanilla buttercream/ })).toContainText('$3.33 a batch');
  await list.getByRole('button', { name: /Vanilla buttercream/ }).click();
  const card = page.getByTestId('recipe-card');
  await expect(card.getByLabel('Batch amount')).toHaveValue('24.9');
  await expect(card).toContainText('What its ingredients weigh.');
  await card.getByRole('button', { name: 'Use a whole batch' }).click();
  await expect(card).toContainText('$3.33');
  // Cups need to know how many a batch makes
  await card.getByLabel('Used unit').selectOption('cup');
  await expect(card).toContainText('enter how many cups one batch makes');
  await card.getByLabel('Batch unit').selectOption('cup');
  await card.getByLabel('Batch amount').fill('3');
  await card.getByLabel('Used quantity').fill('1 1/2');
  await expect(card).toContainText('$1.66');
  await shot(page, 'recipe-card', info);
  // Kept in the draft
  await expect(page.getByText('✓ Draft saved')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('recipe-card').getByLabel('Used quantity')).toHaveValue('1 1/2');

  await page.getByRole('button', { name: 'Save dish' }).click();
  await expect(savedNote(page)).toBeVisible();
  let data = await db(user);
  const made = data.ingredients.find((entry) => entry.name === 'Vanilla buttercream');
  expect(made).toMatchObject({ purchase_price: 3.3279, purchase_quantity: 3, purchase_unit: 'cup' });
  expect(data.web_made_ingredients).toHaveLength(1);
  expect(data.web_made_ingredients[0]).toMatchObject({ recipe_id: 'buttercream', makes_quantity: 3, makes_unit: 'cup' });

  await viewSaved(page);
  // 3 cups of flour are 360 g: $0.60 · half a batch $1.66
  await expect(page.getByTestId('cost-summary')).toContainText('$2.27');
  await expect(page.getByRole('link', { name: 'Vanilla buttercream' })).toBeVisible();
  await shot(page, 'cake', info);
  await page.getByRole('link', { name: 'Vanilla buttercream' }).click();
  await expect(page.getByTestId('used-in')).toContainText('Used in Vanilla cake');

  // Dearer butter: $19.49 for 4 lb. The buttercream costs 227 / 1814.368 × 4.69 = $0.5868 more, the cake half of that
  await page.goto('/dashboard/library');
  await expect(page.getByRole('button', { name: /Vanilla buttercream/ }).first()).toContainText('your recipe · in 1 dish');
  await page.getByRole('button', { name: /^Unsalted butter/ }).click();
  await page.getByRole('dialog').getByLabel('Price paid').fill('19.49');
  await page.getByRole('button', { name: 'Save changes' }).click();
  const cake = page.getByTestId('impact-dish').filter({ hasText: 'Vanilla cake' });
  await expect(cake).toContainText('Ingredients $2.27 → $2.56');
  await expect(page.getByRole('button', { name: /Vanilla buttercream \$/ }).first()).toContainText('$3.91 per 3 cup');
  data = await db(user);
  expect(data.ingredients.find((entry) => entry.id === made.id).purchase_price).toBe(3.9147);
  await shot(page, 'library', info);
});

test('typing the name offers the recipe too, and a dish is never inside itself', async ({ page }) => {
  await signIn(page, user, withCake());
  await page.goto('/dashboard/dishes/edit?id=cake');
  await expect(page.getByTestId('recipe-card').getByLabel('Used quantity')).toHaveValue('12.45');
  await page.getByTestId('recipe-card').getByLabel('Used quantity').fill('24.9');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(savedNote(page)).toBeVisible();
  const data = await db(user);
  expect(data.recipe_ingredients.find((entry) => entry.recipe_id === 'cake' && entry.ingredient_id === 'bc').quantity).toBe(24.9);
  expect(data.ingredients).toHaveLength(5);

  await page.goto('/dashboard/dishes/edit?id=buttercream');
  await page.getByRole('button', { name: '+ Add ingredient' }).click();
  await expect(page.getByRole('button', { name: '+ Use one of my recipes' })).toHaveCount(0);
  await cards(page).last().getByLabel('Name', { exact: true }).fill('vanilla');
  await expect(page.getByRole('option', { name: /Vanilla cake/ })).toHaveCount(0);
  await cards(page).last().getByRole('button', { name: /^Remove/ }).click();
  // Twice the recipe: a batch gives twice as much, so the cake stays the same
  await cards(page).nth(0).getByLabel('Used quantity').fill('454');
  await cards(page).nth(1).getByLabel('Used quantity').fill('960');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByTestId('used-in-note')).toContainText('Also used in Vanilla cake. Its cost is updated too.');
  await page.goto('/dashboard/dishes/view?id=cake');
  // flour 0.6029 + eggs 0.9975 + 24.9 oz of buttercream 3.3279
  await expect(page.getByTestId('cost-summary')).toContainText('$4.93');

  await page.goto('/dashboard/calculate');
  await page.getByRole('button', { name: '+ Add ingredient' }).click();
  await cards(page).last().getByLabel('Name', { exact: true }).fill('butterc');
  await expect(page.getByText('Your recipes', { exact: true })).toBeVisible();
  await page.getByRole('option', { name: /Vanilla buttercream/ }).click();
  await expect(page.getByTestId('recipe-card')).toContainText('Your recipe · $6.66 a batch');
});

test('the label, the batch and the inventory know what is in the buttercream', async ({ page }, info) => {
  const data = withCake();
  data.ingredient_stock = [{ ingredient_id: 'butter', user_id: user, quantity: 2, unit: 'lb', low_level: null, counted_at: '2026-12-20T00:00:00Z' }];
  await signIn(page, user, data);
  await page.goto('/dashboard/dishes/label?id=cake');
  await expect(page.getByRole('button', { name: 'Change Powdered sugar' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Milk in Unsalted butter' })).toBeChecked();
  // 360 g flour, 240 g sugar, 3 eggs, 113.5 g butter
  await expect(page.getByText('Ingredients: All-purpose flour, Powdered sugar, Eggs, Unsalted butter').first()).toBeAttached();
  await expect(page.getByText('Contains: Milk, Egg, Wheat').first()).toBeAttached();
  await expect(page.getByText('Vanilla buttercream')).toHaveCount(0);
  await shot(page, 'label', info);

  await page.goto('/dashboard/dishes/batch?dishes=cake:2');
  const first = page.getByTestId('inner-batch');
  await expect(first).toContainText('Vanilla buttercream: 24⅞ oz');
  await expect(first).toContainText('For Vanilla cake. That is 1 × the recipe.');
  await expect(first).toContainText('227 g');
  const list = page.getByTestId('shopping-list');
  await expect(list).toContainText('Powdered sugar');
  await expect(list).not.toContainText('Vanilla buttercream');
  await shot(page, 'batch', info);

  await page.goto('/dashboard/stock');
  await expect(page.getByText('Unsalted butter').first()).toBeVisible();
  await expect(page.getByText('Vanilla buttercream')).toHaveCount(0);
});

test('deleting the buttercream keeps the cake’s cost and says what is lost', async ({ page }) => {
  await signIn(page, user, withCake());
  await page.goto('/dashboard/dishes/view?id=buttercream');
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('It’s used in “Vanilla cake”');
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await page.waitForURL('**/dashboard/dishes');
  await page.goto('/dashboard/dishes/view?id=cake');
  await expect(page.getByTestId('cost-summary')).toContainText('$3.26');
});

test('a cake box is saved once, and a new price reaches every dish', async ({ page }, info) => {
  await signIn(page, user, withCake());
  await page.goto('/dashboard/library?tab=packaging');
  await page.getByTestId('packaging').getByRole('button', { name: 'Add packaging' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Cake box');
  await dialog.getByLabel('Price paid').fill('24');
  await dialog.getByLabel('How many in the pack').fill('50');
  await expect(dialog).toContainText('One costs $0.48.');
  await dialog.getByRole('button', { name: 'Add packaging' }).click();
  await expect(page.getByTestId('packaging')).toContainText('$0.48 each · $24.00 for 50');

  await page.goto('/dashboard/dishes/view?id=cake');
  await page.getByRole('button', { name: 'Add these costs' }).click();
  const form = page.getByTestId('extra-costs-form');
  await form.getByLabel('What').fill('cake');
  await page.getByRole('option', { name: /Cake box/ }).click();
  await expect(form.getByLabel('Cost each')).toHaveValue('0.48');
  await expect(form).toContainText('✓ From your packaging');
  await form.getByRole('button', { name: '+ Add more packaging' }).click();
  await form.getByLabel('What').last().fill('Ribbon');
  await form.getByLabel('Cost each').last().fill('0.10');
  await expect(form).toContainText('New: we’ll keep it');
  await shot(page, 'packaging-form', info);
  await form.getByRole('button', { name: 'Save these costs' }).click();
  await expect(page.getByTestId('full-cost')).toContainText('Cake box');

  // The buttercream is sold in the same box, at its own cost
  await page.goto('/dashboard/dishes/view?id=buttercream');
  await page.getByRole('button', { name: 'Add these costs' }).click();
  await form.getByLabel('What').fill('Cake box');
  await form.getByLabel('What').press('Escape');
  await form.getByLabel('Cost each').fill('0.70');
  await expect(form).toContainText('You saved it at $0.48. Only this dish uses your new cost.');
  await form.getByRole('button', { name: 'Save these costs' }).click();
  await expect(page.getByTestId('full-cost')).toContainText('$0.70');

  await page.goto('/dashboard/library?tab=packaging');
  await expect(page.getByTestId('packaging')).toContainText('Ribbon');
  await page.getByRole('button', { name: /^Cake box/ }).click();
  await expect(dialog).toContainText('Used in 1 dish.');
  await dialog.getByLabel('Price paid').fill('30');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cake box costs $0.60 now. 1 dish uses the new cost.' })).toBeVisible();
  await shot(page, 'packaging', info);
  const { recipe_extra_costs: extras } = await db(user);
  expect(extras.find((row) => row.recipe_id === 'cake').packaging.map(({ name, cost }) => [name, cost])).toEqual([['Cake box', 0.6], ['Ribbon', 0.1]]);
  expect(extras.find((row) => row.recipe_id === 'buttercream').packaging[0].cost).toBe(0.7);
});
