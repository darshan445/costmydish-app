import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PAID_PLANS, overIngredientLimit, planLimits, planOf, recipesFull, recipesUsed, unpricedFull } from '../lib/plans.js';

const free = (libraryCount, newCount, editing) => overIngredientLimit({ tier: 'free', libraryCount, newCount, editing });

test('free: a saved recipe can be edited with ingredients the Library has, also above the limit', () => {
  assert.deepEqual([free(25, 0, true), free(20, 0, true), free(25, 1, true), free(20, 1, true), free(19, 1, true), free(19, 2, true)], [false, false, true, true, false, true]);
});

test('free: a new recipe keeps the limit as it was', () => {
  assert.deepEqual([free(20, 0, false), free(25, 0, false), free(19, 1, false), free(19, 2, false)], [false, true, false, true]);
});

test('Hobbyist from the app stops at 50 ingredients, still edits what it has above that; Starter and Business have no limit', () => {
  const over = (tier, libraryCount, newCount, editing = false) => overIngredientLimit({ tier, libraryCount, newCount, editing });
  assert.deepEqual([over('hobbyist', 49, 1), over('hobbyist', 50, 1), over('hobbyist', 80, 0, true), over('starter', 200, 9), over('business', 200, 9)], [false, true, false, false, false]);
  assert.deepEqual([planLimits('hobbyist').dishes, planLimits('starter').dishes, planLimits('starter').quotes, planLimits('business').quotes, planLimits(undefined).quotes], [15, 10, 5, Infinity, 2]);
});

test('Starter is a hobbyist that paid on the website', () => {
  const plan = (subscription_tier, subscription_product_id = null) => planOf({ subscription_tier, subscription_product_id });
  assert.deepEqual([plan('hobbyist', 'pdt_123'), plan('hobbyist', 'costmydish_hobbyist_capped_monthly'), plan('hobbyist'), plan('business', 'pdt_123'), plan('free'), planOf(null)], ['starter', 'hobbyist', 'hobbyist', 'business', 'free', 'free']);
});

test('one count for recipes with and without prices; Hobbyist from the app keeps two', () => {
  const counts = { dishes: 2, unpriced: 1 };
  assert.deepEqual([recipesFull('free', counts), unpricedFull('free', counts), recipesFull('free', { dishes: 2, unpriced: 0 })], [true, true, false]);
  assert.deepEqual([recipesUsed('starter', { dishes: 6, unpriced: 3 }), recipesFull('starter', { dishes: 6, unpriced: 3 }), unpricedFull('starter', { dishes: 10, unpriced: 0 })], [9, false, true]);
  assert.deepEqual([recipesFull('hobbyist', { dishes: 14, unpriced: 15 }), unpricedFull('hobbyist', { dishes: 14, unpriced: 15 }), unpricedFull('hobbyist', { dishes: 15, unpriced: 3 })], [false, true, false]);
  assert.deepEqual([recipesFull('business', { dishes: 900, unpriced: 900 }), unpricedFull('business', { dishes: 900, unpriced: 900 })], [false, false]);
});

test('prices on the website', () => {
  assert.deepEqual(Object.values(PAID_PLANS).map(({ name, monthly, annual, annualPerMonth, savingsPercent }) => [name, monthly, annual, annualPerMonth, savingsPercent]), [['Starter', '$7.99', '$71.99', '$6.00', 25], ['Business', '$19.99', '$179.99', '$15.00', 25]]);
});
