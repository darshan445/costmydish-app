import assert from 'node:assert/strict';
import { test } from 'node:test';
import { labelStart } from '../lib/dish-label.js';
import { carriedLabel, carriedNutrition, emptyLightRow, lightDish, lightProblem, lightToForm, sharesIngredients, tidyLightRows } from '../lib/light-recipe.js';

const rows = [{ id: 'i1', name: 'All-purpose flour', amount: '300', unit: 'g' }, { id: 'i2', name: 'Butter', amount: '200', unit: 'g' }];
const recipe = (more = {}) => ({ id: 'r', name: 'Shortbread', rows, label: null, nutrition: null, ...more });
const ingredient = (id, name) => ({ id, name, purchase_price: 2, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0 });
const dish = (parts, name = 'Shortbread') => ({ id: 'd', name, recipe_ingredients: parts.map(([id, item, quantity, unit], index) => ({ id: `x${index}`, quantity, unit, ingredient: ingredient(id, item) })), cost: { main: { quantity: 12, unitName: 'piece' } } });
const same = dish([['flour', 'All-purpose flour', 300, 'g'], ['butter', 'Butter', 0.2, 'kg']]);

test('what is still missing is said in plain words', () => {
  assert.match(lightProblem({ name: ' ', rows }), /name/);
  assert.match(lightProblem({ name: 'A', rows: [emptyLightRow()] }), /at least one/);
  assert.match(lightProblem({ name: 'A', rows: [{ ...rows[0], amount: '' }] }), /All-purpose flour/);
  assert.equal(lightProblem({ name: 'A', rows: [...rows, emptyLightRow()] }), null);
});

test('rows keep their id, and a doubled id gets a new one', () => {
  const tidy = tidyLightRows([rows[0], { ...rows[1], id: 'i1' }, emptyLightRow()]);
  assert.equal(tidy.length, 2);
  assert.equal(tidy[0].id, 'i1');
  assert.notEqual(tidy[1].id, 'i1');
});

test('it never has a cost or a price', () => {
  const { cost, light } = lightDish(recipe());
  assert.equal(light, true);
  assert.deepEqual([cost.totalCost, cost.main.price, cost.main.suggestedPrice, cost.main.quantity], [0, null, null, null]);
  assert.equal(cost.missing, 2);
});

test('the recipe form starts with the name and the amounts, without prices', () => {
  const form = lightToForm(recipe({ nutrition: { record: { servings: 12 } } }), { library: [], currency: { code: 'USD' }, unitSystem: 'metric' });
  assert.deepEqual([form.name, form.yieldQty, form.ingredients.length], ['Shortbread', '12', 2]);
});

const values = () => ({ ...labelStart(lightDish(recipe())).values, confirmed: true });
const labelled = () => recipe({ label: { label: values(), madeOf: {}, recipe_fingerprint: 'x', checked_at: '2026-12-23' } });

test('a label moves with the recipe, and is only still checked when nothing changed', () => {
  assert.equal(carriedLabel(recipe(), same), null);
  const moved = carriedLabel(labelled(), same);
  assert.deepEqual(moved.rows.map((row) => row.ingredientId).sort(), ['butter', 'flour']);
  const more = carriedLabel(labelled(), dish([['flour', 'All-purpose flour', 300, 'g'], ['butter', 'Butter', 200, 'g'], ['nuts', 'Hazelnuts', 50, 'g']]));
  assert.equal(more.confirmed, false);
  assert.equal(more.rows.length, 3);
  assert.equal(carriedLabel(labelled(), dish([['flour', 'All-purpose flour', 500, 'g'], ['butter', 'Butter', 200, 'g']])).confirmed, false);
});

test('a label never goes to a recipe of other things', () => {
  assert.equal(sharesIngredients(recipe(), same), true);
  assert.equal(sharesIngredients(recipe(), dish([['a', 'Chicken', 1, 'kg'], ['b', 'Rice', 1, 'kg']])), false);
});

test('nutrition moves to the new ingredients, and what the account had stands', () => {
  assert.equal(carriedNutrition(recipe(), same), null);
  const food = (id) => ({ ingredient_id: id, choice: 'usda', fdc_id: 1 });
  const from = recipe({ nutrition: { record: { servings: 12, finished_grams: null, label: {}, checked_at: null }, rows: [food('i1'), food('i2')] } });
  const moved = carriedNutrition(from, same);
  assert.deepEqual(Object.keys(moved.rows).sort(), ['butter', 'flour']);
  // 12 is what the dish makes anyway
  assert.equal(moved.next.servings, null);
  assert.deepEqual(Object.keys(carriedNutrition(from, same, [food('flour')]).rows), ['butter']);
});
