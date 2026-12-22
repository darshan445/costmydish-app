import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MARKUP_PAIRS, marginFromMarkup, markupFromMargin, percentText, solveMarkup } from '../lib/markup.js';

test('any two values give the same answer', () => {
  const known = { cost: 4, price: 10, markup: 150, profit: 6 };
  for (const [pair] of MARKUP_PAIRS) {
    const [a, b] = pair.split('-');
    const r = solveMarkup(pair, known[a], known[b]);
    for (const key of Object.keys(known)) assert.ok(Math.abs(r[key] - known[key]) < 1e-9, `${pair} ${key}`);
    assert.ok(Math.abs(r.margin - 60) < 1e-9);
  }
});

test('margin and markup convert both ways', () => {
  assert.equal(marginFromMarkup(100), 50);
  assert.equal(markupFromMargin(50), 100);
  assert.equal(percentText(marginFromMarkup(50)), '33.3%');
  assert.equal(percentText(markupFromMargin(70)), '233.3%');
  assert.equal(markupFromMargin(100), null);
  assert.ok(Math.abs(marginFromMarkup(markupFromMargin(37)) - 37) < 1e-9);
});

test('impossible or missing values', () => {
  assert.equal(solveMarkup('price-profit', 10, 12), null);
  assert.equal(solveMarkup('profit-markup', 10, 0), null);
  assert.equal(solveMarkup('cost-markup', 0, 50), null);
  assert.equal(solveMarkup('cost-price', 5, null), null);
  assert.equal(solveMarkup('cost-price', 10, 8).profit, -2);
});
