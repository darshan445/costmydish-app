import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INGREDIENTS } from '../lib/baking-conversions.js';
import { convertToCups, cupMeasure } from '../lib/grams-to-cups.js';

const item = (slug) => INGREDIENTS.find((entry) => entry.slug === slug);

test('cups as real measures', () => {
  assert.equal(cupMeasure(1), '1 cup');
  assert.equal(cupMeasure(1.5), '1½ cups');
  assert.equal(cupMeasure(2 / 3), '⅔ cup');
  assert.equal(cupMeasure(100 / 120), '¾ cup + 1 tbsp + 1 tsp');
  assert.equal(cupMeasure(0.125), '2 tbsp');
  assert.equal(cupMeasure(1 / 48), '1 tsp');
  assert.equal(cupMeasure(1.5 / 48), '1½ tsp');
  assert.equal(cupMeasure(0.001), 'less than ⅛ tsp');
  assert.equal(cupMeasure(0.999), '1 cup');
});

test('grams and ounces of real ingredients', () => {
  assert.equal(convertToCups(240, 'g', item('all-purpose-flour')).measure, '2 cups');
  assert.equal(convertToCups(100, 'g', item('granulated-sugar')).measure, '½ cup');
  assert.equal(convertToCups(8, 'oz', item('butter')).measure, '1 cup');
  assert.equal(convertToCups(0, 'g', item('butter')), null);
});

test('the measure is within half a teaspoon of the exact amount', () => {
  const glyphs = { '¼': 0.25, '⅓': 1 / 3, '½': 0.5, '⅔': 2 / 3, '¾': 0.75 };
  const tsp = { cup: 48, cups: 48, tbsp: 3, tsp: 1 };
  const read = (text) => text.split(' + ').reduce((sum, part) => {
    const [, digits, glyph, unit] = part.match(/^(\d*)(.?) (\w+)$/u);
    return sum + (Number(digits || 0) + (glyphs[glyph] ?? 0)) * tsp[unit];
  }, 0);
  for (const entry of INGREDIENTS) {
    for (const grams of [50, 100, 150, 200, 250, 500, 333]) {
      const r = convertToCups(grams, 'g', entry);
      assert.ok(Math.abs(read(r.measure) - r.cups * 48) <= 0.26, `${entry.slug} ${grams} ${r.measure}`);
    }
  }
});
