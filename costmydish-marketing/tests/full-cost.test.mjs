import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dishSummary } from '../lib/food-cost.js';
import { EMPTY_EXTRAS, extrasAreValid, extrasFromRecord, extrasToRecord, fullCost, goalPrice, goalTarget, hasExtras, packagingIngredients, profitGoal, withFullCost, withoutGoal } from '../lib/full-cost.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);
const extras = { packaging: [{ name: 'Box', cost: '0.60', quantity: '1', per: 'item' }], labourMinutes: '20', labourRate: '15', overheadType: 'amount', overheadValue: '0.40' };

test('agreed check: $14 price, $4.20 ingredients → food cost 30%, real profit $3.80', () => {
  const full = fullCost(extras, { ingredientCost: 4.2, makes: 1, price: 14 });
  near(full.labour, 5);
  near(full.total, 10.2);
  near(full.realProfit, 3.8);
  assert.equal(full.breakEvenPrice, 10.2);
  assert.equal(dishSummary({ totalCost: 4.2, quantityMade: '1', targetPercent: '30', sellingPrice: '14' }).foodCostPercent, 30);
});

test('per item packaging follows the yield, per batch does not', () => {
  const packaging = [{ name: 'Liner', cost: '0.05', quantity: '2', per: 'item' }, { name: 'Tray', cost: '1', quantity: '', per: 'batch' }];
  const full = fullCost({ ...EMPTY_EXTRAS, packaging }, { ingredientCost: 6, makes: 12, price: 2 });
  near(full.packaging, 2.2);
  near(full.perItem, 8.2 / 12);
});

test('overhead as a percentage of ingredient cost', () => {
  near(fullCost({ ...EMPTY_EXTRAS, overheadType: 'percent', overheadValue: '10' }, { ingredientCost: 30, makes: 10 }).overhead, 3);
});

test('empty extras change nothing, and a saved rate alone is not an extra', () => {
  const full = fullCost(EMPTY_EXTRAS, { ingredientCost: 5, makes: 5, price: 2 });
  near(full.total, 5);
  near(full.realProfit, 1);
  assert.equal(fullCost(EMPTY_EXTRAS, { ingredientCost: 5, makes: 5 }).realProfit, null);
  assert.equal(hasExtras({ ...EMPTY_EXTRAS, labourRate: '15' }), false);
  assert.equal(hasExtras(extras), true);
});

test('bad values are flagged and never saved', () => {
  assert.equal(extrasAreValid(extras), true);
  assert.equal(extrasAreValid({ ...extras, labourMinutes: '-5' }), false);
  assert.equal(extrasAreValid({ ...extras, packaging: [{ name: 'Box', cost: '0,60', quantity: '', per: 'item' }] }), false);
});

test('round-trips through the database shape', () => {
  const record = extrasToRecord(extras);
  assert.deepEqual(record, { packaging: [{ name: 'Box', cost: 0.6, quantity: 1, per: 'item' }], labour_minutes: 20, labour_hourly_rate: 15, overhead_type: 'amount', overhead_value: 0.4, profit_type: null, profit_value: null, sizes: [], fees: [] });
  assert.deepEqual(extrasToRecord(extrasFromRecord(record)), record);
  assert.deepEqual(extrasFromRecord(null), EMPTY_EXTRAS);
  assert.equal(extrasToRecord({ ...EMPTY_EXTRAS, labourRate: '15', overheadValue: '2' }).labour_hourly_rate, null);
});

test('spots packaging added as an ingredient', () => {
  assert.deepEqual(packagingIngredients(['Cake box', 'Butter', 'Tea bags', 'Paper bags', 'Pizza boxes']), ['Cake box', 'Paper bags', 'Pizza boxes']);
});

// ---- The profit she wants ----

const percent = { ...EMPTY_EXTRAS, profitType: 'percent', profitValue: '40' };

test('a profit goal gives the price: a share of the price, or money on each one', () => {
  // 40% of $2.95 is $1.18, and $1.77 pays the cost
  assert.equal(goalPrice(1.77, profitGoal(percent)), 2.95);
  assert.equal(goalPrice(1.77, profitGoal({ ...percent, profitType: 'amount', profitValue: '1.50' })), 3.27);
  // A box of 6 carries the profit of 6
  assert.equal(goalPrice(10.62, { type: 'amount', value: 1.5 }, 6), 19.62);
  assert.equal(goalPrice(0, profitGoal(percent)), null);
  for (const [type, value] of [['percent', '100'], ['percent', '-5'], ['percent', ''], ['amount', 'x'], ['', '40'], [undefined, '40']]) assert.equal(profitGoal({ profitType: type, profitValue: value }), null);
  assert.equal(extrasAreValid({ ...percent, profitValue: '100' }), false);
  assert.equal(extrasAreValid({ ...percent, profitValue: '' }), true);
});

test('a profit goal is saved with the recipe and is not an extra cost', () => {
  assert.equal(hasExtras(percent), false);
  const record = extrasToRecord(percent);
  assert.deepEqual([record.profit_type, record.profit_value], ['percent', 40]);
  assert.deepEqual(profitGoal(extrasFromRecord(record)), { type: 'percent', value: 40 });
  assert.deepEqual(withoutGoal(percent), EMPTY_EXTRAS);
  // The phone app only has a food cost target: 12 cents of food in a $2.95 cookie
  assert.equal(goalTarget(0.12, 2.95), 4.07);
  assert.deepEqual([goalTarget(0.001, 5), goalTarget(3, 2), goalTarget(0, 2)], [1, 100, null]);
});

test('a saved recipe follows its profit goal, with and without other costs', () => {
  const format = (price, quantity = 24) => ({ quantity, price, target: 30, costPerUnit: 2.4 / quantity, status: 'good', foodCostPercent: 5 });
  const cost = (price) => { const main = format(price); return { totalCost: 2.4, formats: [main], main, missing: 0 }; };
  const plain = withFullCost(cost(null), percent);
  assert.deepEqual([plain.main.suggestedPrice, plain.pricedInFull, plain.goal], [0.17, false, { type: 'percent', value: 40 }]);
  const full = { ...percent, packaging: [{ name: 'Bag', cost: '0.60', quantity: '1', per: 'item' }] };
  assert.equal(withFullCost(cost(null), full).main.suggestedPrice, 1.17);
  assert.deepEqual([1.17, 1.13, 0.9, 0.5].map((price) => withFullCost(cost(price), full).main.status), ['good', 'warning', 'danger', 'loss']);
  // Without a goal nothing changes
  assert.equal(withFullCost(cost(1), EMPTY_EXTRAS).main.suggestedPrice, undefined);
});
