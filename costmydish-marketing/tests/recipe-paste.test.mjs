import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowFromLine, rowNeeds, sureLibraryMatch, tidyIngredientName, withBuyUnit } from '../lib/dish-rows.js';
import { ingredientLineCost } from '../lib/food-cost.js';
import { readRecipe, readYield } from '../lib/recipe-paste.js';
import { parseIngredientLine } from '../lib/recipe-scale.js';

const names = (result) => result.lines.map((line) => line.name);
const item = (name, price, quantity, unit) => ({ id: name, name, purchase_price: price, purchase_quantity: quantity, purchase_unit: unit, waste_percent: 0 });
const row = (text, options) => rowFromLine(readRecipe(text).lines[0], options);

test('reads a recipe copied from a page', () => {
  const result = readRecipe(`Chocolate chip cookies

Makes 24 cookies
Prep time: 15 min

Ingredients
▢
2 1/4 cups all-purpose flour
- 1 cup butter, softened
For the topping:
2 large eggs
Salt to taste

Instructions
1. Preheat the oven to 350.
2. Mix 2 cups of everything.`);
  assert.equal(result.format, 'text');
  assert.equal(result.name, 'Chocolate chip cookies');
  assert.deepEqual([result.yieldQty, result.yieldUnit], ['24', 'piece']);
  assert.deepEqual(names(result), ['all-purpose flour', 'butter, softened', 'large eggs']);
  assert.deepEqual(result.unread, [{ text: 'Salt to taste', reason: 'no_amount' }]);
  assert.deepEqual(result.leftOut.map((entry) => entry.kind), ['other', 'heading', 'method', 'method', 'method']);
});

test('every line that is not an ingredient is reported, never dropped', () => {
  const text = 'Butter\n2 cups flour\n1 cup sugar, plus 2 tbsp for dusting\n200 g\nA pinch of nutmeg\nServes 4-6\nCooking spray';
  const result = readRecipe(text);
  assert.deepEqual(names(result), ['flour']);
  assert.equal(result.name, '');
  assert.deepEqual(result.unread.map((entry) => entry.reason), ['name', 'check', 'no_name', 'no_amount', 'yield', 'no_amount']);
  assert.equal(result.lines.length + result.unread.length + result.leftOut.length, text.split('\n').length);
});

test('dish name only when it is clear', () => {
  assert.equal(readRecipe('Recipe: Beef stew\n1 kg beef').name, 'Beef stew');
  assert.equal(readRecipe('Beef stew\nServes 4\n1 kg beef').name, 'Beef stew');
  assert.equal(readRecipe('# Beef stew\n1 kg beef').name, 'Beef stew');
  assert.equal(readRecipe('1 kg beef\n2 onions').name, '');
});

test('yields', () => {
  assert.deepEqual(readYield('Serves 4'), { qty: 4, unit: 'serving' });
  assert.deepEqual(readYield('Yield: 12 muffins'), { qty: 12, unit: 'piece' });
  assert.deepEqual(readYield('Makes 2 dozen cookies'), { qty: 24, unit: 'piece' });
  assert.deepEqual(readYield('Makes 2 loaves'), { qty: 2, unit: 'whole' });
  assert.deepEqual(readYield('Makes 1 9-inch cake'), { qty: 1, unit: 'whole' });
  assert.deepEqual(readYield('6 servings'), { qty: 6, unit: 'serving' });
  assert.deepEqual(readYield('Makes: 10'), { qty: 10, unit: null });
  assert.deepEqual(readYield('Serves 4–6'), { unclear: true });
  assert.deepEqual(readYield('Makes 500 ml'), { unclear: true });
  assert.equal(readYield('2 cups flour'), null);
});

test('amounts written after the name', () => {
  for (const [text, expected] of Object.entries({ 'Flour 500 g': [500, 'g', 'Flour'], 'Flour: 2 1/2 cups': [2.5, 'cup', 'Flour'], 'Eggs x 3': [3, null, 'Eggs'], 'Milk - 250ml': [250, 'ml', 'Milk'], 'Flour 00 500 g': [500, 'g', 'Flour 00'] })) {
    const line = parseIngredientLine(text);
    assert.deepEqual([line.qty, line.unit, line.name], expected, text);
  }
  for (const text of ['Bake at 350', 'Protein: 5 g', 'Serves: 4', '9-inch pie crust']) assert.equal(parseIngredientLine(text).status, 'none', text);
});

test('spreadsheet rows, with and without a header, in any column order', () => {
  const headed = readRecipe('Ingredient\tQty\tUnit\tNotes\nFlour\t500\tg\tsifted\nEggs\t3\t\t\nSalt\t\t\t\nTotal\t503\t\t');
  assert.equal(headed.format, 'spreadsheet');
  assert.deepEqual(headed.lines.map((line) => [line.name, line.qty, line.unit]), [['Flour', 500, 'g'], ['Eggs', 3, null]]);
  assert.deepEqual(headed.unread, [{ text: 'Salt', reason: 'no_amount' }]);
  assert.deepEqual(headed.ignoredColumns, ['Notes']);
  assert.equal(headed.leftOut.length, 1);
  const plain = readRecipe('Flour\t500\tg\n1/2\tcup\tSugar\nButter\t250 g\nEggs\t3\t$0.90\nMilk\t200\t300');
  assert.deepEqual(plain.lines.map((line) => [line.name, line.qty, line.unit]), [['Flour', 500, 'g'], ['Sugar', 0.5, 'cup'], ['Butter', 250, 'g'], ['Eggs', 3, null]]);
  assert.deepEqual(plain.unread, [{ text: 'Milk  200  300', reason: 'check' }]);
  assert.deepEqual(readRecipe('Name\tWeight (g)\nFlour\t1,200').lines.map((line) => [line.qty, line.unit]), [[1200, 'g']]);
});

test('our own costing template brings its prices', () => {
  const sheet = readRecipe('Recipe name\tCookies\t\tTotal batch cost\t$4\nBatch makes (portions)\t24\nIngredient\tPrice paid\tPack size\tPack unit\tAmount used\tUsed unit\tWaste %\tLine cost\nButter\t$8.00\t1\tkg\t150\tg\t\t$1.20');
  assert.equal(sheet.name, 'Cookies');
  assert.equal(sheet.yieldQty, '24');
  const butter = rowFromLine(sheet.lines[0]);
  assert.equal(rowNeeds(butter), 'done');
  assert.ok(Math.abs(ingredientLineCost(butter).cost - 1.2) < 1e-9);
});

test('quoted spreadsheet cells and inch marks', () => {
  assert.deepEqual(names(readRecipe('"Flour\nplain"\t500\tg')), ['Flour plain']);
  assert.equal(readRecipe('9" tin\t1').lines.length + readRecipe('9" tin\t1').unread.length, 1);
});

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

test('cups become grams when the pack is bought by weight', () => {
  const flour = row('2 1/4 cups all-purpose flour', { library: [item('All-purpose flour', 2.5, 1, 'kg')] });
  assert.deepEqual([flour.useQty, flour.useUnit, flour.buyPrice], ['270', 'g', '2.5']);
  assert.match(flour.said, /2 1\/4 cups/);
  assert.equal(rowNeeds(flour), 'done');
  // The recipe's own weight wins over ours
  assert.equal(row('2 cups (250 g) flour').useQty, '250');
  assert.deepEqual([row('1 cup milk').buyUnit, row('1 cup milk').useUnit], ['l', 'cup']);
  assert.equal(row('1 cup milk', { unitSystem: 'imperial' }).buyUnit, 'gallon');
});

test('asks for the weight instead of guessing it', () => {
  const beans = row('1 cup chickpeas', { library: [item('Chickpeas', 3, 1, 'kg')] });
  assert.equal(rowNeeds(beans), 'weight');
  assert.deepEqual([beans.useQty, beans.useUnit], ['1', 'cup']);
  assert.equal(ingredientLineCost(beans).cost, null);
  assert.equal(rowNeeds({ ...beans, useQty: '170', useUnit: 'g' }), 'done');
});

test('changing the pack unit never changes the meaning of the amount', () => {
  const flour = { name: 'Flour', buyPrice: '2', buyQty: '1', buyUnit: 'l', useQty: '2', useUnit: 'cup', wastePercent: '' };
  assert.deepEqual([withBuyUnit(flour, 'kg').useQty, withBuyUnit(flour, 'kg').useUnit], ['240', 'g']);
  const mystery = withBuyUnit({ ...flour, name: 'Mystery mix' }, 'kg');
  assert.deepEqual([mystery.useQty, mystery.useUnit, rowNeeds(mystery)], ['2', 'cup', 'weight']);
  assert.equal(withBuyUnit({ ...flour, useQty: '' }, 'kg').useUnit, 'g');
});

test('ranges use the higher end and say so; a new ingredient only needs its price', () => {
  const garlic = row('2-3 cloves garlic');
  assert.deepEqual([garlic.useQty, garlic.useUnit, garlic.name, garlic.said], ['3', 'each', 'Garlic cloves', '2-3 cloves garlic']);
  assert.equal(rowNeeds(garlic), 'price');
  assert.equal(rowNeeds({ ...garlic, buyPrice: '2,50' }), 'fix');
  assert.equal(row('1 dozen eggs').useUnit, 'dozen');
});
