import assert from 'node:assert/strict';
import test from 'node:test';
import { shoppingList, shoppingTotal } from '../lib/batch-plan.js';
import { convertQuantity } from '../lib/food-cost.js';
import { importRows, parseCount } from '../lib/pending-stock.js';
import { afterSaving, stillWaiting } from '../lib/stock-pending.js';
import { amountValue, batchStock, changeUnit, dayText, localDate, lowParam, packsToBuy, readLowParam, snapshot, sortRows, stockRow, stockSum, stockTotals, stockUnits, withChanges } from '../lib/stock.js';

const item = (id, price, size, unit, waste = 0) => ({ id, name: id, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: waste });
const now = new Date(2026, 11, 22, 10, 0);
const entry = (quantity, unit, low = null, at = now) => ({ quantity, unit, low_level: low, counted_at: at.toISOString() });
const flour = item('flour', 20, 10, 'kg');

test('units convert inside a family only', () => {
  assert.equal(convertQuantity(500, 'g', 'kg'), 0.5);
  assert.equal(convertQuantity(3, 'dozen', 'piece'), 36);
  assert.equal(convertQuantity(1, 'kg', 'l'), null);
  assert.equal(convertQuantity(1, 'loaf', 'piece'), null);
  assert.equal(convertQuantity(2, 'loaf', 'loaf'), 2);
  assert.deepEqual(stockUnits('kg').map(([unit]) => unit), ['kg', 'g', 'oz', 'lb']);
  assert.deepEqual(stockUnits('loaf').map(([unit]) => unit), ['loaf']);
});

test('value comes from the pack price; never counted is not zero', () => {
  assert.equal(stockRow(flour, entry(2.5, 'kg'), now).value, 5);
  assert.equal(stockRow(flour, entry(500, 'g'), now).value, 1);
  assert.equal(stockRow(item('eggs', 3.6, 1, 'dozen'), entry(30, 'piece'), now).value, 9);
  const zero = stockRow(flour, entry(0, 'kg'), now);
  const never = stockRow(flour, undefined, now);
  assert.deepEqual([zero.state, zero.value], ['counted', 0]);
  assert.deepEqual([never.state, never.value], ['none', null]);
  const totals = stockTotals([zero, never, stockRow(flour, entry(1, 'kg'), now)]);
  assert.deepEqual([totals.counted, totals.never, totals.total, totals.todo], [2, 1, 2, 1]);
});

test('a price or pack change moves the value; a new kind of unit asks for a new count', () => {
  assert.equal(stockRow({ ...flour, purchase_price: 30 }, entry(1, 'kg'), now).value, 3);
  assert.equal(stockRow({ ...flour, purchase_quantity: 5 }, entry(1, 'kg'), now).value, 4);
  const changed = stockRow({ ...flour, purchase_unit: 'l' }, entry(1, 'kg', 2), now);
  assert.deepEqual([changed.state, changed.value, changed.low], ['unit', null, false]);
  assert.equal(stockTotals([changed]).unpriced, 1);
});

test('low means below the level, and buying fills it up in whole packs', () => {
  const row = (quantity, low, unit = 'kg') => stockRow(flour, entry(quantity, unit, low), now);
  assert.equal(row(5, 5).low, false);
  assert.equal(row(4.9, 5).low, true);
  assert.equal(packsToBuy(row(4.9, 5)), 1);
  assert.equal(packsToBuy(row(5, 25)), 2);
  assert.equal(packsToBuy(row(4, 25)), 3);
  assert.equal(packsToBuy(row(6, 5)), 0);
  // Out of it without a level: one pack. A level of 0 means the person doesn’t keep it
  assert.deepEqual([row(0, null).low, packsToBuy(row(0, null)), row(0, 0).low, row(1, null).low], [true, 1, false, false]);
  assert.equal(stockRow(flour, { quantity: null, unit: 'kg', low_level: 5, counted_at: null }, now).low, false);
  assert.deepEqual(sortRows([{ name: 'a', low: false }, { name: 'z', low: true }]).map(({ name }) => name), ['z', 'a']);
});

test('changing the unit keeps the low level and the saved amount, not a typed one', () => {
  assert.deepEqual(changeUnit({ quantity: 2, unit: 'kg', low_level: 1 }, 'g'), { quantity: 2000, unit: 'g', low_level: 1000 });
  assert.deepEqual(changeUnit({ quantity: 2, unit: 'kg', low_level: 1 }, 'g', { typed: true }), { quantity: 2, unit: 'g', low_level: 1000 });
  assert.deepEqual(changeUnit({ quantity: 2, unit: 'kg', low_level: 1 }, 'l'), { quantity: null, unit: 'l', low_level: null });
});

test('the date is the person’s own day', () => {
  assert.equal(localDate(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
  assert.equal(localDate(new Date(2027, 0, 1, 0, 1)), '2027-01-01');
  const lateNight = new Date(2026, 11, 23, 0, 20);
  assert.equal(stockRow(flour, entry(1, 'kg', null, new Date(2026, 11, 22, 23, 50)), lateNight).current, true);
  assert.equal(stockRow(flour, entry(1, 'kg', null, new Date(2026, 11, 22, 9, 0)), lateNight).current, false);
  assert.equal(dayText('2026-12-22', now), 'today');
  assert.equal(dayText('2026-12-21', now), 'yesterday');
  assert.equal(dayText('2026-12-15', now), 'Dec 15');
  assert.equal(dayText('2025-12-15', now), 'Dec 15, 2025');
});

test('a snapshot keeps counted items only, and changes are between neighbors', () => {
  const rows = [stockRow(flour, entry(2.5, 'kg'), now), stockRow(item('salt', 1, 1, 'kg'), undefined, now), stockRow({ ...item('oil', 9, 1, 'l') }, entry(1, 'kg'), now)];
  assert.deepEqual(snapshot(rows, now), { counted_on: '2026-12-22', total_value: 5, items: [{ name: 'flour', quantity: 2.5, unit: 'kg', value: 5 }, { name: 'oil', quantity: 1, unit: 'kg', value: null }] });
  assert.deepEqual(withChanges([{ counted_on: '2026-12-08', total_value: '10.10' }, { counted_on: '2026-12-22', total_value: '7.05' }, { counted_on: '2026-12-15', total_value: '9' }]).map(({ change }) => change), [-1.95, -1.1, null]);
});

const dish = (...lines) => ({ recipe_ingredients: lines.map(([ingredient, quantity, unit], index) => ({ id: String(index), ingredient, quantity, unit })) });

test('a batch comes off the count: waste included, never below 0, skipped items listed', () => {
  const onion = item('onion', 1, 1, 'kg', 20);
  const eggs = item('eggs', 3.6, 1, 'dozen');
  const salt = item('salt', 1, 500, 'g');
  const oil = item('oil', 9, 1, 'l');
  const stock = new Map([['flour', entry(1, 'kg')], ['onion', entry(2000, 'g')], ['eggs', entry(0.25, 'dozen')], ['salt', entry(500, 'g')]]);
  const { changes, skipped } = batchStock([{ dish: dish([flour, 350, 'g'], [onion, 400, 'g'], [eggs, 2, 'piece'], [salt, 1, 'tsp'], [oil, 1, 'tbsp'], [null, 1, 'g']), factor: 2 }], stock);
  assert.deepEqual(changes.map(({ name, before, used, after, short }) => [name, before, used, after, short]), [
    ['eggs', 0.25, 0.333333, 0, true], ['flour', 1, 0.7, 0.3, false], ['onion', 2000, 1000, 1000, false],
  ]);
  assert.deepEqual(skipped.map(({ name, reason }) => [name, reason]), [['oil', 'none'], ['salt', 'unit']]);
});

test('low stock joins a shopping list: one line, one rounding up', () => {
  const plan = [{ dish: { ...dish([flour, 4, 'kg']), cost: { main: { quantity: 1 } } }, makes: 1 }];
  const row = stockRow(flour, entry(5, 'kg', 10), now);
  // 0.4 of a pack for the batch and 0.5 for the shelf still fit in one bag
  assert.deepEqual(shoppingList(plan, [{ item: flour, packs: row.short }]).map(({ buy, need, left, low }) => [buy, need, left, low]), [['1 × 10 kg', '9 kg', '1 kg', true]]);
  assert.equal(shoppingList(plan, [{ item: flour, packs: 2 }])[0].buy, '3 × 10 kg');
  // Used by the spoon, bought by weight: the packs for the shelf stay on the list
  const spoon = shoppingList([{ dish: { ...dish([flour, 2, 'tsp']), cost: { main: { quantity: 1 } } }, makes: 1 }], [{ item: flour, packs: 2 }])[0];
  assert.deepEqual([spoon.buy, spoon.need, spoon.left, spoon.cost, spoon.check], ['2 × 10 kg', '20 kg + 2 tsp', '', 40, true]);
  const alone = shoppingList([], [{ item: flour, packs: row.short }]);
  assert.equal(alone[0].buy, '1 × 10 kg');
  assert.equal(shoppingTotal(alone).total, 20);
  assert.equal(shoppingList(plan)[0].low, undefined);
});

test('the shopping list address', () => {
  assert.deepEqual(readLowParam('a,b:3,c:0,a:2,,d:x'), [{ id: 'a', packs: null }, { id: 'b', packs: 3 }, { id: 'd', packs: null }]);
  assert.equal(lowParam([{ id: 'a', packs: null }, { id: 'b', packs: 3 }]), 'a,b:3');
});

test('waiting counts: newer ones from another device win, later typing is kept', () => {
  const early = entry(1, 'kg', null, new Date(2026, 11, 22, 9));
  const late = entry(2, 'kg');
  assert.deepEqual(stillWaiting({ a: early, b: late, c: early }, new Map([['a', late], ['b', early]])), { b: late, c: early });
  assert.deepEqual(afterSaving({ a: late, b: early }, { a: early, b: early }), { a: late });
  assert.equal(amountValue(0.30000000000000004), '0.3');
  assert.equal(amountValue(0), '0');
});

test('a count from the public page fits into a Library, or says why not', () => {
  const row = (name, fields = {}) => ({ name, price: '4.50', packQty: '1', packUnit: 'lb', quantity: '6', unit: 'lb', low: '', ...fields });
  const work = parseCount(JSON.stringify({ v: 1, savedAt: Date.now(), currency: 'USD', wanted: true, rows: [
    row('Butter'), row(' butter '), row('Flour', { price: '' }), row('Oil', { packUnit: 'gallon', unit: 'quart', quantity: '0', low: '2' }), row('Salt', { quantity: '' }), row('Milk', { packUnit: 'l', unit: 'ml' }), row('', {}), row('Bad', { unit: 'stone' }),
  ] }));
  assert.equal(work.rows.length, 7);
  const rows = importRows(work.rows, [{ id: 'lib-milk', name: 'Milk', purchase_unit: 'kg' }, { id: 'lib-flour', name: 'Flour', purchase_unit: 'kg' }], now);
  assert.deepEqual(rows.map(({ name, status }) => [name, status]), [['Butter', 'new'], ['butter', 'twice'], ['Flour', 'match'], ['Oil', 'new'], ['Salt', 'new'], ['Milk', 'unit']]);
  assert.deepEqual(rows[3].entry, { quantity: 0, unit: 'quart', low_level: 2, counted_at: now.toISOString() });
  assert.deepEqual([rows[4].entry.quantity, rows[4].entry.counted_at], [null, null]);
  assert.equal(parseCount('{"v":1,"rows":[]}'), null);
  assert.equal(parseCount('nope'), null);
  assert.equal(parseCount(JSON.stringify({ v: 1, savedAt: 0, rows: [row('a')] })), null);
});

test('the sum shown under a name always adds up', () => {
  const flour = { id: 'f', name: 'Flour', purchase_price: 100, purchase_quantity: 1, purchase_unit: 'kg' };
  const sum = (item, quantity, unit) => { const { price, size, sizeUnit } = stockSum(stockRow(item, { quantity, unit })); return [price, size, sizeUnit]; };
  assert.deepEqual(sum(flour, 10, 'kg'), [100, 1, 'kg']);
  assert.deepEqual(sum({ ...flour, purchase_quantity: 25, purchase_price: 50 }, 10, 'kg'), [2, 1, 'kg']);
  // $0.0025 a gram can't be shown, so the pack is
  assert.deepEqual(sum({ ...flour, purchase_price: 2.5 }, 1500, 'g'), [2.5, 1, 'kg']);
  assert.equal(stockSum(stockRow(flour, undefined)), null);
  assert.equal(stockSum(stockRow({ ...flour, purchase_price: null }, { quantity: 2, unit: 'kg' })), null);
});

test('low means under the level, not exactly at it', () => {
  const flour = { id: 'f', name: 'Flour', purchase_price: 2, purchase_quantity: 1, purchase_unit: 'kg' };
  assert.equal(stockRow(flour, { quantity: 2, unit: 'kg', low_level: 2 }).low, false);
  assert.equal(stockRow(flour, { quantity: 1.9, unit: 'kg', low_level: 2 }).low, true);
});
