import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { rowNeeds, weightFromFood, withEstimate, withUseUnit } from '../lib/dish-rows.js';
import { ingredientLineCost } from '../lib/food-cost.js';
import { cleanAllowance, cleanAnswer, dishFromAnswer, dishFromText, kindOf, readLink, readerRequest, rowsFromUnread } from '../lib/recipe-reader.js';

const LIBRARY = [{ id: 'b', name: 'Butter', purchase_price: 8, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0 }];
const options = { library: LIBRARY, unitSystem: 'metric' };
const line = (fields) => ({ raw_text: '', name: '', library_name: null, amount: null, unit: null, to_taste: false, unsure: false, estimate: null, ...fields });

test('tells a dish name from a recipe and a link', () => {
  for (const text of ['Banana bread', '7-layer dip', 'Pad thai for 4', 'Mum’s lasagne']) assert.equal(kindOf(text), 'name', text);
  for (const text of ['200 g butter', 'Bread\n500 g flour', 'flour\t500\tg', '2 eggs, 1 cup flour']) assert.equal(kindOf(text), 'text', text);
  for (const text of ['https://example.com/a', 'www.example.com/cake']) assert.equal(kindOf(text), 'link', text);
  assert.equal(kindOf('  '), '');
  assert.equal(kindOf('A cake my grandmother made every single Sunday with a lot of butter and chocolate and then cream on top of it all, served warm'), 'text');
});

test('links: only ordinary web pages', () => {
  assert.equal(readLink('example.com/cake'), 'https://example.com/cake');
  for (const bad of ['cake', 'https://me:pw@example.com', 'http://localhost']) assert.equal(readLink(bad), null, bad);
});

test('the request follows the contract', () => {
  assert.deepEqual(readerRequest({ kind: 'name', text: 'Cake' }, { currency: 'USD', region: 'US', unitSystem: 'imperial', library: LIBRARY }), {
    kind: 'name', text: 'Cake', currency: 'USD', region: 'US', unit_system: 'us', library_names: ['Butter'],
  });
});

test('only well-formed answers get through', () => {
  assert.equal(cleanAnswer(null), null);
  assert.equal(cleanAnswer({ ingredients: [] }), null);
  assert.equal(cleanAnswer({ ingredients: [{}, 'x', null] }), null);
  const answer = cleanAnswer({
    dish_name: ' Big   cake ', makes: { count: 2.5, item: 'x' },
    ingredients: [line({ name: 'Flour', amount: -1, unit: 'handful', estimate: { price: 'free', pack_size: 1, pack_unit: 'kg' } }), line({ name: 'Oil', amount: 5, unit: 'ml', estimate: { price: 3, pack_size: 1, pack_unit: 'l' } })],
  });
  assert.equal(answer.name, 'Big cake');
  assert.equal(answer.makes, null);
  assert.deepEqual([answer.ingredients[0].amount, answer.ingredients[0].unit, answer.ingredients[0].estimate], [null, null, null]);
  assert.deepEqual(answer.ingredients[1].estimate, { price: 3, pack_size: 1, pack_unit: 'l' });
  assert.deepEqual(cleanAllowance({ limit: 5, used: 1, remaining: 4, period: 'total' }), { limit: 5, remaining: 4, period: 'total' });
  assert.equal(cleanAllowance({}), null);
});

test('an answer becomes rows: Library prices win, estimates stay marked, to taste is not costed', () => {
  const dish = dishFromAnswer(cleanAnswer({
    dish_name: 'Cookies', makes: { count: 24, item: 'cookies' },
    ingredients: [
      line({ raw_text: '1 cup butter', name: 'Unsalted butter', library_name: 'Butter', amount: 200, unit: 'g', estimate: { price: 1, pack_size: 1, pack_unit: 'g' } }),
      line({ raw_text: '2 cups flour', name: 'Flour', amount: 2, unit: 'cup', estimate: { price: 2.5, pack_size: 1, pack_unit: 'kg' } }),
      line({ raw_text: '2 eggs', name: 'Eggs', amount: 2, unit: 'piece', estimate: { price: 3.6, pack_size: 1, pack_unit: 'dozen' } }),
      line({ raw_text: 'some milk', name: 'Milk', unsure: true, estimate: { price: 1.2, pack_size: 1, pack_unit: 'l' } }),
      line({ raw_text: 'Salt to taste', name: 'Salt', to_taste: true }),
    ],
  }), options);
  assert.deepEqual([dish.name, dish.makes, dish.yieldUnit], ['Cookies', '24', 'piece']);
  assert.deepEqual(dish.rows.map((row) => [row.name, rowNeeds(row), row.priceFrom ?? 'own']), [['Butter', 'done', 'own'], ['Flour', 'done', 'estimate'], ['Eggs', 'done', 'estimate'], ['Milk', 'amount', 'estimate']]);
  assert.equal(dish.rows[0].buyPrice, '8');
  assert.equal(ingredientLineCost(dish.rows[2]).cost.toFixed(2), '0.60');
  assert.deepEqual(dish.notCosted, ['Salt to taste']);
});

test('text without AI keeps the recipe’s order; what needs a look stays in the list', () => {
  const dish = dishFromText('Banana bread\n2 cups flour\nVanilla\n1 cup sugar, plus 2 tbsp for dusting\nServes 8-10\nSalt to taste\n200 g butter', options);
  assert.equal(dish.name, 'Banana bread');
  assert.equal(dish.makesNote, 'Serves 8-10');
  assert.deepEqual(dish.rows.map((row) => [row.name, rowNeeds(row), Boolean(row.unsure)]), [['Flour', 'price', false], ['Vanilla', 'amount', false], ['Sugar', 'price', true], ['Butter', 'done', false]]);
  assert.deepEqual(dish.notCosted, ['Salt to taste']);
  assert.match(dishFromText('???', options).error, /couldn’t find/);
  assert.equal(dishFromText('Cooking spray', options, { hasName: true }).notCosted.length, 1);
});

test('lines kept by older drafts find their place', () => {
  const { rows, notCosted } = rowsFromUnread([{ text: 'Salt to taste', reason: 'no_amount' }, { text: '1 cup sugar, plus 2 tbsp for dusting', reason: 'check' }, { text: 'Oil to taste', reason: 'not_costed' }], options);
  assert.deepEqual([rows.length, notCosted], [1, ['Salt to taste', 'Oil to taste']]);
  assert.deepEqual(rowsFromUnread([], options), { rows: [], notCosted: [] });
});

test('a cup of something we can’t weigh asks for a price, not a weight', () => {
  const [row] = dishFromText('1 cup chickpeas', options).rows;
  assert.deepEqual([rowNeeds(row), row.buyUnit, row.buyQty], ['price', 'cup', '']);
  assert.equal(rowNeeds(withEstimate(row, { price: 2, pack_size: 1, pack_unit: 'kg' })), 'price');
  assert.equal(weightFromFood(row, { cup: 164 }), '164');
  assert.equal(weightFromFood({ useQty: '2', useUnit: 'each' }, { one: 50 }), '100');
  assert.equal(weightFromFood({ useQty: '2', useUnit: 'each' }, {}), null);
});

test('changing the used unit moves an unpriced pack along, never a priced one', () => {
  const [row] = dishFromText('200 g walnuts', options).rows;
  assert.equal(rowNeeds(withUseUnit(row, 'each')), 'price');
  assert.equal(withUseUnit({ ...row, buyPrice: '4' }, 'each').buyUnit, 'kg');
});

// Real answers of the reader (December 2026), with the recipe each one was given
const ANSWERS = JSON.parse(readFileSync(new URL('./fixtures-recipe-answers.json', import.meta.url)));
const checked = (start) => {
  const { text, rows, dish, makes } = ANSWERS.find((entry) => entry.text.startsWith(start));
  const lines = text.split('\n');
  const number = (value) => (value === '' ? null : Number(value));
  const has = (word) => lines.length > 1 && lines.find((entry) => entry.toLowerCase().includes(word));
  const ingredients = rows.map((entry) => {
    const [name, libraryName, amount, unit, taste, unsure, price, size, packUnit] = entry.split('|');
    const key = name.toLowerCase().replace(/s$/, '');
    return line({
      raw_text: has(key) || has(key.split(' ').at(-1)) || name, name, library_name: libraryName || null, amount: number(amount), unit: unit || null, to_taste: taste === 'T', unsure: unsure === 'U',
      estimate: price ? { price: Number(price), pack_size: Number(size), pack_unit: packUnit } : null,
    });
  });
  const [count, item] = makes.split(' ');
  const answer = cleanAnswer({ dish_name: dish, makes: Number(count) ? { count: Number(count), item } : null, ingredients });
  return dishFromAnswer(answer, { library: [], unitSystem: 'imperial' }, text);
};
const amounts = (dish) => dish.rows.map((row) => `${row.useQty} ${row.useUnit} ${row.name}`);

test('real answers: an amount the reader lost is taken from the recipe itself', () => {
  const curry = checked('Chicken curry');
  assert.ok(amounts(curry).includes('12 g Curry powder'));
  assert.ok(curry.rows.find((row) => row.name === 'Curry powder').unsure === undefined);
  assert.deepEqual(curry.notCosted, ['oil for frying', 'salt to taste']);
  const bread = checked('Banana bread');
  assert.ok(amounts(bread).includes('3 g Salt'));
  assert.deepEqual([bread.name, bread.makes], ['Banana bread', '10']);
  assert.equal(amounts(checked('1 cup brown sugar'))[0], '213 g Brown sugar');
});

test('real answers: nothing is listed twice, and a planted instruction stays out', () => {
  assert.deepEqual(amounts(checked('2 eggs')), ['2 each Egg', '1 cup Milk', '120 g Flour']);
  assert.equal(checked('two cups flour').rows.length, 5);
  assert.equal(checked('1 cup brown sugar').rows.length, 5);
});

test('a line the reader missed is put back in its place, water is not', () => {
  const text = '200 g flour\n1 cup brown sugar\n1 cup white sugar\n250 ml warm water\n2 eggs';
  const answer = cleanAnswer({ ingredients: [
    line({ raw_text: '200 g flour', name: 'Flour', amount: 200, unit: 'g' }), line({ raw_text: '1 cup white sugar', name: 'Granulated sugar', amount: 1, unit: 'cup' }), line({ raw_text: '2 eggs', name: 'Eggs', amount: 2, unit: 'piece' }),
  ] });
  assert.deepEqual(dishFromAnswer(answer, options, text).rows.map((row) => row.name), ['Flour', 'Brown sugar', 'Granulated sugar', 'Eggs']);
  // A dish name has no text to compare with
  assert.equal(dishFromAnswer(answer, options).rows.length, 3);
});
