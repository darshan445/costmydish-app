import assert from 'node:assert/strict';
import test from 'node:test';
import { isIncomplete, lineWeight, missingLimit, packetFood, packetPer100, portions, recipeTotals, saltFromSodium } from '../lib/nutrition.js';
import { matchNames } from '../lib/server/foods.js';

const line = (qty, unit, name, more) => { const match = matchNames([name])[0]; return { name, qty, unit, food: match?.food, one: match?.one, ...more }; };
const grams = (...args) => lineWeight(line(...args));
const near = (actual, expected, tolerance = 0.5) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not ${expected}`);

test('weights: as weighed, our chart, USDA, the pack in the name, typed', () => {
  assert.deepEqual(grams(500, 'g', 'Flour'), { grams: 500, source: 'weighed' });
  near(grams(1, 'lb', 'Butter').grams, 453.6);
  assert.deepEqual(grams(2, 'cup', 'Flour'), { grams: 240, source: 'chart' });
  assert.deepEqual(grams(1, 'cup', 'Double cream'), { grams: 238, source: 'chart' });
  assert.deepEqual(grams(1, 'cup', 'Blueberries'), { grams: 148, source: 'usda' });
  assert.deepEqual(grams(2, 'each', 'Eggs'), { grams: 100, source: 'usda' });
  assert.deepEqual(grams(1, 'dozen', 'Eggs'), { grams: 600, source: 'usda' });
  assert.deepEqual(grams(2, 'each', 'Extra large eggs'), { grams: 112, source: 'usda' });
  assert.deepEqual(grams(3, 'each', 'Garlic cloves'), { grams: 9, source: 'usda' });
  near(grams(2, 'each', 'Tomatoes can (14 oz)').grams, 793.8);
  assert.equal(grams(2, 'each', 'Tomatoes can (14 oz)').source, 'pack');
  near(grams(1, 'each', 'Coconut milk can (400 ml)').grams, 376.7);
  assert.deepEqual(grams(1, 'cup', 'Flour', { typed: { cup: 140 } }), { grams: 140, source: 'typed' });
  assert.deepEqual(grams(2, 'loaf', 'White bread', { typed: { loaf: 680 } }), { grams: 1360, source: 'typed' });
});

test('no weight we can trust: ask, never guess', () => {
  assert.deepEqual(grams(1, 'each', 'Chicken breast'), { ask: 'each' });
  assert.deepEqual(grams(1, 'cup', 'Chicken wings'), { ask: 'cup' });
  assert.deepEqual(grams(1, 'loaf', 'White bread'), { ask: 'loaf' });
  assert.deepEqual(grams(1, 'cup', 'Zzyzx'), { ask: 'cup' });
});

const total = (rows) => recipeTotals(rows.map(([qty, unit, name]) => { const item = line(qty, unit, name); return { name, food: item.food, grams: lineWeight(item).grams }; }));

test('totals by hand: 100 g sugar + 100 g butter + 2 eggs', () => {
  // USDA per 100 g: sugar 387 kcal, 99.98 g carbs · butter 717 kcal, 81.11 g fat, 643 mg sodium · egg 143 kcal, 12.56 g protein, 142 mg sodium
  const { values, grams: weight } = total([[100, 'g', 'Sugar'], [100, 'g', 'Butter'], [2, 'each', 'Eggs']]);
  assert.equal(weight, 300);
  near(values.calories.value, 387 + 717 + 143, 0.01);
  near(values.sodium.value, 1 + 643 + 142, 0.01);
  near(values.fat.value, 0 + 81.11 + 9.51, 0.35);
  near(values.addedSugars.value, 99.8, 0.3);
});

test('finished weight changes per 100 g and the serving weight, never the calories', () => {
  const totals = total([[200, 'g', 'Flour'], [100, 'g', 'Water']]);
  const raw = portions(totals, { servings: 4, finished: null });
  const baked = portions(totals, { servings: 4, finished: 250 });
  assert.equal(raw.perServing.calories.value, baked.perServing.calories.value);
  assert.equal(raw.servingGrams, 75);
  assert.equal(baked.servingGrams, 62.5);
  near(baked.per100.calories.value, (728 * 100) / 250, 0.01);
  assert.equal(portions(totals, { servings: null }).perServing, null);
});

test('missing figures are named, with the most they could add', () => {
  const { values } = total([[100, 'g', 'Flour'], [100, 'g', 'Shrimp']]);
  // Flour has no trans fat figure but only 1 g of fat; shrimp has no vitamin D figure and no limit we know
  assert.ok(values.trans.missing.includes('Flour') && values.trans.extra < 0.1);
  assert.deepEqual(values.vitaminD.missing, ['Shrimp']);
  assert.equal(values.vitaminD.extra, null);
  assert.equal(isIncomplete(values.vitaminD, 'mcg'), true);
  assert.equal(isIncomplete({ value: 10, extra: 0.01, missing: ['x'] }, 'g'), false);
  assert.equal(missingLimit({ per100: { fat: 0, saturated: 0 } }, 'trans'), 0);
});

test('added sugars: sweeteners count, chocolate asks for the packet, fruit does not count', () => {
  const { addedFrom, addedCheck, values } = total([[100, 'g', 'Honey'], [100, 'g', 'Chocolate chips'], [1, 'each', 'Banana']]);
  assert.deepEqual([addedFrom, addedCheck], [['Honey'], ['Chocolate chips']]);
  near(values.addedSugars.value, 82.1 + 54.5, 0.2);
});

test('packet numbers: per serving on the packet → per 100 g, blanks stay missing', () => {
  const per100 = packetPer100({ calories: 160, fat: 8, sugars: 14, addedSugars: 13 }, 30);
  near(per100.calories, 533.333, 0.01);
  assert.equal(per100.sodium, null);
  const food = packetFood('Oat clusters', JSON.parse(JSON.stringify(per100)));
  const { values } = recipeTotals([{ name: 'Oat clusters', food, grams: 30 }]);
  near(values.calories.value, 160, 0.01);
  near(values.addedSugars.value, 13, 0.01);
  assert.deepEqual(values.sodium.missing, ['Oat clusters']);
  assert.equal(packetFood('x', { calories: -4, fat: 'a' }).per100.calories, null);
});

test('salt is sodium × 2.5', () => assert.equal(saltFromSodium(400), 1));
