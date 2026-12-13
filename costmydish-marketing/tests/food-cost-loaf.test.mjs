import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compatibleUnitOptions, defaultUsedUnit, ingredientLineCost } from '../lib/food-cost.js';

const cents = (n) => Math.round(n * 100) / 100;

test('loaf is costed against loaf', () => {
  const half = ingredientLineCost({ buyPrice: '3.49', buyQty: '1', buyUnit: 'loaf', useQty: '0.5', useUnit: 'loaf', wastePercent: '' });
  assert.equal(cents(half.cost), 1.75);
  assert.equal(half.error, null);
  const oneOfFour = ingredientLineCost({ buyPrice: '10', buyQty: '4', buyUnit: 'loaf', useQty: '1', useUnit: 'loaf', wastePercent: '' });
  assert.equal(cents(oneOfFour.cost), 2.5);
});

test('loaf never converts to piece', () => {
  const line = ingredientLineCost({ buyPrice: '3.49', buyQty: '1', buyUnit: 'loaf', useQty: '2', useUnit: 'piece', wastePercent: '' });
  assert.equal(line.cost, null);
  assert.match(line.error, /loaf only works with loaf/);
});

test('used-unit choices keep loaf apart from piece, each and dozen', () => {
  assert.deepEqual(compatibleUnitOptions('loaf')[0].units, [['loaf', 'loaf']]);
  assert.deepEqual(compatibleUnitOptions('piece')[0].units.map(([value]) => value), ['piece', 'each', 'dozen']);
  assert.equal(defaultUsedUnit('loaf'), 'loaf');
});
