import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parLevel } from '../lib/par-level.js';

test('par level and order quantity', () => {
  assert.deepEqual(parLevel({ weeklyUse: 64, safetyPercent: 25, deliveries: 2, onHand: 14 }), { par: 40, exact: 40, order: 26 });
  assert.equal(parLevel({ weeklyUse: 5, safetyPercent: 20, deliveries: 2, onHand: 1 }).par, 3);
  assert.equal(parLevel({ weeklyUse: 5, deliveries: 1, onHand: 8 }).order, 0);
  assert.equal(parLevel({ weeklyUse: 0, deliveries: 1 }), null);
  assert.equal(parLevel({ weeklyUse: 5, deliveries: 0 }), null);
});
