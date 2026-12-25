import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PENDING_DISH_MAX_AGE_MS,
  dashboardUnit,
  hasSaveableStart,
  normalizePendingDish,
  parsePendingDish,
  pendingDishSummary,
  serializePendingDish,
} from '../lib/pending-dish.js';

const butter = { name: 'Butter', buyPrice: '8', buyQty: '1', buyUnit: 'kg', useQty: '150', useUnit: 'g', wastePercent: '' };
const flour = { name: 'Flour', buyPrice: '2.50', buyQty: '1', buyUnit: 'kg', useQty: '250', useUnit: 'g', wastePercent: '' };
const eggs = { name: 'Eggs', buyPrice: '0.30', buyQty: '1', buyUnit: 'each', useQty: '2', useUnit: 'each', wastePercent: '' };
const dish = { name: 'Brownies', yieldQty: '12', yieldUnit: 'piece', targetPercent: '30', sellingPrice: '', ingredients: [butter, flour, eggs] };

test('round-trips a recipe with its currency and page', () => {
  const now = 5_000_000;
  const raw = serializePendingDish({ dish, currencyCode: 'GBP', fromPath: '/food-cost-calculator' }, now);
  assert.equal(JSON.parse(raw).v, 1);
  assert.deepEqual(parsePendingDish(raw, now), {
    dish, currencyCode: 'GBP', fromPath: '/food-cost-calculator', source: 'calculator', savedAt: now,
  });
});

test('keeps example recipes marked as examples', () => {
  const now = 5_000_000;
  const raw = serializePendingDish({ dish, currencyCode: 'USD', fromPath: '/pricing/brownies', source: 'example' }, now);
  assert.equal(parsePendingDish(raw, now).source, 'example');
});

test('drops old, unreadable, other-version and empty records', () => {
  const now = 5_000_000;
  const old = serializePendingDish({ dish, currencyCode: 'USD', fromPath: '/' }, now - PENDING_DISH_MAX_AGE_MS - 1);
  assert.equal(parsePendingDish(old, now), null);
  assert.equal(parsePendingDish('{nope', now), null);
  assert.equal(parsePendingDish(JSON.stringify({ v: 2, savedAt: now, dish }), now), null);
  const empty = serializePendingDish({ dish: { name: '', ingredients: [{ ...butter, name: '' }] }, currencyCode: 'USD' }, now);
  assert.equal(parsePendingDish(empty, now), null);
});

test('reads the unversioned record stored before', () => {
  const now = 5_000_000;
  const legacy = JSON.stringify({ dish, currencyCode: 'EUR', fromPath: '/pricing/cookies', autoSave: false, savedAt: now });
  const parsed = parsePendingDish(legacy, now);
  assert.equal(parsed.source, 'example');
  assert.equal(parsed.currencyCode, 'EUR');
  assert.equal(parsed.dish.ingredients.length, 3);
});

test('leaves units the dashboard does not offer empty instead of guessing', () => {
  assert.equal(dashboardUnit('kg'), 'kg');
  assert.equal(dashboardUnit('loaf'), 'loaf');
  assert.equal(dashboardUnit('stick'), '');
  assert.equal(dashboardUnit(undefined), '');
  const odd = normalizePendingDish({ ...dish, yieldUnit: 'tray', ingredients: [{ ...butter, buyUnit: 'stick', useUnit: 'g' }] });
  assert.equal(odd.ingredients[0].buyUnit, '');
  assert.equal(odd.ingredients[0].useUnit, 'g');
  assert.equal(odd.ingredients[0].name, 'Butter');
  assert.equal(odd.yieldUnit, 'piece');
});

test('offers saving once there is a name or a costed ingredient', () => {
  assert.equal(hasSaveableStart({ name: '', ingredients: [] }), false);
  assert.equal(hasSaveableStart({ name: 'Soup', ingredients: [] }), true);
  assert.equal(hasSaveableStart({ name: '', ingredients: [butter] }), true);
  assert.equal(hasSaveableStart({ name: '', ingredients: [{ ...butter, buyPrice: '' }] }), false);
});

test('summary uses the calculator maths', () => {
  const summary = pendingDishSummary(dish);
  // 8 × 0.15 + 2.5 × 0.25 + 0.3 × 2 = 1.2 + 0.625 + 0.6 = 2.425, over 12 pieces
  assert.equal(summary.ingredientCount, 3);
  assert.ok(Math.abs(summary.totalCost - 2.425) < 1e-9);
  assert.ok(Math.abs(summary.costPerUnit - 2.425 / 12) < 1e-9);
  assert.equal(summary.unitWord, 'piece');
  assert.equal(summary.name, 'Brownies');
});

test('summary has no cost per unit when nothing is costed', () => {
  const summary = pendingDishSummary({ ...dish, ingredients: [{ ...butter, buyPrice: '' }] });
  assert.equal(summary.costPerUnit, null);
  assert.equal(summary.ingredientCount, 1);
});
