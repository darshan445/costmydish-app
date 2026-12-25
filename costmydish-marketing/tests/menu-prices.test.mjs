import assert from 'node:assert/strict';
import { test } from 'node:test';
import { menuPrice, menuPricesCsv, priceMenu } from '../lib/menu-prices.js';

test('prices round up to the chosen step', () => {
  // 3.20 ÷ 0.30 = 10.666…
  assert.equal(menuPrice(3.2, 30), 10.67);
  assert.equal(menuPrice(3.2, 30, '0.25'), 10.75);
  assert.equal(menuPrice(3.2, 30, '0.5'), 11);
  assert.equal(menuPrice(3.2, 30, '1'), 11);
  assert.equal(menuPrice(3.2, 30, 'x.95'), 10.95);
  // Already on the step, or just above .95
  assert.equal(menuPrice(3, 30, '1'), 10);
  assert.equal(menuPrice(3.285, 30, 'x.95'), 10.95);
  assert.equal(menuPrice(3.29, 30, 'x.95'), 11.95);
  assert.equal(menuPrice(0, 30), null);
  assert.equal(menuPrice(3, 0), null);
});

test('a menu of recipes: now, new, change and the average', () => {
  const { rows, averagePercent, count } = priceMenu([{ name: 'Burger, "XL"', cost: 3, price: 9 }, { name: 'Salad', cost: 2.5, price: null }, { name: 'Empty', cost: null, price: 5 }], 25, '0.01');
  assert.equal(rows[0].suggested, 12);
  assert.equal(rows[0].change, 3);
  assert.ok(Math.abs(rows[0].nowPercent - 33.333) < 0.01);
  assert.equal(rows[1].suggested, 10);
  assert.equal(rows[1].change, null);
  assert.equal(rows[2].suggested, null);
  assert.equal(count, 2);
  assert.equal(averagePercent, 25);
  assert.match(menuPricesCsv(rows), /"Burger, ""XL""",3\.00,9\.00,33\.3,12\.00,25\.0,9\.00/);
});
