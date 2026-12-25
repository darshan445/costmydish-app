import assert from 'node:assert/strict';
import { test } from 'node:test';
import { batchAmounts, batchFactor, batchHtml, batchText, planParam, quantityLabel, readPlanParam, shoppingList, shoppingTotal } from '../lib/batch-plan.js';

const item = (id, name, price, size, unit, waste = 0) => ({ id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: waste });
const FLOUR = item('flour', 'Flour', 2.5, 1, 'kg');
const BUTTER = item('butter', 'Butter', 4, 250, 'g');
const EGGS = item('eggs', 'Eggs', 3.6, 1, 'dozen');
function dish(name, makes, rows, extras = null) {
  const recipe_ingredients = rows.map(([ingredient, quantity, unit], index) => ({ id: `${name}-${index}`, quantity, unit, ingredient }));
  return { id: name, name, extras, recipe_ingredients, cost: { totalCost: 3, main: { quantity: makes }, lines: recipe_ingredients.map((row) => ({ id: row.id, cost: 1 })) } };
}
const cookies = dish('Cookies', 24, [[FLOUR, 300, 'g'], [BUTTER, 200, 'g'], [EGGS, 2, 'piece']]);
const cake = dish('Cake', 1, [[FLOUR, 400, 'g'], [BUTTER, 100, 'g']]);
const buy = (list, name) => list.find((entry) => entry.name === name);

test('amounts read the way people measure', () => {
  assert.equal(quantityLabel(1500, 'g'), '1.5 kg');
  assert.equal(quantityLabel(6, 'tsp'), '2 tbsp');
  assert.equal(quantityLabel(5, 'piece'), '5');
  assert.equal(quantityLabel(2.5, 'dozen'), '2½ dozen');
  assert.equal(quantityLabel(3, 'loaf'), '3 loaves');
  assert.equal(quantityLabel(10.5, 'oz'), '10½ oz');
  assert.equal(quantityLabel(0.7, 'oz'), '0.7 oz');
});

test('scaling: amounts and cost follow how many are made', () => {
  const factor = batchFactor(cookies, 60);
  assert.equal(factor, 2.5);
  const { lines, cost } = batchAmounts(cookies, factor);
  assert.deepEqual(lines.map((line) => [line.recipe, line.batch, line.cost]), [['300 g', '750 g', 2.5], ['200 g', '500 g', 2.5], ['2', '5', 2.5]]);
  assert.equal(cost, 7.5);
  assert.equal(batchFactor(cookies, null), null);
});

test('a recipe typed in cups is scaled in cups, with the weight beside it', () => {
  const base = dish('Cookies', 24, [[FLOUR, 360, 'g'], [BUTTER, 200, 'g']]);
  base.recipe_ingredients[0].notes = '3 cup';
  const [flour, butter] = batchAmounts(base, 2.5).lines;
  assert.deepEqual([flour.recipe, flour.batch, butter.batch], ['3 cups (360 g)', '7½ cups (900 g)', '500 g']);
  // The phone app changed the amount: the old cups are no longer true
  base.recipe_ingredients[0].quantity = 400;
  assert.equal(batchAmounts(base, 1).lines[0].recipe, '400 g');
});

test('packs are rounded up, exact packs are not', () => {
  const list = shoppingList([{ dish: cookies, makes: 60 }]);
  assert.deepEqual([buy(list, 'Flour').buy, buy(list, 'Flour').left, buy(list, 'Flour').cost], ['1 × 1 kg', '250 g', 2.5]);
  assert.deepEqual([buy(list, 'Butter').buy, buy(list, 'Butter').left, buy(list, 'Butter').cost], ['2 × 250 g', '', 8]);
  assert.deepEqual([buy(list, 'Eggs').need, buy(list, 'Eggs').buy, buy(list, 'Eggs').left], ['5', '1 × 1 dozen', '7']);
  assert.equal(shoppingTotal(list).total.toFixed(2), '14.10');
  assert.equal(shoppingTotal(list, new Set(['butter'])).total.toFixed(2), '6.10');
});

test('waste is bought too, and very big batches still work', () => {
  const chicken = item('c', 'Chicken', 10, 1, 'kg', 50);
  const pie = dish('Pie', 1, [[chicken, 600, 'g']]);
  assert.equal(shoppingList([{ dish: pie, makes: 1 }])[0].buy, '2 × 1 kg');
  assert.equal(shoppingList([{ dish: pie, makes: 5000 }])[0].buy, '6000 × 1 kg');
});

test('several recipes: the same ingredient is added up before rounding to packs', () => {
  const list = shoppingList([{ dish: cookies, makes: 24 }, { dish: cake, makes: 1 }]);
  assert.equal(list.filter((entry) => entry.name === 'Flour').length, 1);
  assert.deepEqual([buy(list, 'Flour').need, buy(list, 'Flour').buy], ['700 g', '1 × 1 kg']);
  assert.deepEqual([buy(list, 'Butter').need, buy(list, 'Butter').buy], ['300 g', '2 × 250 g']);
});

test('units that do not fit the pack are shown, never guessed or dropped', () => {
  const odd = dish('Odd', 1, [[FLOUR, 100, 'g'], [FLOUR, 2, 'cup']]);
  const [flour] = shoppingList([{ dish: odd, makes: 1 }]);
  assert.deepEqual([flour.need, flour.buy, flour.cost], ['100 g + 2 cups', null, null]);
  assert.equal(shoppingTotal([flour]).unpriced, 1);
});

test('packaging is listed in whole pieces', () => {
  const extras = { packaging: [{ name: 'Box', cost: '0.60', quantity: '1', per: 'item' }, { name: 'Ribbon', cost: '2', quantity: '1', per: 'batch' }] };
  const list = shoppingList([{ dish: { ...cookies, extras }, makes: 60 }]).filter((entry) => entry.packaging);
  assert.deepEqual(list.map((entry) => [entry.name, entry.buy, entry.cost]), [['Box', '60', 36], ['Ribbon', '3', 6]]);
});

test('text and print leave out what is at home, and escape names', () => {
  const items = shoppingList([{ dish: cookies, makes: 24 }]);
  const data = { items, have: new Set(['eggs']), symbol: '$', sections: [{ title: '<b>Cookies', yields: '24 pieces', lines: batchAmounts(cookies, 1).lines }] };
  const text = batchText(data);
  assert.match(text, /- Flour: 1 × 1 kg \(\$2\.50\)/);
  assert.doesNotMatch(text.split('COOKIES')[0], /Eggs/);
  assert.match(text, /- 2 Eggs/);
  assert.match(batchHtml(data), /&lt;b&gt;Cookies/);
  assert.match(batchHtml(data), /Estimated total: \$6\.50/);
});

test('the address keeps the batch', () => {
  assert.deepEqual(readPlanParam('a:60,b,a:3,c:x'), [{ id: 'a', makes: '60' }, { id: 'b', makes: '' }, { id: 'c', makes: '' }]);
  assert.equal(planParam([{ id: 'a', makes: '60' }, { id: 'b', makes: '' }]), 'a:60,b');
});

test('shopping list: only what the stock count misses', () => {
  const butter = { id: 'b', name: 'Butter', purchase_price: 4, purchase_quantity: 250, purchase_unit: 'g', waste_percent: 0 };
  const dish = { cost: { main: { quantity: 10 }, lines: [] }, recipe_ingredients: [{ id: 'l', ingredient: butter, quantity: 200, unit: 'g' }] };
  const buy = (quantity, unit = 'g') => shoppingList([{ dish, makes: 20 }], [], new Map([['b', { quantity, unit }]]))[0];
  assert.deepEqual([buy(null).buy, buy(null).home], ['2 × 250 g', undefined]);
  assert.deepEqual([buy(0).buy, buy(0).home], ['2 × 250 g', undefined]);
  assert.deepEqual([buy(0.2, 'kg').buy, buy(0.2, 'kg').home, buy(0.2, 'kg').left], ['1 × 250 g', '200 g', '50 g']);
  assert.deepEqual([buy(400).covered, buy(400).cost], [true, 0]);
  // Counted in a unit that no longer fits the pack: buy it all
  assert.equal(buy(3, 'piece').buy, '2 × 250 g');
  assert.equal(shoppingTotal([buy(400)]).count, 0);
});
