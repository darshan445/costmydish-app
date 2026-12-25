// Recipes inside recipes. Expected numbers were worked out by hand, outside the app.
import assert from 'node:assert/strict';
import test from 'node:test';
import { batchAmounts, innerBatches, shoppingList } from '../lib/batch-plan.js';
import { labelIngredients, recipeFingerprint } from '../lib/dish-label.js';
import { batchOf, changeSizeUnit, flatRows, freeName, outOfStep, recipeChoices, recipeRow, resolveRecipes, usesRecipe } from '../lib/made-recipes.js';
import { linesFromDish } from '../lib/nutrition-recipe.js';
import { dishImpact, addToReport } from '../lib/price-impact.js';
import { batchStock } from '../lib/stock.js';

const near = (actual, expected, digits = 4) => assert.ok(Math.abs(actual - expected) < 10 ** -digits, `${actual} is not ${expected}`);
const item = (id, name, price, size, unit, waste = 0) => ({ id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: waste });
const row = (id, ingredient, quantity, unit) => ({ id, quantity, unit, notes: null, ingredient });

// US prices: butter $14.80 for 4 lb, powdered sugar $2.79 for 2 lb, flour $18.99 for 25 lb, eggs $7.98 for 24
const butter = item('butter', 'Unsalted butter', 14.8, 4, 'lb');
const sugar = item('sugar', 'Powdered sugar', 2.79, 2, 'lb');
const flour = item('flour', 'All-purpose flour', 18.99, 25, 'lb');
const eggs = item('eggs', 'Eggs', 7.98, 24, 'piece');
const buttercreamItem = item('bc-item', 'Vanilla buttercream', 1, 1, 'g');
const recipes = () => [
  { id: 'buttercream', name: 'Vanilla buttercream', recipe_ingredients: [row('b1', butter, 227, 'g'), row('b2', sugar, 480, 'g')] },
  { id: 'cake', name: 'Vanilla cake', recipe_ingredients: [row('c1', flour, 360, 'g'), row('c2', butter, 113, 'g'), row('c3', eggs, 3, 'piece'), row('c4', buttercreamItem, 353.5, 'g')] },
];
const link = (patch = {}) => ({ ingredient_id: 'bc-item', recipe_id: 'buttercream', makes_quantity: 707, makes_unit: 'g', base_grams: 707, base_makes: 1, ...patch });
const makes = new Map([['buttercream', { quantity: 1, unitName: 'whole' }], ['cake', { quantity: 1, unitName: 'whole' }]]);
// 227 g butter: 14.80 / 1814.368 × 227 = 1.85168 · 480 g sugar: 2.79 / 907.184 × 480 = 1.47622
const BATCH = 3.3279;
const dish = (recipe, extra = {}) => ({ ...recipe, extras: null, cost: { main: { id: 'f', quantity: 1, unitName: 'whole' }, formats: [], missing: 0, lines: [], totalCost: 0 }, ...extra });

test('a recipe inside a recipe costs what its ingredients cost, for the amount used', () => {
  const { recipes: [, cake], live } = resolveRecipes(recipes(), [link()], makes);
  near(live.get('bc-item').purchase_price, BATCH);
  assert.equal(live.get('bc-item').purchase_quantity, 707);
  // Half a batch
  const half = cake.recipe_ingredients[3];
  near((half.ingredient.purchase_price / half.ingredient.purchase_quantity) * half.quantity, BATCH / 2);
  // flour 360 g 0.60287 + butter 113 g 0.92176 + 3 eggs 0.9975 + half a batch 1.66395
  near(batchOf(cake.recipe_ingredients).cost, 4.18608);
  assert.equal(resolveRecipes(recipes(), []).recipes[1].recipe_ingredients[3].ingredient.made, undefined);
});

test('a bigger recipe gives more, so the cost per gram stays right', () => {
  const doubled = recipes();
  doubled[0].recipe_ingredients = [row('b1', butter, 454, 'g'), row('b2', sugar, 960, 'g')];
  const now = resolveRecipes(doubled, [link()], makes).live.get('bc-item');
  near(now.purchase_price, 2 * BATCH, 3);
  assert.equal(now.purchase_quantity, 1414);
  // Counted in pieces: the yield of the recipe says how much, not its weight
  const pieces = resolveRecipes(doubled, [link({ makes_quantity: 24, makes_unit: 'piece', base_makes: 24 })], new Map([['buttercream', { quantity: 48, unitName: 'piece' }]])).live.get('bc-item');
  assert.equal(pieces.purchase_quantity, 48);
  // The recipe says how many cups it makes
  const cups = resolveRecipes(doubled, [link({ makes_quantity: 3, makes_unit: 'cup', base_makes: 3 })], new Map([['buttercream', { quantity: 3, unitName: 'cup' }]])).live.get('bc-item');
  assert.equal(cups.purchase_quantity, 3);
});

test('labels, nutrition, shopping and stock see what is inside', () => {
  const { recipes: [, cake] } = resolveRecipes(recipes(), [link()], makes);
  const inside = labelIngredients(cake);
  assert.deepEqual(inside.map(({ name }) => name).sort(), ['All-purpose flour', 'Eggs', 'Powdered sugar', 'Unsalted butter']);
  assert.deepEqual(inside.find(({ id }) => id === 'butter').uses, [{ quantity: 113, unit: 'g' }, { quantity: 113.5, unit: 'g' }]);
  assert.equal(linesFromDish(cake).filter((line) => line.key === 'butter').length, 2);
  const plan = dish(cake);
  const list = shoppingList([{ dish: plan, makes: 2 }]);
  assert.deepEqual(list.map(({ name }) => name), ['All-purpose flour', 'Eggs', 'Powdered sugar', 'Unsalted butter']);
  // 2 cakes: 453 g butter and 480 g sugar
  assert.equal(list.find(({ key }) => key === 'butter').buy, '1 × 4 lb');
  const stock = new Map([['butter', { quantity: 4, unit: 'lb', low_level: null }], ['sugar', { quantity: 1000, unit: 'g', low_level: null }]]);
  const { changes, skipped } = batchStock([{ dish: plan, factor: 2 }], stock);
  near(changes.find(({ id }) => id === 'sugar').used, 480, 2);
  assert.ok(!skipped.some(({ id }) => id === 'bc-item'));
});

test('a label asks for a new check when the recipe inside changes', () => {
  const before = resolveRecipes(recipes(), [link()], makes).recipes[1];
  const changed = recipes();
  changed[0].recipe_ingredients.push(row('b3', item('milk', 'Whole milk', 4, 1, 'gallon'), 30, 'ml'));
  const after = resolveRecipes(changed, [link()], makes).recipes[1];
  assert.notEqual(recipeFingerprint(before), recipeFingerprint(after));
  assert.ok(labelIngredients(after).some(({ name }) => name === 'Whole milk'));
});

test('an amount that can’t be worked out never hides an ingredient on a label', () => {
  const wrong = recipes();
  wrong[1].recipe_ingredients[3] = row('c4', buttercreamItem, 2, 'piece');
  const { recipes: [, cake] } = resolveRecipes(wrong, [link()], makes);
  assert.ok(labelIngredients(cake).some(({ name, uses }) => name === 'Powdered sugar' && uses[0].quantity === 0));
  const bought = shoppingList([{ dish: dish(cake), makes: 1 }]).find(({ name }) => name === 'Vanilla buttercream');
  assert.equal(bought.buy, null);
});

test('a dearer ingredient reaches the recipes through the recipe', () => {
  const formats = (quantity, price) => ({ main: { id: 'cake-f', quantity, unitName: 'whole', price }, formats: [{ id: 'cake-f', quantity, price, unitName: 'whole', target: 30, suggestedPrice: 0 }], missing: 0 });
  const dearer = recipes().map((recipe) => ({ ...recipe, recipe_ingredients: recipe.recipe_ingredients.filter(({ id }) => id !== 'c2').map((entry) => (entry.ingredient.id === 'butter' ? { ...entry, ingredient: { ...butter, purchase_price: 19.49 } } : entry)) }));
  const { recipes: [, cake] } = resolveRecipes(dearer, [link()], makes);
  const loaded = [{ ...cake, extras: null, cost: formats(1, 10) }];
  const report = addToReport(null, [butter], loaded);
  assert.deepEqual(report.start, { 'cake-f': 10 });
  const [impact] = dishImpact(loaded, report);
  // Butter is only in the buttercream here: 113.5 g dearer by (19.49 − 14.80) / 1814.368
  near(impact.cost.after - impact.cost.before, 0.29339);
});

test('a recipe can’t contain itself, and a loop never hangs a page', () => {
  const loop = recipes();
  const cakeItem = item('cake-item', 'Vanilla cake', 1, 1, 'piece');
  loop[0].recipe_ingredients.push(row('b9', cakeItem, 1, 'piece'));
  const { recipes: resolved } = resolveRecipes(loop, [link(), { ...link(), ingredient_id: 'cake-item', recipe_id: 'cake', makes_quantity: 1, makes_unit: 'piece' }], makes);
  assert.equal(resolved.length, 2);
  const fine = resolveRecipes(recipes(), [link()], makes).recipes.map((recipe) => dish(recipe));
  assert.equal(usesRecipe(fine[1].recipe_ingredients, 'buttercream'), true);
  // Editing the buttercream, the cake isn't offered; editing the cake, the buttercream is
  assert.deepEqual(recipeChoices(fine, { self: 'buttercream' }).map(({ id }) => id), []);
  assert.deepEqual(recipeChoices(fine, { self: 'cake' }).map(({ id }) => id), ['buttercream']);
});

test('a picked recipe starts with what a batch usually makes', () => {
  const [plain] = recipes();
  const choose = (main, unitSystem) => recipeChoices([dish(plain, { cost: { main, formats: [], missing: 0 } })], { unitSystem })[0];
  assert.deepEqual(choose({ quantity: 1, unitName: 'whole' }).size, { quantity: '707', unit: 'g' });
  assert.deepEqual(choose({ quantity: 1, unitName: 'whole' }, 'imperial').size, { quantity: '24.9', unit: 'oz' });
  assert.deepEqual(choose({ quantity: 24, unitName: 'piece' }).size, { quantity: '24', unit: 'piece' });
  assert.deepEqual(choose({ quantity: 5, unitName: 'cup' }).size, { quantity: '5', unit: 'cup' });
  const picked = recipeRow(choose({ quantity: 1, unitName: 'whole' }));
  assert.equal(picked.recipeId, 'buttercream');
  near(Number(picked.buyPrice), BATCH);
  // A can has no weight we know, so she says what a batch makes
  const [chili] = recipeChoices([dish({ id: 'x', name: 'Chili', recipe_ingredients: [row('1', item('can', 'Crushed tomatoes (28 oz)', 2, 1, 'piece'), 2, 'piece')] }, { cost: { main: { quantity: 1, unitName: 'whole' }, formats: [], missing: 0 } })]);
  assert.equal(chili.size.quantity, '');
});

test('another unit for a batch keeps the amount, or asks for it', () => {
  const choice = { weighed: true, grams: 707, makes: { quantity: 1 } };
  assert.equal(changeSizeUnit({ buyQty: '707', buyUnit: 'g' }, 'oz', choice), '24.939');
  assert.equal(changeSizeUnit({ buyQty: '5', buyUnit: 'cup' }, 'g', choice), '707');
  assert.equal(changeSizeUnit({ buyQty: '707', buyUnit: 'g' }, 'cup', choice), '');
});

test('names, the phone’s copy and what to make first', () => {
  assert.equal(freeName('Vanilla buttercream', ['Butter']), 'Vanilla buttercream');
  assert.equal(freeName('Vanilla buttercream', ['vanilla  Buttercream']), 'Vanilla buttercream (my recipe)');
  const { recipes: [, cake], live } = resolveRecipes(recipes(), [link()], makes);
  assert.deepEqual(outOfStep([buttercreamItem, butter], live), [{ id: 'bc-item', values: { purchase_price: 3.3279, purchase_quantity: 707, purchase_unit: 'g' } }]);
  assert.deepEqual(outOfStep([{ ...buttercreamItem, purchase_price: 3.3279, purchase_quantity: 707 }], live), []);
  const [first] = innerBatches([{ dish: cake, factor: 2 }]);
  assert.equal(first.makes, '707 g');
  assert.ok(batchAmounts(dish(cake), 3).lines.find(({ name }) => name === 'Vanilla buttercream').note == null);
  assert.deepEqual(first.usedFor, ['Vanilla cake']);
  assert.deepEqual(first.lines.map(({ name, batch }) => [name, batch]), [['Unsalted butter', '227 g'], ['Powdered sugar', '480 g']]);
  assert.equal(flatRows([row('1', flour, 1, 'g')]).length, 1);
});
