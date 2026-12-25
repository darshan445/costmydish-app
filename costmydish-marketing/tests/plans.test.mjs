import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overIngredientLimit, planLimits } from '../lib/plans.js';

const free = (libraryCount, newCount, editing) => overIngredientLimit({ tier: 'free', libraryCount, newCount, editing });

test('free: a saved recipe can be edited with ingredients the Library has, also above the limit', () => {
  assert.deepEqual([free(25, 0, true), free(20, 0, true), free(25, 1, true), free(20, 1, true), free(19, 1, true), free(19, 2, true)], [false, false, true, true, false, true]);
});

test('free: a new recipe keeps the limit as it was', () => {
  assert.deepEqual([free(20, 0, false), free(25, 0, false), free(19, 1, false), free(19, 2, false)], [false, true, false, true]);
});

test('Hobbyist stops at 50 ingredients, still edits what it has above that; Business has no limit', () => {
  const over = (tier, libraryCount, newCount, editing = false) => overIngredientLimit({ tier, libraryCount, newCount, editing });
  assert.deepEqual([over('hobbyist', 49, 1), over('hobbyist', 50, 1), over('hobbyist', 80, 0, true), over('business', 200, 9)], [false, true, false, false]);
  assert.deepEqual([planLimits('hobbyist').dishes, planLimits('business').quotes, planLimits(undefined).quotes], [15, Infinity, 2]);
});
