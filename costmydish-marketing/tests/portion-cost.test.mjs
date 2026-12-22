import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portionCost } from '../lib/food-cost.js';

const steak = { buyPrice: '11.99', buyQty: '1', buyUnit: 'lb', portionQty: '8', portionUnit: 'oz', wastePercent: '10', targetPercent: '30' };

test('portion cost = price ÷ pack × portion ÷ (1 − waste)', () => {
  const result = portionCost(steak);
  assert.equal(result.cost.toFixed(2), '6.66');
  assert.equal(result.portions, 1);
  assert.equal(result.price, 22.21);
});

test('whole packs give whole portions', () => {
  assert.equal(portionCost({ ...steak, portionQty: '4', wastePercent: '' }).portions, 4);
});

test('no result for blank, mixed-unit or impossible input', () => {
  assert.equal(portionCost({ ...steak, buyPrice: '' }).cost, null);
  assert.equal(portionCost({ ...steak, wastePercent: '100' }).cost, null);
  assert.match(portionCost({ ...steak, portionUnit: 'cup' }).error, /weight/);
});
