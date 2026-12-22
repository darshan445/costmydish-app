import assert from 'node:assert/strict';
import { test } from 'node:test';
import { restaurantProfit } from '../lib/restaurant-profit.js';

const month = { sales: 60000, opening: 6000, purchases: 18500, closing: 6500, labour: 19200, rent: 4800, utilities: 2100, otherFixed: 9600, fees: 1800 };

test('COGS, prime cost and profit', () => {
  const r = restaurantProfit(month);
  assert.equal(r.cogs, 18000);
  assert.equal(r.prime, 37200);
  assert.equal(r.profit, 4500);
  assert.equal(r.percent.prime, 62);
  assert.equal(r.percent.labour, 32);
  assert.equal(r.percent.profit, 7.5);
});

test('profit is zero at break-even sales', () => {
  for (const labourVariablePercent of [0, 40]) {
    const r = restaurantProfit({ ...month, labourVariablePercent });
    const scale = r.breakEven / month.sales;
    assert.ok(Math.abs(r.breakEven - r.variable * scale - r.fixed) < 1e-6);
  }
  assert.equal(Math.round(restaurantProfit(month).breakEven), 53284);
});

test('no sales, impossible stock and costs above sales', () => {
  assert.equal(restaurantProfit({ sales: 0 }), null);
  assert.equal(restaurantProfit({ sales: 100, opening: 0, purchases: 10, closing: 50 }), null);
  const loss = restaurantProfit({ sales: 100, purchases: 120, labour: 10 });
  assert.equal(loss.breakEven, null);
  assert.equal(loss.profit, -30);
});
