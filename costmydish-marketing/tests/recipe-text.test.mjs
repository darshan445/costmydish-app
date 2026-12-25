import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dishRowFromSheet } from '../lib/dish-rows.js';
import { ingredientLineCost } from '../lib/food-cost.js';
import { readRecipe, readYield } from '../lib/recipe-text.js';

const names = (result) => result.lines.map((line) => line.name);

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

test('recipe name only when it is clear', () => {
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
  const butter = dishRowFromSheet(sheet.lines[0]);
  assert.ok(Math.abs(ingredientLineCost(butter).cost - 1.2) < 1e-9);
});

test('quoted spreadsheet cells and inch marks', () => {
  assert.deepEqual(names(readRecipe('"Flour\nplain"\t500\tg')), ['Flour plain']);
  assert.equal(readRecipe('9" tin\t1').lines.length + readRecipe('9" tin\t1').unread.length, 1);
});
