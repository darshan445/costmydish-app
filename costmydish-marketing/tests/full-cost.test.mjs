import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dishSummary } from '../lib/food-cost.js';
import { EMPTY_EXTRAS, extrasAreValid, extrasFromRecord, extrasToRecord, fullCost, hasExtras, packagingIngredients } from '../lib/full-cost.js';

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
  assert.deepEqual(record, { packaging: [{ name: 'Box', cost: 0.6, quantity: 1, per: 'item' }], labour_minutes: 20, labour_hourly_rate: 15, overhead_type: 'amount', overhead_value: 0.4 });
  assert.deepEqual(extrasToRecord(extrasFromRecord(record)), record);
  assert.deepEqual(extrasFromRecord(null), EMPTY_EXTRAS);
  assert.equal(extrasToRecord({ ...EMPTY_EXTRAS, labourRate: '15', overheadValue: '2' }).labour_hourly_rate, null);
});

test('spots packaging added as an ingredient', () => {
  assert.deepEqual(packagingIngredients(['Cake box', 'Butter', 'Tea bags', 'Paper bags', 'Pizza boxes']), ['Cake box', 'Paper bags', 'Pizza boxes']);
});
