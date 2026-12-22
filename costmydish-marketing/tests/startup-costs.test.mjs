import assert from 'node:assert/strict';
import test from 'node:test';
import { rangeText, STARTUPS, startupPlan, startupSources } from '../lib/startup-costs.js';

const plan = (kind) => {
  const { once, monthly, sale } = STARTUPS[kind];
  return startupPlan({ once: once.map((row) => row.start), monthly: monthly.map((row) => row.start), price: sale.price, cost: sale.cost, perMonth: sale.perMonth });
};

test('home bakery example, worked by hand', () => {
  // 500+500+500+300+500+100 = 2,400; 39+60 = 99 a month; 99 ÷ 5.50 = 18; 60 × 5.50 − 99 = 231; 2,400 ÷ 231 = 10.4
  assert.deepEqual(plan('home-bakery'), { setup: 2400, running: 99, reserve: 297, total: 2697, left: 5.5, breakEven: 18, monthlyProfit: 231, payback: 11 });
});

test('catering example, worked by hand', () => {
  // 1,149 a month ÷ 780 left per event = 1.47 → 2; 3 × 780 − 1,149 = 1,191; 9,200 ÷ 1,191 = 7.7
  const result = plan('catering');
  assert.deepEqual([result.setup, result.running, result.total, result.breakEven, result.monthlyProfit, result.payback], [9200, 1149, 12647, 2, 1191, 8]);
});

test('food truck example, worked by hand', () => {
  // 3,746 ÷ 8.50 = 440.7; 1,000 × 8.50 − 3,746 = 4,754; 68,500 ÷ 4,754 = 14.4
  const result = plan('food-truck');
  assert.deepEqual([result.setup, result.running, result.total, result.breakEven, result.monthlyProfit, result.payback], [68500, 3746, 79738, 441, 4754, 15]);
});

test('a price at or below cost never breaks even', () => {
  const result = startupPlan({ once: [100], monthly: [50], price: 5, cost: 5, perMonth: 10 });
  assert.equal(result.breakEven, null);
  assert.equal(result.payback, null);
});

test('blank costs count as nothing', () => {
  assert.equal(startupPlan({ once: [null, 100], monthly: [null], price: null, cost: 1, perMonth: 1 }).total, 100);
});

test('starting amounts sit inside the cited range, or at 0', () => {
  for (const { once, monthly } of Object.values(STARTUPS)) {
    for (const row of [...once, ...monthly]) {
      if (row.low != null && row.start !== 0) assert.ok(row.start >= row.low && row.start <= row.high, row.id);
      if (row.low != null) assert.ok(row.source, row.id);
    }
  }
  assert.equal(startupSources('food-truck').length, 3);
  assert.equal(rangeText({ low: 500, high: 1500 }), 'Usual range $500–$1,500');
});
