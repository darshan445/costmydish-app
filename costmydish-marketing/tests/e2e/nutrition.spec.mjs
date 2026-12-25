// Nutrition calculator, Nutrition Facts label and their public pages. Screenshots: SHOTS=<folder>.
import { expect, test } from '@playwright/test';
import { LIBRARY, db, isolate, refusals, signIn } from './helpers.mjs';
import { BAKERY } from './fixtures.mjs';

let user;
let net;
test.beforeEach(async ({ page }, info) => {
  net = await isolate(page);
  user = `nu-${info.project.name}-${info.testId}-${info.retry}-${Date.now()}`;
  await page.addInitScript(() => {
    window.prints = [];
    new MutationObserver((changes) => changes.forEach(({ addedNodes }) => addedNodes.forEach((node) => {
      if (node.tagName === 'IFRAME' && node.srcdoc) {
        window.prints.push(node.srcdoc);
        node.addEventListener('load', () => { node.contentWindow.print = () => {}; }, { capture: true });
      }
    }))).observe(document, { childList: true, subtree: true });
  });
});
test.afterEach(async ({ page }) => {
  expect(net.outside).toEqual([]);
  expect(await refusals(user)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

const shot = async (page, name) => {
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${test.info().project.name}.png`, fullPage: true });
};
const lastPrint = async (page) => {
  await expect.poll(() => page.evaluate(() => window.prints.length)).toBeGreaterThan(0);
  return page.evaluate(() => window.prints.at(-1));
};
/** Opens printed HTML as a page: nothing may be cut off, and the panel keeps its size. */
const checkPaper = async (context, html, name) => {
  const paper = await context.newPage();
  await paper.setContent(html);
  const cut = await paper.evaluate(() => [...document.querySelectorAll('.cell, .label')].filter((box) => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1).length);
  const panel = await paper.evaluate(() => { const box = document.querySelector('.nf').getBoundingClientRect(); return { width: box.width / 96, height: box.height / 96 }; });
  if (process.env.SHOTS && test.info().project.name === '1440') await paper.pdf({ path: `${process.env.SHOTS}/${name}.pdf`, preferCSSPageSize: true, printBackground: true });
  await paper.close();
  expect(cut).toBe(0);
  return panel;
};
const start = (page, tier, extra = {}) => signIn(page, user, { ...structuredClone(BAKERY), profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: tier }], ...extra });
const row = (page, name) => page.getByTestId('nutrition-row').filter({ hasText: name });
// The label of a dish is optional and starts folded
const openLabel = async (page) => {
  const button = page.getByRole('button', { name: 'Make the label' });
  if (await button.count()) await button.click();
};
const tick = async (page) => {
  await openLabel(page);
  await page.getByLabel('I checked the added sugars').check();
  await page.getByLabel('I checked the foods, the weights and the serving size').check();
};
/** Types a recipe into the calculator's rows: [[name, amount, unit]]. */
async function typeRecipe(page, rows) {
  const items = page.getByTestId('recipe-row');
  // On a busy machine the first tap can land before the page is ready to listen
  await expect(async () => {
    while (await items.count() > 1) await items.last().getByRole('button', { name: /^Remove/ }).click({ timeout: 1500 });
    expect(await items.count()).toBe(1);
  }).toPass();
  for (const [index, [name, amount, unit]] of rows.entries()) {
    if (index) await page.getByRole('button', { name: '+ Add ingredient' }).click();
    const item = items.nth(index);
    await item.getByLabel('Ingredient', { exact: true }).fill(name);
    await item.getByLabel('Amount used').fill(amount);
    await item.getByLabel('Unit').selectOption(unit);
  }
}
const print = (page) => page.getByRole('button', { name: 'Print or save as PDF' });
const stored = async () => { const data = await db(user); return { foods: data.ingredient_nutrition, dish: data.recipe_nutrition }; };

test('calculator: example, own recipe, weak match, unknown food, packet numbers, left out', async ({ page }) => {
  await page.goto('/recipe-nutrition-calculator');
  await expect(page.getByTestId('calories')).toHaveText('233');
  await shot(page, 'public-calculator');
  await page.getByLabel('Recipe name').fill('My dinner');
  await typeRecipe(page, [['Rice', '200', 'g'], ['Olive oil', '1', 'tbsp'], ['Kerrygold butter', '1', 'cup'], ['Zorblax', '100', 'g'], ['Salt', '', 'tsp']]);
  await page.getByLabel('Servings it makes').fill('2');
  await expect(row(page, 'Kerrygold butter')).toContainText('Check this one');
  await expect(row(page, 'Zorblax')).toContainText('No food found');
  await expect(page.getByTestId('recipe-row').last()).toContainText('Add how much you use');
  await expect(page.getByTestId('incomplete')).toContainText('Kerrygold butter, Zorblax, Salt');
  const before = Number(await page.getByTestId('calories').textContent());
  await shot(page, 'public-calculator-to-check');
  await row(page, 'Kerrygold butter').getByRole('button', { name: 'Yes, use it' }).click();
  await expect.poll(async () => Number((await page.getByTestId('calories').textContent()).replace(',', ''))).toBeGreaterThan(before + 700);

  const odd = row(page, 'Zorblax');
  await odd.getByRole('button', { name: 'Enter package numbers' }).click();
  await odd.getByLabel('These numbers are for').fill('50');
  for (const [label, value] of [['Calories (kcal)', '100'], ['Total fat (g)', '2'], ['Total carbohydrate (g)', '10']]) await odd.getByLabel(label, { exact: true }).fill(value);
  await expect(odd.getByRole('button', { name: 'Use these numbers' })).toBeDisabled();
  await odd.getByLabel('Protein (g)', { exact: true }).fill('5');
  await shot(page, 'public-calculator-packet');
  await odd.getByRole('button', { name: 'Use these numbers' }).click();
  await expect(odd).toHaveAttribute('data-state', 'ok');
  // Sodium wasn't on the packet: the total says "at least"
  await expect(page.getByRole('row', { name: /Sodium/ })).toContainText('≥');

  await row(page, 'Olive oil').getByRole('button', { name: /Change/ }).click();
  await row(page, 'Olive oil').getByLabel('Search the food list').fill('sunflower oil');
  await row(page, 'Olive oil').getByRole('list', { name: 'Foods found' }).getByRole('button').first().click();
  await expect(row(page, 'Olive oil')).toContainText('Sunflower oil');
  await row(page, 'Rice').getByRole('button', { name: /Change/ }).click();
  await row(page, 'Rice').getByRole('button', { name: 'Leave it out' }).click();
  await expect(page.getByTestId('nutrition-result')).toContainText('Left out by you: Rice');
});

test('calculator: finished weight changes 100 g, not a serving; a failing food list says so', async ({ page }) => {
  let broken = false;
  await page.route('**/api/foods', (route) => (broken ? route.fulfill({ status: 500, json: { error: 'x' } }) : route.continue()));
  await page.goto('/recipe-nutrition-calculator');
  const calories = page.getByRole('row', { name: /^Calories/ });
  await expect(calories).toContainText('443');
  await page.getByLabel('Finished weight (optional)').fill('1.1');
  await page.getByRole('combobox', { name: 'Unit', exact: true }).last().selectOption('kg');
  await expect(calories).toContainText('509');
  await expect(calories).toContainText('233');
  broken = true;
  await typeRecipe(page, [['Quinoa', '100', 'g']]);
  await expect(page.getByText('Couldn’t reach the food list.')).toBeVisible();
  broken = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(row(page, 'Quinoa')).toHaveAttribute('data-state', 'ok');
});

test('label page: recipe from the calculator, checks before printing, every layout prints', async ({ page, context }) => {
  await page.goto('/recipe-nutrition-calculator');
  await page.getByLabel('Recipe name').fill('Oat bars');
  await typeRecipe(page, [['Rolled oats', '200', 'g'], ['Honey', '100', 'g'], ['Butter', '1/10', 'kg'], ['Zorblax', '50', 'g']]);
  await page.getByLabel('Servings it makes').fill('10');
  await expect(row(page, 'Zorblax')).toHaveAttribute('data-state', 'none');
  await page.getByRole('button', { name: 'Make a Nutrition Facts label' }).click();
  await expect(page.getByLabel('Recipe name')).toHaveValue('Oat bars');
  await expect(page.getByText('We brought over your recipe')).toBeVisible();
  // Something isn't counted: no numbers on the label and no printing
  await expect(page.getByTestId('label-todo')).toContainText('Zorblax');
  await expect(print(page)).toBeDisabled();
  await row(page, 'Zorblax').getByRole('button', { name: 'Leave it out' }).click();
  await expect(page.getByText('Counted in full: Honey.')).toBeVisible();
  await page.getByLabel('Serving size, such as 1 cookie').fill('1 bar');
  await page.getByLabel('Servings in one pack').fill('5');
  await page.getByLabel('Finished weight (optional)').fill('380');
  await expect(page.getByTestId('nutrition-label')).toContainText('1 bar (38g)');
  await tick(page);
  await expect(print(page)).toBeEnabled();
  await shot(page, 'public-label');
  await print(page).click();
  let html = await lastPrint(page);
  expect(html).toContain('5 servings per container');
  const tall = await checkPaper(context, html, 'print-label-vertical');
  expect(tall.width).toBeCloseTo(2.4, 1);
  expect(tall.height).toBeLessThan(4.9);
  // A change to the recipe takes the ticks away
  await page.getByLabel('Servings it makes').fill('8');
  await expect(print(page)).toBeDisabled();
  for (const [pack, layout] of [['A wide, low package', 'tabular'], ['A small package', 'linear']]) {
    await page.getByText(pack, { exact: true }).click();
    if (layout === 'linear') await page.getByLabel('Layout').selectOption('linear');
    await tick(page);
    if (layout === 'linear') await page.getByLabel('Print on').selectOption('4x2');
    await shot(page, `public-label-${layout}`);
    const count = await page.evaluate(() => window.prints.length);
    await print(page).click();
    await expect.poll(() => page.evaluate(() => window.prints.length)).toBe(count + 1);
    html = await lastPrint(page);
    const panel = await checkPaper(context, html, `print-label-${layout}`);
    expect(panel.width).toBeCloseTo(layout === 'tabular' ? 5.6 : 3.8, 1);
  }
});

test('label page: numbers typed by hand, missing one blocks, blank template', async ({ page, context }) => {
  await page.goto('/nutrition-label-maker');
  await page.getByText('Numbers I have', { exact: true }).click();
  await page.getByLabel('Serving size, such as 1 cookie').fill('1 cup <b>x</b> 1pt');
  await page.getByLabel('Weight of one serving').fill('227');
  await page.getByLabel('Servings in one pack').fill('8');
  const values = { Calories: 280, 'Total fat': 9, 'Saturated fat': 4.5, 'Trans fat': 0, Cholesterol: 35, Sodium: 850, 'Total carbohydrate': 34, 'Dietary fiber': 4, 'Total sugars': 6, 'Added sugars': 0, Protein: 15, 'Vitamin D': 0, Calcium: 320, Iron: 1.6 };
  for (const [name, value] of Object.entries(values)) await page.getByLabel(new RegExp(`^${name} per serving`, 'i')).fill(String(value));
  await tick(page);
  await expect(page.getByTestId('label-todo')).toContainText('potassium');
  await expect(print(page)).toBeDisabled();
  await page.getByLabel(/^Potassium per serving/i).fill('510');
  await tick(page);
  await expect(page.getByTestId('nutrition-label')).toContainText('1 cup <b>x</b> 1pt (227g)');
  await expect(page.getByTestId('nutrition-label')).toContainText('850mg37%');
  await shot(page, 'public-label-typed');
  await page.getByRole('button', { name: 'Print blank template' }).click();
  const html = await lastPrint(page);
  expect(html).toContain('nf-blank');
  await checkPaper(context, html, 'print-label-blank');
});

test('save free: food choices follow into the new account', async ({ page }) => {
  await signIn(page, user, { profiles: [{ id: user, full_name: 'Test Cook', subscription_tier: 'free' }], ingredients: LIBRARY });
  await page.goto('/recipe-nutrition-calculator');
  await page.getByLabel('Recipe name').fill('Butter toast');
  await typeRecipe(page, [['All-purpose flour', '200', 'g'], ['Kerrygold butter', '50', 'g']]);
  await page.getByLabel('Servings it makes').fill('4');
  await row(page, 'Kerrygold butter').getByRole('button', { name: 'Yes, use it' }).click();
  await page.getByRole('link', { name: 'Save this recipe' }).click();
  await page.waitForURL('**/dashboard/calculate**');
  await expect(page.getByText(/Kerrygold butter/i).or(page.locator('input[value*="Kerrygold"]')).first()).toBeVisible();
  // The dish is saved with prices as always; here straight into the database, named by the person
  const { ingredients } = await db(user);
  await db(user, {
    ingredients: [...ingredients, { ...LIBRARY[1], id: 'ing-kerry', name: 'Kerrygold butter' }],
    recipes: [{ ...BAKERY.recipes[0], id: 'toast', name: 'Toast' }],
    recipe_ingredients: [{ id: 't1', recipe_id: 'toast', ingredient_id: 'ing-flour', quantity: 200, unit: 'g' }, { id: 't2', recipe_id: 'toast', ingredient_id: 'ing-kerry', quantity: 50, unit: 'g' }],
    recipe_selling_formats: [{ ...BAKERY.recipe_selling_formats[0], recipe_id: 'toast', unit_quantity: 4 }],
  });
  await page.goto('/dashboard/dishes/view?id=toast');
  await expect(page.getByTestId('nutrition-state')).toContainText('from the calculator are ready');
  await page.getByRole('link', { name: 'See nutrition' }).click();
  await expect(row(page, 'Kerrygold butter')).toHaveAttribute('data-state', 'ok');
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  const saved = await stored();
  expect(saved.foods.map((item) => [item.ingredient_id, item.source]).sort()).toEqual([['ing-flour', 'usda'], ['ing-kerry', 'usda']]);
  expect(saved.dish[0]).toMatchObject({ recipe_id: 'toast', label_made_at: null, checked_at: null, servings: null });
});

test('saved recipe: numbers, label, reopen, changed recipe, panel on the 4 × 6 food label', async ({ page, context }) => {
  await start(page, 'hobbyist');
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByTestId('nutrition-state')).toContainText('Calories, macros');
  await shot(page, 'dish-cards');
  await page.getByRole('link', { name: 'See nutrition' }).click();
  await expect(page.getByLabel('Servings it makes')).toHaveValue('24');
  await expect(page.getByTestId('calories')).not.toHaveText('0');
  await expect(page.getByTestId('incomplete')).toHaveCount(0);
  await page.getByLabel('Finished weight (optional)').fill('800');
  await expect(row(page, 'Butter')).toContainText('Matched with');
  await expect(print(page)).toHaveCount(0);
  await openLabel(page);
  await page.getByLabel('Serving size, such as 1 cookie').fill('1 cookie');
  await page.getByLabel('Servings in one pack').fill('6');
  await tick(page);
  await shot(page, 'dish-nutrition');
  await print(page).click();
  await lastPrint(page);
  await expect(page.getByText('Saved with this recipe').first()).toBeVisible();
  let saved = await stored();
  expect(saved.foods).toHaveLength(5);
  expect(saved.dish[0].label_made_at).toBeTruthy();
  expect(saved.dish[0].recipe_fingerprint).toMatch(/^n1:/);

  await page.reload();
  await expect(page.getByLabel('Serving size, such as 1 cookie')).toHaveValue('1 cookie');
  await expect(page.getByLabel('I checked the added sugars')).toBeChecked();
  await expect(print(page)).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Save nutrition' })).toBeDisabled();

  // The panel goes on the food label only where it fits at full size
  await page.goto('/dashboard/dishes/label?id=cookies');
  await page.getByLabel('Add the Nutrition Facts panel').check();
  await expect(page.getByTestId('label-nutrition')).toContainText('only fits on the 4 × 6 in label');
  await page.getByLabel('Label sheet').selectOption('4x6');
  await expect(page.getByTestId('label-nutrition')).not.toContainText('only fits');
  await page.getByLabel('Weight', { exact: true }).first().fill('100');
  await page.getByLabel('Net weight (food only)').fill('9');
  await page.getByLabel('Business name and address').fill('Test Bakery\n12 Main Street, Austin, TX 78701');
  await page.getByLabel('I checked the allergens against every ingredient’s packaging').check();
  await expect(page.getByText('This text doesn’t fit')).toHaveCount(0);
  await shot(page, 'food-label-with-panel');
  await print(page).click();
  const html = await lastPrint(page);
  expect(html).toContain('6 servings per container');
  const panel = await checkPaper(context, html, 'print-food-label-with-panel');
  expect(panel.width).toBeCloseTo(2.4, 1);

  // More butter in the recipe: ask to check again, and keep the old panel off the food label
  const data = await db(user);
  data.recipe_ingredients.find((item) => item.id === 'c2').quantity = 300;
  await db(user, { recipe_ingredients: data.recipe_ingredients });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByTestId('nutrition-state')).toContainText('Your recipe changed');
  await page.goto('/dashboard/dishes/label?id=cookies');
  await expect(page.getByTestId('label-nutrition')).toContainText('Your recipe changed');
  await page.goto('/dashboard/dishes/nutrition?id=cookies');
  await expect(page.getByTestId('nutrition-changed')).toContainText('Butter');
  await expect(print(page)).toBeDisabled();
  await shot(page, 'dish-nutrition-changed');
  await tick(page);
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByTestId('nutrition-changed')).toHaveCount(0);
  saved = await stored();
  expect(saved.dish).toHaveLength(1);
});

test('a food picked in one recipe is used in the next, and changes that recipe’s label', async ({ page }) => {
  await start(page, 'business');
  await page.goto('/dashboard/dishes/nutrition?id=cookies');
  await expect(row(page, 'Butter')).toHaveAttribute('data-state', 'ok');
  await tick(page);
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  await page.goto('/dashboard/dishes/nutrition?id=cake');
  await row(page, 'Butter').getByRole('button', { name: /Change/ }).click();
  await row(page, 'Butter').getByLabel('Search the food list').fill('butter unsalted');
  await row(page, 'Butter').getByRole('list', { name: 'Foods found' }).getByRole('button', { name: /Butter, unsalted/ }).first().click();
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  await page.goto('/dashboard/dishes/nutrition?id=cookies');
  await expect(row(page, 'Butter')).toContainText('Butter, unsalted');
  await expect(page.getByTestId('nutrition-changed')).toContainText('The nutrition numbers of Butter changed');
});

test('free plan: one recipe gets a label, the next shows numbers and an upgrade note, the first keeps its label', async ({ page }) => {
  await start(page, 'free');
  await page.goto('/dashboard/dishes/nutrition?id=cookies');
  await expect(row(page, 'Butter')).toHaveAttribute('data-state', 'ok');
  await tick(page);
  await print(page).click();
  await expect(page.getByText('Saved with this recipe').first()).toBeVisible();
  await page.goto('/dashboard/dishes/nutrition?id=cake');
  await expect(page.getByTestId('calories')).toBeVisible();
  await expect(page.getByText('Free accounts get one recipe.')).toBeVisible();
  await expect(print(page)).toHaveCount(0);
  await shot(page, 'dish-nutrition-free-second');
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  expect((await stored()).dish.find((item) => item.recipe_id === 'cake')).toMatchObject({ label_made_at: null, checked_at: null });
  await page.goto('/dashboard/dishes/nutrition?id=cookies');
  await expect(print(page)).toBeEnabled();
  // The phase 2 food label stays free
  await page.goto('/dashboard/dishes/label?id=cake');
  await expect(page.getByRole('heading', { name: 'Label for Butter cake' })).toBeVisible();
});

test('new tables failing: recipe, food label, numbers and printing still work, and it says so', async ({ page }) => {
  const fails = ['ingredient_nutrition', 'recipe_nutrition'].flatMap((name) => ['GET', 'POST'].map((method) => ({ name, method, times: 99 })));
  await start(page, 'free', { fails });
  await page.goto('/dashboard/dishes/view?id=cookies');
  await expect(page.getByTestId('nutrition-state')).toContainText('Calories, macros');
  await page.goto('/dashboard/dishes/label?id=cookies');
  await expect(page.getByTestId('label-nutrition')).toContainText('Couldn’t load the nutrition label');
  await page.goto('/dashboard/dishes/nutrition?id=cookies');
  await expect(page.getByTestId('nutrition-offline')).toBeVisible();
  await expect(page.getByTestId('calories')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save nutrition' })).toHaveCount(0);
  await tick(page);
  await expect(print(page)).toBeEnabled();
  await shot(page, 'dish-nutrition-offline');
});

test('save fails: says so, keeps the choices, and works the second time', async ({ page }) => {
  await start(page, 'hobbyist', { fails: [{ name: 'recipe_nutrition', method: 'POST', times: 1 }] });
  await page.goto('/dashboard/dishes/nutrition?id=cookies');
  await page.getByLabel('Servings it makes').fill('12');
  await expect(row(page, 'Butter')).toHaveAttribute('data-state', 'ok');
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByText('This wasn’t saved.')).toBeVisible();
  await expect(page.getByLabel('Servings it makes')).toHaveValue('12');
  await page.getByRole('button', { name: 'Save nutrition' }).click();
  await expect(page.getByText('Saved with this recipe')).toBeVisible();
  expect((await stored()).dish[0].servings).toBe(12);
});
