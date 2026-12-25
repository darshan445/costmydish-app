import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullCost, withFullCost } from '../lib/full-cost.js';
import { roundPriceUp } from '../lib/food-cost.js';
import { addToReport, dishImpact, priceMoves } from '../lib/price-impact.js';

const lib = (id, name, price, size, unit, waste = 0) => ({ id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: waste });
const uses = (ingredient, quantity, unit) => ({ quantity, unit, ingredient });
/** A dish as loadDishes gives it. formats: [[id, quantity, price, unit name]] */
function dish(id, rows, formats, extras = null, { missing = 0, target = 30 } = {}) {
  const total = rows.reduce((sum, [item, share]) => sum + (item.purchase_price / item.purchase_quantity) * share, 0);
  const list = formats.map(([formatId, quantity, price, unitName = 'piece']) => ({ id: formatId, quantity, price, unitName, unitLabel: null, target, costPerUnit: total / quantity, suggestedPrice: roundPriceUp(total / quantity / (target / 100)) }));
  return { id, name: id, extras, recipe_ingredients: rows.map(([item, share]) => uses(item, share, item.purchase_unit)), cost: withFullCost({ totalCost: total, missing, main: list[0], formats: list }, extras) };
}
const extras = (patch = {}) => ({ packaging: [{ name: 'Bag', cost: '0.60', quantity: '1', per: 'item' }], labourMinutes: '60', labourRate: '20', overheadType: 'amount', overheadValue: '2', ...patch });

// The test bakery: 25 lb flour, 1 lb butter, 24 eggs
const OLD = { flour: lib('flour', 'Bread flour', 18.99, 25, 'lb'), butter: lib('butter', 'Unsalted butter', 4.37, 1, 'lb'), eggs: lib('eggs', 'Eggs', 7.98, 24, 'piece') };
const NEW = { flour: { ...OLD.flour, purchase_price: 21.49 }, butter: { ...OLD.butter, purchase_price: 5.29 }, eggs: { ...OLD.eggs, purchase_price: 8.98 } };
const LB = 453.592;
const cookieRows = (from) => [[from.flour, 360 / LB], [from.butter, 226.8 / LB], [from.eggs, 2]];

test('profit counts packaging and labor, and the new price keeps the same amount', () => {
  const [cookies] = dishImpact([dish('cookies', cookieRows(NEW), [['f', 24, 2.07]], extras())], { before: OLD });
  const food = (from) => (from.flour.purchase_price / 25) * (360 / LB) + from.butter.purchase_price * (226.8 / LB) + (from.eggs.purchase_price / 24) * 2;
  const cost = (from) => (food(from) + 24 * 0.6 + 22) / 24;
  assert.ok(Math.abs(cookies.cost.before - cost(OLD)) < 1e-9 && Math.abs(cookies.cost.after - cost(NEW)) < 1e-9);
  assert.deepEqual([cookies.full, cookies.each, cookies.profit.before.toFixed(2), cookies.profit.after.toFixed(2)], [true, true, (2.07 - cost(OLD)).toFixed(2), (2.07 - cost(NEW)).toFixed(2)]);
  const { offer, earned } = cookies.formats[0];
  assert.deepEqual([offer.price, offer.keeps], [2.1, true]);
  // At that price one earns what it did, never less, and at most a cent more
  assert.ok(offer.price - cost(NEW) >= earned - 1e-9 && offer.price - cost(NEW) < earned + 0.01);
});

test('a new price is only offered when 5% of the profit is gone', () => {
  const at = (price, sold) => dishImpact([dish('d', [[lib('a', 'A', price, 1, 'kg'), 1]], [['f', 1, sold]])], { before: { a: lib('a', 'A', 10, 1, 'kg') } })[0].formats[0].offer;
  // $20 − $10 leaves $10: 49 cents is under 5%, 50 cents is 5%
  assert.equal(at(10.49, 20), null);
  assert.deepEqual(at(10.5, 20), { price: 20.5, keeps: true });
  // Cheaper: never an offer to change the price
  assert.equal(at(8, 20), null);
});

test('a recipe that lost money already gets the price that covers everything', () => {
  const [cookies] = dishImpact([dish('cookies', cookieRows(NEW), [['f', 24, 1.5]], extras())], { before: OLD });
  assert.ok(cookies.profit.before < 0);
  const { offer } = cookies.formats[0];
  assert.equal(offer.keeps, false);
  assert.ok(offer.price > cookies.cost.after);
});

test('overhead as a share of the ingredients grows with them', () => {
  const costs = extras({ overheadType: 'percent', overheadValue: '10', packaging: [], labourMinutes: '' });
  const [cake] = dishImpact([dish('cake', [[lib('a', 'A', 12, 1, 'kg'), 1]], [['f', 1, 20, 'whole']], costs)], { before: { a: lib('a', 'A', 10, 1, 'kg') } });
  assert.deepEqual([cake.cost.before, cake.cost.after].map((value) => value.toFixed(2)), ['11.00', '13.20']);
  assert.equal(cake.formats[0].offer.price, 22.2);
  assert.equal(fullCost(costs, { ingredientCost: 12, makes: 1, price: null }).total.toFixed(2), '13.20');
});

test('every way a recipe is sold gets its own price', () => {
  const [pie] = dishImpact([dish('pie', [[lib('a', 'A', 16, 1, 'kg'), 1]], [['slice', 8, 3, 'slice'], ['whole', 1, 20, 'whole']])], { before: { a: lib('a', 'A', 8, 1, 'kg') } });
  assert.deepEqual(pie.formats.map(({ id, offer }) => [id, offer.price]), [['slice', 4], ['whole', 28]]);
  assert.deepEqual([pie.unitName, pie.profit.before, pie.profit.after], ['slice', 2, 1]);
});

test('no profit is shown when it isn’t known', () => {
  const now = lib('a', 'A', 12, 1, 'kg');
  const before = { a: lib('a', 'A', 10, 1, 'kg') };
  const [unpriced] = dishImpact([dish('d', [[now, 1]], [['f', 1, null]])], { before });
  assert.deepEqual([unpriced.profit, unpriced.formats, unpriced.cost], [null, [], { before: 10, after: 12 }]);
  const [missing] = dishImpact([dish('d', [[now, 1]], [['f', 1, 20]], null, { missing: 1 })], { before });
  assert.deepEqual([missing.missing, missing.profit, missing.formats[0].offer], [true, null, null]);
  const [broken] = dishImpact([{ ...dish('d', [[now, 1]], [['f', 1, 20]]), recipe_ingredients: [uses({ ...now, purchase_unit: 'piece' }, 1, 'kg')] }], { before });
  assert.deepEqual([broken.broken, broken.profit, broken.formats[0].offer], [true, null, null]);
  // Without packaging or labor it isn't called the real profit
  assert.equal(dishImpact([dish('d', [[now, 1]], [['f', 1, 20]])], { before })[0].full, false);
});

test('changes under a cent an item are shown for the batch; recipes that lost most come first', () => {
  const now = lib('a', 'A', 10.4, 1, 'kg');
  const before = { a: lib('a', 'A', 10, 1, 'kg') };
  const candy = dish('candy', [[now, 1]], [['c', 100, 1]]);
  const cake = dish('cake', [[now, 1]], [['k', 1, 14, 'whole']]);
  const other = dish('other', [[lib('b', 'B', 1, 1, 'kg'), 1]], [['o', 1, 5]]);
  const impact = dishImpact([candy, other, cake], { before });
  assert.deepEqual(impact.map(({ id, each }) => [id, each]), [['cake', true], ['candy', false]]);
  assert.deepEqual([impact[1].cost.before, impact[1].profit.before].map(Math.round), [10, 90]);
});

test('a changed price settles it, taking it back offers it again', () => {
  const before = { a: lib('a', 'A', 10, 1, 'kg') };
  const cake = dish('cake', [[lib('a', 'A', 12, 1, 'kg'), 1]], [['f', 1, 20, 'whole']]);
  const report = addToReport(null, [before.a], [cake, dish('other', [[lib('b', 'B', 1, 1, 'kg'), 1]], [['o', 1, 5]])]);
  assert.deepEqual(report, { before, start: { f: 20 } });
  const [settled] = dishImpact([cake], report, { f: 22 });
  assert.deepEqual([settled.formats[0].offer, settled.formats[0].changed, settled.formats[0].from, settled.profit], [null, true, 20, { before: 10, after: 10 }]);
  assert.equal(dishImpact([cake], report, { f: 20 })[0].formats[0].offer.price, 22);
  // After a reload the dish itself has the new price
  const reloaded = dish('cake', [[lib('a', 'A', 12, 1, 'kg'), 1]], [['f', 1, 22, 'whole']]);
  assert.deepEqual([dishImpact([reloaded], report)[0].formats[0].changed, dishImpact([reloaded], report)[0].formats[0].offer], [true, null]);
  // A second rise counts from what she earned at first
  const again = addToReport(report, [lib('a', 'A', 12, 1, 'kg')], [reloaded]);
  assert.deepEqual(again, report);
  const dearer = dish('cake', [[lib('a', 'A', 13, 1, 'kg'), 1]], [['f', 1, 22, 'whole']]);
  assert.equal(dishImpact([dearer], again)[0].formats[0].offer.price, 23);
});

test('what got dearer or cheaper, for the same amount', () => {
  const library = [NEW.butter, { ...NEW.flour, purchase_price: 8, purchase_quantity: 10 }, OLD.eggs];
  assert.deepEqual(priceMoves({ before: OLD }, library).map(({ name, percent }) => [name, percent.toFixed(1)]), [['Unsalted butter', '21.1'], ['Bread flour', '5.3']]);
  // Weight to pieces can't be compared, a deleted item isn't there
  assert.deepEqual(priceMoves({ before: { eggs: OLD.eggs, butter: OLD.butter } }, [{ ...OLD.eggs, purchase_unit: 'lb' }]), []);
});
