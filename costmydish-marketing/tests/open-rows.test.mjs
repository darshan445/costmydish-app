import assert from 'node:assert/strict';
import { test } from 'node:test';
import { batchAmounts, shoppingList } from '../lib/batch-plan.js';
import { costNote, fromOpenRows, openIngredients, openNames, toOpenRows } from '../lib/open-rows.js';

const row = (fields) => ({ name: 'Sugar', buyPrice: '', buyQty: '', buyUnit: 'kg', useQty: '150', useUnit: 'g', wastePercent: '', said: '', ...fields });

test('open rows come back as they were', () => {
  const left = {
    ingredients: [
      row({ name: 'Brown sugar', buyPrice: '3', buyQty: '1', priceFrom: 'estimate', said: '1 cup brown sugar' }),
      row({ buyQty: '2', wastePercent: '5' }), row({ name: 'Milk', useQty: '', unsure: true }),
    ],
    unread: [{ text: 'Salt to taste', reason: 'not_costed' }],
  };
  const rows = toOpenRows(left);
  assert.deepEqual(rows[0], { name: 'Brown sugar', amount: 150, unit: 'g', raw_text: '1 cup brown sugar', estimate: { price: 3, pack_size: 1, pack_unit: 'kg' } });
  assert.equal(rows[1].estimate, null);
  assert.deepEqual(fromOpenRows(JSON.parse(JSON.stringify(rows))), left);
});

test('as recipe lines: no double counting, "to taste" is no ingredient, junk is ignored', () => {
  const rows = toOpenRows({ ingredients: [row({}), row({ name: 'Flour' })], unread: [{ text: 'Salt to taste', reason: 'not_costed' }] });
  const open = openIngredients(rows, [{ ingredient: { name: 'flour' } }]);
  assert.deepEqual(open.map((item) => [item.ingredient.name, item.quantity, item.estimated]), [['Sugar', 150, false]]);
  assert.deepEqual(openNames({ open_rows: rows, open_ingredients: open }), ['Sugar', 'Salt to taste']);
  assert.deepEqual(openIngredients('x'), []);
  assert.equal(openIngredients([null, { name: 'A', amount: 'x', estimate: { price: 'y' } }])[0].quantity, null);
});

test('a very long list still fits the table', () => {
  const ingredients = Array.from({ length: 120 }, (_, i) => row({ name: `Ingredient ${i}`, said: 'x'.repeat(160) }));
  assert.equal(toOpenRows({ ingredients })[0].raw_text, '');
});

test('the note next to a cost', () => {
  assert.equal(costNote({}), '');
  assert.equal(costNote({ estimates: 3 }), 'Includes 3 estimated prices');
  assert.equal(costNote({ estimates: 3, missing: 1 }), 'Cost so far, 1 ingredient to finish');
});

test('batch and shopping list have them too', () => {
  const open = openIngredients(toOpenRows({ ingredients: [row({ name: 'Brown sugar', buyPrice: '3', buyQty: '1', priceFrom: 'estimate' }), row({ useQty: '' })] }));
  const dish = { cost: { main: { quantity: 10 }, lines: [{ id: 'open-0', cost: 0.45 }] }, recipe_ingredients: [], open_ingredients: open };
  assert.deepEqual(batchAmounts(dish, 2).lines.map((line) => line.batch), ['300 g', 'Not set']);
  const [sugar, unknown] = shoppingList([{ dish, makes: 20 }]);
  assert.deepEqual([sugar.buy, sugar.cost, sugar.estimated], ['1 × 1 kg', 3, true]);
  assert.deepEqual([unknown.buy, unknown.need, unknown.open], [null, '', true]);
});
