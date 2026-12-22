import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertYeast, doughForSize, doughRecipe, gramsText, STYLES } from '../lib/dough.js';

const near = (a, b, tolerance = 0.01) => assert.ok(Math.abs(a - b) < tolerance, `${a} is not ${b}`);

test('weights add up to the dough asked for', () => {
  const r = doughRecipe({ balls: 4, ballWeight: 250, hydration: 60, salt: 3 });
  near(r.flour, 613.5, 0.05);
  near(r.water, 368.1, 0.05);
  near(r.salt, 18.4, 0.05);
  near(r.flour + r.water + r.salt, 1000);
});

test('starter flour and water are counted', () => {
  const r = doughRecipe({ balls: 1, ballWeight: 1700, hydration: 68, salt: 2, starter: 20 });
  // 1000 g total flour, 200 g starter = 100 g flour + 100 g water
  near(r.flourTotal, 1000);
  near(r.flour, 900);
  near(r.water, 580);
  near(r.flour + r.water + r.starter + r.salt, 1700);
  const stiff = doughRecipe({ balls: 1, ballWeight: 1700, hydration: 68, salt: 2, starter: 30, starterHydration: 50 });
  near(stiff.starterFlour, 200);
  near(stiff.starterWater, 100);
});

test('extra dough, impossible starters and blanks', () => {
  near(doughRecipe({ balls: 2, ballWeight: 500, hydration: 60, extra: 2 }).total, 1020);
  assert.equal(doughRecipe({ balls: 1, ballWeight: 500, hydration: 60, starter: 150 }), null);
  assert.equal(doughRecipe({ balls: 0, ballWeight: 500, hydration: 60 }), null);
  assert.equal(doughRecipe({ balls: 1, ballWeight: 500, hydration: null }), null);
});

test('yeast types and pizza size', () => {
  near(convertYeast(3, 'fresh', 'instant'), 0.945);
  near(convertYeast(4, 'active', 'instant'), 3);
  near(convertYeast(convertYeast(2, 'instant', 'fresh'), 'fresh', 'instant'), 2);
  near(doughForSize(16, 1.87), 376, 0.5);
  assert.equal(gramsText(1234.4), '1,234 g');
  assert.equal(gramsText(0.756), '0.76 g');
});

test('every style makes a dough', () => {
  for (const style of Object.values(STYLES)) {
    const r = doughRecipe({ balls: 2, ballWeight: Number(style.ball), hydration: Number(style.hydration), salt: Number(style.salt), oil: Number(style.oil), sugar: Number(style.sugar), yeast: Number(style.yeast), starter: Number(style.starter) });
    near(r.flour + r.water + r.starter + r.salt + r.oil + r.sugar + r.yeast, 2 * Number(style.ball));
  }
});
