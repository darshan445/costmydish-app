// No screen makes a losing dish look fine: one status everywhere, a price only when she sets it, and what a store or a delivery really leaves.
// Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, cards, addIngredient, db, dishBasics, isolate, refusals, savedNote, signIn, viewSaved } from './helpers.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `ho-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
const shot = async (page, name, info) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${info.project.name}.png`, fullPage: true }) : null);

const ing = (id, name, price, size, unit) => ({ ...LIBRARY[0], id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: 0 });
const NAMES = { loss: 'Losing cookies', half: 'Losing with a gap', over: 'Pricey cake', plain: 'Plain scones', good: 'Counted bread', free: 'Unpriced jam' };
/** Six dishes with $2.00 of flour in each. */
const KITCHEN = () => {
  const ids = Object.keys(NAMES);
  const price = { loss: 1, half: 1, over: 5, plain: 10, good: 10, free: null };
  return {
    profiles: [{ id: user, full_name: 'Sarah', subscription_tier: 'business' }],
    ingredients: [ing('flour', 'Bread flour', 2, 1, 'kg')],
    recipes: ids.map((id) => ({ id, name: NAMES[id], category: 'dessert', target_food_cost_percent: 30, is_archived: false, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' })),
    recipe_ingredients: [...ids.map((id) => ({ id: `r-${id}`, recipe_id: id, ingredient_id: 'flour', quantity: 1, unit: 'kg' })), { id: 'gap', recipe_id: 'half', ingredient_id: 'deleted', quantity: 1, unit: 'kg' }],
    recipe_selling_formats: ids.map((id) => ({ id: `f-${id}`, recipe_id: id, name: 'main', unit_quantity: 1, selling_price: price[id], is_default: true, selling_unit_id: 'unit-piece', created_at: '2026-12-01T00:00:00Z' })),
    recipe_extra_costs: [{ recipe_id: 'good', packaging: [{ name: 'Bag', cost: 0.1, quantity: 1, per: 'item' }], labour_minutes: null, labour_hourly_rate: null, overhead_type: 'amount', overhead_value: null }],
  };
};
const row = (page, name) => page.getByRole('listitem').filter({ hasText: name });

test('one status on Home, the list and the recipe; losing money has its own number and filter', async ({ page }, info) => {
  await signIn(page, user, KITCHEN());
  await page.goto('/dashboard');
  const losing = page.getByRole('link', { name: /Losing money 2/ });
  await expect(losing).toBeVisible();
  await expect(page.getByRole('link', { name: /Over target 1/ })).toBeVisible();
  // The dish that loses money and misses a cost says the same in both lists
  await expect(row(page, NAMES.half).getByTestId('dish-status')).toHaveText(['Losing money', 'Losing money']);
  await shot(page, 'home', info);
  await losing.click();
  await expect(page.getByRole('button', { name: 'Losing money 2' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('dish-status')).toHaveCount(2);
  await page.getByRole('button', { name: 'On target 1' }).click();
  await expect(row(page, NAMES.good)).toBeVisible();
  await page.getByRole('button', { name: 'To finish 2' }).click();
  await expect(row(page, NAMES.plain).getByTestId('dish-status')).toHaveText('Labor and packaging not added');
  await expect(row(page, NAMES.free).getByTestId('dish-status')).toHaveText('No price yet');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await shot(page, 'dishes', info);

  await row(page, NAMES.plain).getByRole('link').click();
  await expect(page.getByRole('heading', { name: NAMES.plain, level: 1 })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('dish-status')).toHaveText('Labor and packaging not added');
  await page.getByRole('button', { name: 'This recipe has no other costs' }).click();
  await expect(page.getByTestId('dish-status')).toHaveText('On target');
  await page.reload();
  await expect(page.getByTestId('dish-status')).toHaveText('On target');
});

test('the suggested price is only hers when she says so', async ({ page }, info) => {
  await signIn(page, user, { ingredients: LIBRARY });
  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'Butter cookies', '12');
  await addIngredient(page, { name: 'Butter', price: '8', size: '1', unit: 'kg', use: '300', useUnit: 'g' });
  // $2.40 of butter at 30% is $0.67 a cookie
  const take = page.getByRole('checkbox', { name: /Save \$0\.67 as my price/ });
  await expect(take).not.toBeChecked();
  await expect(cards(page)).toHaveCount(1);
  await shot(page, 'price-question', info);
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(savedNote(page)).toContainText('It has no price yet. We suggest $0.67.');
  expect((await db(user)).recipe_selling_formats[0].selling_price).toBeNull();
  await viewSaved(page);
  await expect(page.getByTestId('dish-status')).toHaveText('No price yet');
  await page.getByRole('button', { name: 'Make $0.67 my price' }).click();
  await expect(page.getByTestId('no-price')).toHaveCount(0);
  expect((await db(user)).recipe_selling_formats[0].selling_price).toBe(0.67);

  await page.goto('/dashboard/calculate');
  await dishBasics(page, 'More cookies', '12');
  await addIngredient(page, { name: 'Butter', price: '8', size: '1', unit: 'kg', use: '300', useUnit: 'g' });
  await take.check();
  await page.getByRole('button', { name: 'Save recipe' }).click();
  await expect(savedNote(page)).toBeVisible();
  await expect(page.getByTestId('saved-priceless')).toHaveCount(0);
  expect((await db(user)).recipe_selling_formats[1].selling_price).toBe(0.67);
});

test('a wholesale price that leaves the store too little says so', async ({ page }, info) => {
  await signIn(page, user, KITCHEN());
  await page.goto('/dashboard/dishes/view?id=good');
  const box = page.getByTestId('wholesale');
  await box.getByLabel('Wholesale price per piece').fill('9');
  await expect(box.getByTestId('thin-margin')).toContainText('The store keeps only 10.0%');
  await expect(box.getByTestId('thin-margin')).toContainText('$7.00 or less leaves them 30%.');
  await shot(page, 'wholesale', info);
  await box.getByLabel('Wholesale price per piece').fill('7');
  await expect(box.getByTestId('thin-margin')).toHaveCount(0);
});
