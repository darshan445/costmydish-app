// The lists of Round 5: recipe categories and orders, ingredients with their rate and last change, orders due this week, the inventory sheet.
import assert from 'node:assert/strict';
import test from 'node:test';
import { generateStockCsv } from '../lib/export-dish.js';
import { lastChanges, sortIngredients, unitRate } from '../lib/ingredient-list.js';
import { dueText, orderItems, ordersDue, ordersPlan } from '../lib/orders.js';
import { emptyQuote } from '../lib/quote.js';
import { categoryCounts, categoryOf, guessCategory, readCategory, sortRecipes } from '../lib/recipe-category.js';
import { stockRow } from '../lib/stock.js';

test('a category comes from the name, her own pick wins', () => {
  const guess = (name, category = 'main_course') => guessCategory({ name, category });
  assert.deepEqual(['Chocolate chip cookies', 'Vanilla cupcakes with buttercream', 'Coffee cake', 'Vanilla buttercream', 'Banana bread', 'Cinnamon rolls', 'Fudge brownies', 'Apple pie', 'Strawberry jam', 'Iced latte', 'Crab cakes', 'Pancakes', 'Beef stew'].map((name) => guess(name)),
    ['Cookies', 'Cupcakes & muffins', 'Cakes', 'Frostings & fillings', 'Breads & rolls', 'Breads & rolls', 'Brownies & bars', 'Pies & tarts', 'Sauces & jams', 'Drinks', 'Meals', 'Breakfast', 'Meals']);
  assert.equal(guess('Pretzel sticks'), 'Other');
  assert.equal(guess('Sunday special', 'soup'), 'Meals');
  assert.equal(categoryOf({ name: 'Butter cake', category: 'main_course', ownCategory: 'Weddings' }), 'Weddings');
  assert.equal(readCategory('  cookies '), 'Cookies');
  assert.equal(readCategory('WEDDINGS', ['Weddings']), 'Weddings');
  assert.equal(readCategory('Holiday   boxes'), 'Holiday boxes');
  assert.equal(readCategory('   '), null);
  assert.deepEqual(categoryCounts([{ name: 'Pretzel' }, { name: 'Oat cookies' }, { name: 'Butter cake' }, { name: 'Sugar cookies' }]), [['Cakes', 1], ['Cookies', 2], ['Other', 1]]);
});

test('recipes in order: without a number they go last', () => {
  const dish = (name, price, cost, extra = {}) => ({ name, created_at: extra.at ?? '2026-12-01', updated_at: extra.changed ?? '2026-12-01', cost: { missing: extra.missing ?? false, main: { foodCostPercent: price ? (cost / price) * 100 : null }, formats: [{ price, costPerUnit: cost, fullCostPerUnit: extra.full ?? null }] } });
  const list = [dish('Bread', 10, 2, { at: '2026-12-03' }), dish('apple pie', null, 4), dish('Cookies', 4, 1, { full: 3.5, changed: '2026-12-09' }), dish('Donuts', 5, 4, { missing: true })];
  const names = (key) => sortRecipes(list, key).map((item) => item.name);
  assert.deepEqual(names('name'), ['apple pie', 'Bread', 'Cookies', 'Donuts']);
  assert.deepEqual(names('newest'), ['Bread', 'apple pie', 'Cookies', 'Donuts']);
  assert.deepEqual(names('profit'), ['Cookies', 'Bread', 'apple pie', 'Donuts']);
  assert.deepEqual(names('food'), ['Cookies', 'Bread', 'apple pie', 'Donuts']);
  assert.equal(names('changed')[0], 'Cookies');
  assert.deepEqual(names('what?'), names('newest'));
});

test('one price to compare: per pound, cup or piece', () => {
  const rate = (price, quantity, unit, system = 'imperial') => { const { price: each, per } = unitRate({ purchase_price: price, purchase_quantity: quantity, purchase_unit: unit }, system); return [Number(each.toFixed(3)), per]; };
  assert.deepEqual(rate(16.5, 25, 'lb'), [0.66, 'lb']);
  assert.deepEqual(rate(8, 32, 'oz'), [4, 'lb']);
  assert.deepEqual(rate(8, 500, 'g', 'metric'), [16, 'kg']);
  assert.deepEqual(rate(3.6, 1, 'dozen'), [0.3, 'each']);
  assert.deepEqual(rate(2, 500, 'ml', 'metric'), [4, 'liter']);
  assert.equal(rate(4.29, 1, 'gallon')[1], 'cup');
  assert.equal(unitRate({ purchase_price: 0, purchase_quantity: 1, purchase_unit: 'lb' }), null);
});

test('the last price change of each ingredient, and the order of the list', () => {
  const row = (id, ingredient, at, old, now) => ({ id, ingredient_id: ingredient, changed_at: at, old_price: old, new_price: now, old_quantity: 1, old_unit: 'kg', new_quantity: 1, new_unit: 'kg' });
  const changes = lastChanges([row(1, 'flour', '2026-12-01', 2, 3), row(2, 'flour', '2026-12-20', 3, 3), row(3, 'butter', '2026-12-10', 4, 3)]);
  assert.equal(Math.round(changes.get('flour').percent), 50);
  assert.equal(changes.get('butter').direction, 'down');
  const items = [{ id: 'salt', name: 'Salt', dishCount: 5 }, { id: 'flour', name: 'flour', dishCount: 1 }, { id: 'butter', name: 'Butter', dishCount: 2 }];
  assert.deepEqual(sortIngredients(items, 'name', changes).map((item) => item.id), ['butter', 'flour', 'salt']);
  assert.deepEqual(sortIngredients(items, 'changed', changes).map((item) => item.id), ['butter', 'flour', 'salt']);
  assert.equal(sortIngredients(items, 'used', changes)[0].id, 'salt');
});

test('orders of the next seven days, and one plan for all of them', () => {
  const doc = (...lines) => ({ ...emptyQuote({ currency: 'USD' }), lines: lines.map(([name, qty, extra = {}], index) => ({ id: `l${index}`, name, qty: String(qty), price: '2', unit: '', note: '', dishId: null, ...extra })) });
  const quote = (id, neededOn, status, ...lines) => ({ id, neededOn, status, kind: 'quote', total: 10, doc: doc(...lines) });
  const list = [quote('late', '2027-01-20', 'sent', ['Cake', 1]), quote('b', '2027-01-02', 'accepted', ['Cookies', 24]), quote('no', '2026-12-28', 'declined', ['Cake', 1]), quote('a', '2026-12-26', 'draft', ['Pie', 1], ['Cake', 1], ['Bread', 2])];
  const { due, next } = ordersDue(list, '2026-12-26');
  assert.deepEqual(due.map((order) => order.id), ['a', 'b']);
  assert.equal(next.id, 'late');
  assert.equal(orderItems(due[0].doc), '1 × Pie, 1 × Cake and 1 more');
  assert.equal(dueText('2026-12-26', '2026-12-26'), 'Today');
  assert.equal(dueText('2027-01-01', '2026-12-31'), 'Tomorrow');
  assert.deepEqual(ordersPlan(due, new Set()), []);
});

test('the inventory as a sheet: never counted is empty, out is 0', () => {
  const item = (name, extra = {}) => ({ id: name, name, purchase_price: 2.5, purchase_quantity: 1, purchase_unit: 'kg', ...extra });
  const at = '2026-12-20T12:00:00Z';
  const csv = generateStockCsv({ symbol: '$', generatedAt: new Date('2026-12-26T12:00:00Z'), rows: [stockRow(item('Eggs'), { quantity: 0, unit: 'kg', low_level: null, counted_at: at }), stockRow(item('Flour, fine'), { quantity: 500, unit: 'g', low_level: 1000, counted_at: at }), stockRow(item('=Salt'))] });
  const lines = csv.split('\n');
  assert.equal(lines[2], 'Worth,$1.25');
  assert.equal(lines[5].startsWith('Eggs,0,kg,$0.00,$2.50,1,kg,2026-12-20,,Out'), true, lines[5]);
  assert.equal(lines[6], '"Flour, fine",500,g,$1.25,$2.50,1,kg,2026-12-20,1000,Low');
  assert.equal(lines[7], "'=Salt,,kg,,$2.50,1,kg,,,");
});
