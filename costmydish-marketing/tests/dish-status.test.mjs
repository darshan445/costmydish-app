import assert from 'node:assert/strict';
import test from 'node:test';
import { dishStatus, NOT_COUNTED } from '../lib/dish-status.js';
import { thinStoreMargin } from '../lib/store-margin.js';

const format = (status, foodCostPercent = 25) => ({ status, foodCostPercent, target: 30 });
const LABOR = { packaging: [], labourMinutes: '30', labourRate: '20', overheadType: 'amount', overheadValue: '' };
const dish = (formats, { missing = 0, extras = LABOR, ...rest } = {}) => ({ extras, cost: { formats, missing }, ...rest });
const key = (...args) => { const { key: name, label } = dishStatus(dish(...args)); return [name, label]; };

test('one status for every screen, the worst news first', () => {
  // The report: Home said "Selling at a loss" while the same dish below said "1 without a cost"
  assert.deepEqual(key([format('loss', 120)], { missing: 1 }), ['loss', 'Losing money']);
  assert.deepEqual(key([format('good')], { missing: 1 }), ['unfinished', '1 without a cost']);
  assert.deepEqual(key([format('good'), format('danger', 50)]), ['over', 'Over target']);
  assert.deepEqual(key([format('warning', 33)]), ['over', 'Slightly over target']);
  assert.deepEqual(key([format('good')]), ['good', 'On target']);
});

test('no good news while labor and packaging are missing; 0 minutes says there are none', () => {
  assert.deepEqual(key([format('good')], { extras: null }), ['unfinished', NOT_COUNTED]);
  assert.deepEqual(key([format('good')], { extras: { ...LABOR, labourMinutes: '0', labourRate: '' } }), ['good', 'On target']);
  assert.deepEqual(key([format('good')], { extras: null, extrasFailed: true })[0], 'unfinished');
  // Over target on ingredients alone is over target with more costs too
  assert.equal(key([format('danger', 50)], { extras: null })[0], 'over');
});

test('a recipe without a price, and a frosting that only goes into others', () => {
  assert.deepEqual(key([format(null)]), ['unfinished', 'No price yet']);
  assert.deepEqual(key([format(null)], { usedIn: [{ id: 'cake' }] }), ['unfinished', 'Used in other recipes']);
  assert.equal(dishStatus(dish([format(null)])).urgent, false);
  assert.equal(dishStatus(dish([format('good')], { missing: 2 })).urgent, true);
});

test('wholesale: says so when the store keeps too little', () => {
  // $1.90 of $2.07 leaves 8.2%; 70% of $2.07 is $1.449, and one costs $1.67
  const thin = thinStoreMargin({ wholesale: 1.9, retail: 2.07, cost: 1.67 });
  assert.equal(thin.percent.toFixed(1), '8.2');
  assert.deepEqual([thin.price, thin.belowCost], [1.44, true]);
  assert.equal(thinStoreMargin({ wholesale: 5, retail: 10, cost: 3 }), null);
  assert.equal(thinStoreMargin({ wholesale: 7, retail: 10, cost: 3 }), null);
  assert.deepEqual(thinStoreMargin({ wholesale: 8, retail: 10, cost: 3 }), { percent: 19.999999999999996, price: 7, belowCost: false });
  assert.equal(thinStoreMargin({ wholesale: 8, retail: null, cost: 3 }), null);
  assert.equal(thinStoreMargin({ wholesale: 12, retail: 10, cost: 3 }), null);
});
