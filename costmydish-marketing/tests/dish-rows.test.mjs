import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dishRow, rowCost, sureLibraryMatch, tidyIngredientName, unitsFor, usualUnitIn } from '../lib/dish-rows.js';
import { parseIngredientLine } from '../lib/recipe-scale.js';

const item = (name, price, quantity, unit) => ({ id: name, name, purchase_price: price, purchase_quantity: quantity, purchase_unit: unit, waste_percent: 0 });

test('names are tidied without losing what matters', () => {
  assert.equal(tidyIngredientName('butter, softened'), 'Butter');
  assert.equal(tidyIngredientName('large, ripe bananas'), 'Large ripe bananas');
  assert.equal(tidyIngredientName('cloves garlic'), 'Garlic cloves');
  assert.equal(tidyIngredientName('(14 oz) can tomatoes'), 'Tomatoes can (14 oz)');
});

test('only certain Library matches bring a price', () => {
  const library = [item('Sugar', 2, 1, 'kg'), item('All-purpose flour', 2.5, 1, 'kg'), item('Eggs', 3.6, 1, 'dozen'), item('Tomato', 3, 1, 'kg')];
  assert.equal(sureLibraryMatch('flour', library)?.name, 'All-purpose flour');
  assert.equal(sureLibraryMatch('large egg', library)?.name, 'Eggs');
  assert.equal(sureLibraryMatch('chopped tomatoes', library)?.name, 'Tomato');
  for (const name of ['brown sugar', 'almond flour', 'tomato paste', '']) assert.equal(sureLibraryMatch(name, library), null, name);
});

test('amounts written after the name', () => {
  for (const [text, expected] of Object.entries({ 'Flour 500 g': [500, 'g', 'Flour'], 'Flour: 2 1/2 cups': [2.5, 'cup', 'Flour'], 'Eggs x 3': [3, null, 'Eggs'], 'Milk - 250ml': [250, 'ml', 'Milk'], 'Flour 00 500 g': [500, 'g', 'Flour 00'] })) {
    const line = parseIngredientLine(text);
    assert.deepEqual([line.qty, line.unit, line.name], expected, text);
  }
  for (const text of ['Bake at 350', 'Protein: 5 g', 'Serves: 4', '9-inch pie crust']) assert.equal(parseIngredientLine(text).status, 'none', text);
});

test('a recipe line becomes a recipe row that keeps its cups, without a price', () => {
  const row = (name, qty, unit) => { const { buyPrice, buyQty, buyUnit, useQty, useUnit } = dishRow({ name, qty, unit }); return [buyPrice, buyQty, buyUnit, useQty, useUnit]; };
  assert.deepEqual(row('All-purpose flour', 2.25, 'cup'), ['', '1', 'kg', '2.25', 'cup']);
  assert.deepEqual(row('Milk', 1, 'cup'), ['', '1', 'l', '1', 'cup']);
  assert.deepEqual(row('Eggs', 2, 'each'), ['', '1', 'dozen', '2', 'each']);
  // No weight known for a cup of it: the pack is asked in cups instead of a guess
  assert.deepEqual(row('Zorblax', 1, 'cup'), ['', '', 'cup', '1', 'cup']);
  for (const [name, unit] of [['Flour', 'cup'], ['Zorblax', 'cup'], ['Olive oil', 'g'], ['Bread', 'loaf'], ['Beef', 'lb']]) {
    const made = dishRow({ name, qty: 1, unit });
    // Whatever the unit, the row can be costed once it has a price and a pack size
    assert.ok(rowCost({ ...made, buyPrice: '1', buyQty: made.buyQty || '1' }).cost > 0, name);
  }
});

test('a new ingredient starts in the units people buy and use', () => {
  const start = (name, system = 'imperial') => { const { buyQty, buyUnit, useUnit } = unitsFor(name, system); return `${buyQty || '_'} ${buyUnit} > ${useUnit}`; };
  assert.deepEqual(['Milk', 'Large eggs', 'Kosher salt', 'Unsalted butter', 'Bread flour', 'Vanilla', 'Chocolate chips', 'Cream cheese', 'Ground beef', 'Lemon', 'Baking powder', 'Eggplant', ''].map((name) => start(name)),
    ['1 gallon > cup', '1 dozen > each', '_ oz > tsp', '1 lb > cup', '_ lb > cup', '_ fl_oz > tsp', '_ oz > cup', '_ oz > oz', '_ lb > oz', '1 each > each', '_ oz > tsp', '_ lb > oz', '_ lb > oz']);
  assert.deepEqual(['Milk', 'Eggs', 'Salt', 'Butter', 'Vanilla extract', ''].map((name) => start(name, 'metric')), ['1 l > ml', '1 dozen > each', '_ g > tsp', '_ kg > g', '_ ml > tsp', '_ kg > g']);
  // From the Library: the usual unit when its pack can be costed in it
  assert.deepEqual([usualUnitIn('Butter', 'lb', 'imperial'), usualUnitIn('Eggs', 'piece', 'imperial'), usualUnitIn('Eggs', 'lb', 'imperial'), usualUnitIn('Milk', 'gallon', 'imperial')], ['cup', 'each', null, 'cup']);
});
