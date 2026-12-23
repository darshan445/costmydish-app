import assert from 'node:assert/strict';
import { test } from 'node:test';
import { overIngredientLimit } from '../lib/plans.js';

const free = (libraryCount, newCount, editing) => overIngredientLimit({ isFree: true, libraryCount, newCount, editing });

test('free: a saved dish can be edited with ingredients the Library has, also above the limit', () => {
  assert.deepEqual([free(25, 0, true), free(20, 0, true), free(25, 1, true), free(20, 1, true), free(19, 1, true), free(19, 2, true)], [false, false, true, true, false, true]);
});

test('free: a new dish keeps the limit as it was', () => {
  assert.deepEqual([free(20, 0, false), free(25, 0, false), free(19, 1, false), free(19, 2, false)], [false, true, false, true]);
});

test('paid plans have no such limit here', () => {
  assert.equal(overIngredientLimit({ isFree: false, libraryCount: 200, newCount: 9, editing: false }), false);
});
