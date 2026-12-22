import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertMeasure, kitchenChartHtml, measureText, OVEN_ROWS, panFactor, SPOON_ITEMS, VOLUME_ROWS } from '../lib/kitchen-chart.js';

const near = (a, b, t = 0.01) => assert.ok(Math.abs(a - b) <= t, `${a} is not ${b}`);

test('volume, weight, and between them for an ingredient', () => {
  near(convertMeasure(3, 'tsp', 'tbsp'), 1);
  near(convertMeasure(2, 'cup', 'ml'), 480);
  near(convertMeasure(1, 'lb', 'g'), 453.59);
  near(convertMeasure(100, 'g', 'tbsp', 'butter'), 7.05, 0.02);
  near(convertMeasure(2, 'tbsp', 'g', 'granulated-sugar'), 25);
  near(convertMeasure(1, 'tsp', 'g', 'salt'), 6);
  assert.equal(convertMeasure(100, 'g', 'tbsp'), null);
  assert.equal(convertMeasure(null, 'g', 'kg'), null);
});

test('volume table agrees with the converter', () => {
  for (const [tsp, , , , ml] of VOLUME_ROWS) near(convertMeasure(parseFloat(tsp), 'tsp', 'ml'), parseFloat(ml));
});

test('oven rows are within 7 °C of the exact conversion, fan 20 °C lower', () => {
  for (const [f, c, fan] of OVEN_ROWS) {
    near(((parseFloat(f) - 32) * 5) / 9, parseFloat(c), 7);
    assert.equal(parseFloat(c) - parseFloat(fan), 20);
  }
});

test('pans, text and the print page', () => {
  near(panFactor('r8', 'r9'), 1.266);
  near(panFactor('s8', 'q13'), 1.83);
  assert.equal(measureText(1234.5), '1,235');
  assert.equal(measureText(7.054), '7.05');
  const html = kitchenChartHtml();
  assert.ok(SPOON_ITEMS.every((item) => html.includes(item.name)));
});
