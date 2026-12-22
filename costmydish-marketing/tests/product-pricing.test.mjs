import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildUpPrice, priceResult, sellingPrice } from '../lib/product-pricing.js';

test('builds wholesale and retail from materials, packaging and time', () => {
  const result = buildUpPrice({ materials: 1.2, packaging: 0.4, minutes: 10, hourlyRate: 18, overheadPercent: 15, profitPercent: 30, retailMultiplier: 2 });
  assert.equal(result.labour, 3);
  assert.equal(result.cost.toFixed(2), '5.29');
  assert.equal(result.wholesale.price.toFixed(2), '6.88');
  assert.equal(result.retail.price.toFixed(2), '13.75');
  assert.equal(result.wholesale.markup.toFixed(1), '30.0');
});

test('selling price from a cost, by margin or by profit', () => {
  assert.equal(sellingPrice({ cost: 8, marginPercent: 20 }), 10);
  assert.equal(sellingPrice({ cost: 8, method: 'profit', profitAmount: 2 }), 10);
  assert.equal(sellingPrice({ cost: 8, marginPercent: 100 }), null);
});

test('margin is profit over price, markup is profit over cost', () => {
  assert.deepEqual(priceResult(8, 10), { price: 10, profit: 2, margin: 20, markup: 25 });
  assert.equal(priceResult(0, 5).markup, null);
});
