import assert from 'node:assert/strict';
import test from 'node:test';
import { LABEL_START, readLabelForm } from '../lib/nutrition-form.js';
import { panelFits, getSheet, labelSheetHtml } from '../lib/food-label.js';
import { portions, recipeTotals } from '../lib/nutrition.js';
import { nutritionLabelHtml } from '../lib/nutrition-label.js';
import {
  choicesFromRows, countedLines, linesFromDish, linesFromRows, nutritionChanges, nutritionFingerprint, nutritionRecord, nutritionSource, nutritionStart, openLines, readAmount, resolveLines,
} from '../lib/nutrition-recipe.js';
import { parseWork, workForDish } from '../lib/pending-nutrition.js';
import { parseHandoff } from '../lib/recipe-handoff.js';
import { knownFoods } from '../lib/server/nutrition-example.js';

const dish = (rows, makes = 12) => ({
  id: 'd1', name: 'Bars', cost: { main: { quantity: makes } },
  recipe_ingredients: rows.map(([id, name, quantity, unit], index) => ({ id: `r${index}`, quantity, unit, ingredient: id ? { id, name } : null })),
});
const BARS = dish([['i-flour', 'Flour', 200, 'g'], ['i-butter', 'Butter', 100, 'g'], ['i-sugar', 'Sugar', 100, 'g']]);
const known = knownFoods(['flour', 'butter', 'sugar', 'Kerrygold butter', 'zorblax', 'rice'].map((name) => ({ name })));
const resolve = (item, choices = {}) => resolveLines(linesFromDish(item), { choices, ...known });
const values = (patch = {}, label = {}) => ({ choices: {}, servings: '12', finished: '', finishedUnit: 'g', ...patch, label: { ...LABEL_START, ...label } });

test('typed rows: packaging is off, a guess and unknown food do not count, a row without an amount waits', () => {
  const { lines, waiting } = linesFromRows([
    { id: 'a', name: ' Flour ', amount: '240', unit: 'g' }, { id: 'b', name: 'Cake box', amount: '1', unit: 'each' }, { id: 'c', name: 'Kerrygold butter', amount: '50', unit: 'g' },
    { id: 'd', name: 'Zorblax', amount: '10', unit: 'g' }, { id: 'e', name: 'Salt', amount: '', unit: 'tsp' }, { id: 'f', name: 'Sugar', amount: '1,5', unit: 'g' },
    { id: 'g', name: '', amount: '3', unit: 'g' }, { id: 'h', name: '', amount: '', unit: 'g' },
  ]);
  assert.deepEqual(waiting, ['Salt', 'Sugar', '3 g, no name']);
  const resolved = resolveLines(lines, { choices: {}, ...known });
  assert.deepEqual(resolved.map((line) => [line.name, line.state]), [['Flour', 'ok'], ['Cake box', 'off'], ['Kerrygold butter', 'check'], ['Zorblax', 'none']]);
  assert.equal(resolved[0].grams, 240);
  assert.deepEqual(countedLines(resolved).map((line) => line.name), ['Flour']);
  assert.deepEqual(openLines(resolved).map((line) => line.name), ['Kerrygold butter', 'Zorblax']);
});

test('amounts: decimals and kitchen fractions, nothing else', () => {
  for (const [typed, number] of [['2', 2], ['2.25', 2.25], ['1/2', 0.5], ['2 1/4', 2.25], ['½', 0.5], ['1½', 1.5]]) assert.equal(readAmount(typed), number, typed);
  for (const typed of ['', '0', '1,5', 'two', '2 cups', '1/0', '-1', '2-3']) assert.equal(readAmount(typed), null, typed);
});

test('a recipe handed from the converter keeps its rows', () => {
  const now = Date.now();
  const raw = JSON.stringify({ savedAt: now, name: 'Bars', servings: '12', rows: [{ name: 'Flour', amount: '240', unit: 'g' }, { name: 'Salt', amount: '', unit: 'nonsense' }, { name: '' }] });
  assert.deepEqual(parseHandoff(raw, now), { name: 'Bars', servings: '12', rows: [{ id: 'kept-0', name: 'Flour', amount: '240', unit: 'g' }, { id: 'kept-1', name: 'Salt', amount: '', unit: 'g' }] });
  assert.equal(parseHandoff(raw, now + 36e5), null);
  assert.equal(parseHandoff('{"rows":[]}', now), null);
});

test('a saved food that left the list is not counted, one still loading waits', () => {
  assert.equal(resolve(BARS, { 'i-flour': { food: 5 } })[0].state, 'loading');
  assert.equal(resolveLines(linesFromDish(BARS), { choices: { 'i-flour': { food: 5 } }, foods: { ...known.foods, 5: null }, matches: known.matches })[0].state, 'none');
});

test('choices survive saving and loading', () => {
  const rows = [
    { ingredient_id: 'a', source: 'usda', fdc_id: 7, per_100g: null, unit_grams: { cup: 120, each: 'x' } },
    { ingredient_id: 'b', source: 'packet', fdc_id: null, per_100g: { calories: 200, sodium: null, grams: 50 }, unit_grams: {} },
  ];
  assert.deepEqual(choicesFromRows(rows), { a: { typed: { cup: 120 }, food: 7 }, b: { typed: {}, packet: { per100: { calories: 200, sodium: null }, grams: 50 } } });
});

test('fingerprint: amounts, foods, typed numbers, yield and finished weight count; a price or a name order does not', () => {
  const of = (item, choices = {}, numbers) => nutritionFingerprint(nutritionSource(item, choices), numbers);
  const base = of(BARS, { 'i-flour': { food: 7, typed: {} } });
  assert.match(base, /^n1:/);
  assert.equal(of({ ...BARS, selling_price: 9 }, { 'i-flour': { food: 7, typed: {} } }), base);
  assert.notEqual(of(BARS, { 'i-flour': { food: 8, typed: {} } }), base);
  assert.notEqual(of(BARS, { 'i-flour': { food: 7, typed: { cup: 130 } } }), base);
  assert.notEqual(of(BARS, { 'i-flour': { packet: { per100: { calories: 350 } }, typed: {} } }), base);
  assert.notEqual(of(dish([['i-flour', 'Flour', 210, 'g'], ['i-butter', 'Butter', 100, 'g'], ['i-sugar', 'Sugar', 100, 'g']]), { 'i-flour': { food: 7, typed: {} } }), base);
  assert.notEqual(of({ ...BARS, cost: { main: { quantity: 10 } } }, { 'i-flour': { food: 7, typed: {} } }), base);
  // Servings typed for this dish don't follow the yield
  assert.equal(of({ ...BARS, cost: { main: { quantity: 10 } } }, {}, { servings: 6 }), of(BARS, {}, { servings: 6 }));
  assert.notEqual(of(BARS, {}, { finished: 380 }), of(BARS, {}));
});

test('what changed is said in words', () => {
  const before = nutritionSource(BARS, { 'i-flour': { food: 7 } });
  const now = nutritionSource({ ...BARS, cost: { main: { quantity: 10 } } }, { 'i-flour': { food: 8 } });
  assert.deepEqual(nutritionChanges(before, now), ['The nutrition numbers of Flour changed', 'The recipe now makes 10 instead of 12']);
  assert.deepEqual(nutritionChanges(undefined, now).length > 0, true);
});

const saveAndLoad = (item, input, label) => {
  const lines = resolve(item, input.choices);
  const result = nutritionRecord(item, { values: input, lines, finished: null, printed: label, made: true, now: '2026-12-22T00:00:00Z' });
  return { ...result, loaded: JSON.parse(JSON.stringify({ record: result.next, rows: result.all })) };
};

test('save and reopen: checked stays checked, a changed recipe asks again and drops typed numbers', () => {
  const lines = resolve(BARS);
  const parts = portions(recipeTotals(lines), { servings: 12, finished: null });
  const input = values({}, { size: '1 bar', container: '6', typed: { iron: '1' }, confirmed: true, addedConfirmed: true });
  const { label } = readLabelForm(input.label, { parts });
  const { next, rows, loaded } = saveAndLoad(BARS, input, label);
  assert.equal(Object.keys(rows).length, 3);
  assert.equal(next.servings, null);
  assert.equal(next.label_made_at, '2026-12-22T00:00:00Z');
  const again = nutritionStart(BARS, loaded);
  assert.equal(again.changed, false);
  assert.deepEqual([again.values.label.confirmed, again.values.label.size, again.values.label.typed.iron, again.values.servings], [true, '1 bar', '1', '12']);
  const changed = nutritionStart(dish([['i-flour', 'Flour', 300, 'g'], ['i-butter', 'Butter', 100, 'g'], ['i-sugar', 'Sugar', 100, 'g']]), loaded);
  assert.deepEqual([changed.changed, changed.clearedTyped, changed.values.label.confirmed, Object.keys(changed.values.label.typed).length], [true, true, false, 0]);
  // Nothing new: no ingredient is written twice
  assert.deepEqual(nutritionRecord(BARS, { values: again.values, lines: resolve(BARS, again.values.choices), finished: null, printed: label, savedRows: loaded.rows, record: loaded.record }).rows, {});
});

test('a guess is never saved, a left-out ingredient stays out of this recipe only', () => {
  const item = dish([['i-k', 'Kerrygold butter', 50, 'g'], ['i-flour', 'Flour', 100, 'g']]);
  const { rows, loaded } = saveAndLoad(item, values({ choices: { 'i-flour': { off: true } } }), null);
  assert.deepEqual(rows, {});
  const again = nutritionStart(item, loaded);
  assert.equal(again.values.choices['i-flour'].off, true);
  assert.equal(loaded.record.checked_at, null);
});

test('label form: nothing is printed while a value is missing or an ingredient is open', () => {
  const parts = portions(recipeTotals(resolve(BARS)), { servings: 12, finished: null });
  assert.ok(readLabelForm(LABEL_START, { parts }).label);
  assert.equal(readLabelForm(LABEL_START, { parts, open: ['Zorblax'] }).label, null);
  assert.equal(readLabelForm({ ...LABEL_START, typed: { sodium: 'abc' } }, { parts }).label, null);
  const manual = readLabelForm({ ...LABEL_START, servingGrams: '30' }, { manual: true });
  assert.equal(manual.label, null);
  assert.equal(manual.without.length, 15);
});

test('panel in the food label: only on 4 × 6 in, not the wide layout; typed text is escaped and kept', () => {
  const parts = portions(recipeTotals(resolve(BARS)), { servings: 12, finished: null });
  const { label } = readLabelForm({ ...LABEL_START, size: '1 <i>bar</i> 2pt' }, { parts });
  const at = (layout, id) => panelFits({ ...label, layout }, getSheet(id));
  assert.deepEqual([at('vertical', '4x6'), at('linear', '4x6'), at('tabular', '4x6'), at('vertical', '4x3.33'), at('linear', '4x2')], [true, true, false, false, false]);
  assert.match(nutritionLabelHtml(label), /1 &lt;i&gt;bar&lt;\/i&gt; 2pt/);
  const food = { name: 'Bars', ingredients: 'Flour', netWeight: 'Net Wt 1 oz (28 g)' };
  assert.match(labelSheetHtml(food, '4x6', 1, { ...label, layout: 'vertical' }), /class="nf"/);
  assert.doesNotMatch(labelSheetHtml(food, '4x2', 1, { ...label, layout: 'vertical' }), /class="nf"/);
  assert.doesNotMatch(labelSheetHtml(food, '4x6', 1), /nf/);
});

test('kept work: 7 days, bad data ignored, only for a recipe with the same ingredients', () => {
  const now = Date.now();
  const work = { v: 1, savedAt: now, name: 'x', names: ['flour', 'butter', 'sugar'], choices: { butter: { food: 9 } }, servings: '8' };
  assert.equal(parseWork(JSON.stringify(work), now + 8 * 864e5), null);
  assert.equal(parseWork('{', now), null);
  const kept = parseWork(JSON.stringify(work), now);
  assert.deepEqual(workForDish(kept, linesFromDish(BARS)).choices, { 'i-butter': { food: 9 } });
  assert.equal(workForDish(kept, linesFromDish(dish([['a', 'Rice', 1, 'g'], ['b', 'Butter', 1, 'g']]))), null);
  assert.equal(nutritionStart(BARS, {}, workForDish(kept, linesFromDish(BARS))).values.servings, '8');
});
