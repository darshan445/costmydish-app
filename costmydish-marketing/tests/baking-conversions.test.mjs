import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHART_ONLY, INGREDIENTS, cupsToGrams, getIngredient } from '../lib/baking-conversions.js';

test('half a cup of butter is one 113 g stick, a cup is 227 g', () => {
  const butter = getIngredient('butter');
  assert.equal(cupsToGrams(0.5, butter), 113);
  assert.equal(cupsToGrams(1, butter), 227);
});

test('chart-only rows do not repeat an ingredient that has a page', () => {
  const slugs = [...INGREDIENTS, ...CHART_ONLY].map((item) => item.slug);
  assert.equal(new Set(slugs).size, slugs.length);
});
