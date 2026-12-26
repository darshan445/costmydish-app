import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LABEL_KEYS, dailyPercent, declaredFacts, factProblems, needsTwoColumns, nutritionLabelHtml, nutritionSheetHtml, NUTRITION_SHEETS, PACKAGES, roundAmount, servingGramsText, servingsText, unsettled,
} from '../lib/nutrition-label.js';
import { LABEL_START, readLabelForm } from '../lib/nutrition-form.js';

const each = (key, pairs) => pairs.forEach(([value, text]) => assert.equal(roundAmount(key, value).text, text, `${key} ${value}`));

test('calories: 0 below 5, fives up to 50, tens above', () => {
  each('calories', [[0, '0'], [4.99, '0'], [5, '5'], [7.4, '5'], [7.5, '10'], [47.4, '45'], [47.5, '50'], [50, '50'], [50.1, '50'], [54.9, '50'], [55, '60'], [234.9, '230'], [235, '240'], [1204, '1,200']]);
});

test('fats: 0 below 0.5 g, half grams below 5 g, whole grams above', () => {
  for (const key of ['fat', 'saturated', 'trans']) each(key, [[0.49, '0g'], [0.5, '0.5g'], [0.74, '0.5g'], [0.75, '1g'], [4.74, '4.5g'], [4.75, '5g'], [4.99, '5g'], [5, '5g'], [5.49, '5g'], [5.5, '6g'], [12.4, '12g']]);
});

test('cholesterol, sodium and the gram nutrients', () => {
  each('cholesterol', [[1.99, '0mg'], [2, 'less than 5mg'], [4.99, 'less than 5mg'], [5, '5mg'], [7.4, '5mg'], [7.5, '10mg'], [33, '35mg']]);
  each('sodium', [[4.9, '0mg'], [5, '5mg'], [7.5, '10mg'], [137.4, '135mg'], [140, '140mg'], [141, '140mg'], [144.9, '140mg'], [145, '150mg'], [1204, '1,200mg']]);
  for (const key of ['carbs', 'fiber', 'sugars', 'addedSugars', 'protein']) each(key, [[0.49, '0g'], [0.5, 'less than 1g'], [0.99, 'less than 1g'], [1, '1g'], [1.49, '1g'], [1.5, '2g'], [27.5, '28g']]);
});

test('vitamins and minerals', () => {
  each('vitaminD', [[0.04, '0mcg'], [0.05, '0.1mcg'], [2.04, '2mcg'], [2.15, '2.2mcg']]);
  each('iron', [[0.14, '0.1mg'], [0.15, '0.2mg'], [8, '8mg']]);
  for (const key of ['calcium', 'potassium']) each(key, [[4.9, '0mg'], [5, '10mg'], [264, '260mg'], [265, '270mg']]);
});

test('% Daily Value comes from the declared amount, and the actual one for "less than"', () => {
  assert.equal(dailyPercent('fat', 7.6), 10); // declared 8 g ÷ 78
  assert.equal(dailyPercent('saturated', 0.74), 3); // declared 0.5 g ÷ 20 = 2.5
  assert.equal(dailyPercent('sodium', 162), 7); // 160 ÷ 2,300
  assert.equal(dailyPercent('carbs', 37), 13);
  assert.equal(dailyPercent('cholesterol', 4), 1); // actual 4 ÷ 300 = 1.3
  assert.equal(dailyPercent('fiber', 0.7), 3); // actual 0.7 ÷ 28 = 2.5
  assert.equal(dailyPercent('addedSugars', 10), 20);
  for (const key of ['trans', 'sugars', 'protein', 'calories']) assert.equal(dailyPercent(key, 5), null);
});

test('% Daily Value of vitamins: 0 below 2, twos to 10, fives to 50, tens above', () => {
  const percents = [[1.9, 0], [2, 2], [2.9, 2], [3, 4], [9, 10], [10, 10], [12.4, 10], [12.5, 15], [47.5, 50], [50, 50], [54.9, 50], [55, 60], [104, 100]];
  for (const [percent, shown] of percents) {
    assert.equal(dailyPercent('calcium', (percent * 1300) / 100), shown, `${percent}%`);
    assert.equal(dailyPercent('iron', (percent * 18) / 100), shown, `${percent}%`);
  }
});

// FDA's own sample label: 8 g fat, 1 g saturated, 0 trans, 0 cholesterol, 160 mg sodium, 37 g carbs, 4 g fiber, 12 g sugars, 10 g added, 3 g protein
const SAMPLE = { calories: 230, fat: 8, saturated: 1, trans: 0, cholesterol: 0, sodium: 160, carbs: 37, fiber: 4, sugars: 12, addedSugars: 10, protein: 3, vitaminD: 2, calcium: 260, iron: 8, potassium: 240 };

test('the sample label on fda.gov gives the same percentages', () => {
  const facts = declaredFacts(SAMPLE);
  const percent = Object.fromEntries(Object.entries(facts).filter(([, item]) => item.percent != null).map(([key, item]) => [key, item.percent]));
  assert.deepEqual(percent, { fat: 10, saturated: 5, cholesterol: 0, sodium: 7, carbs: 13, fiber: 14, addedSugars: 20, vitaminD: 10, calcium: 20, iron: 45, potassium: 6 });
});

test('a missing value never becomes 0', () => {
  for (const key of LABEL_KEYS) {
    assert.throws(() => declaredFacts({ ...SAMPLE, [key]: null }), /No value/);
    assert.throws(() => nutritionLabelHtml({ servings: '', size: '', grams: 50, facts: { ...SAMPLE, [key]: undefined } }), /No value/);
  }
  const perServing = Object.fromEntries(LABEL_KEYS.map((key) => [key, { value: SAMPLE[key], extra: 0, missing: [] }]));
  assert.deepEqual(unsettled(perServing), []);
  // 0.1 g more trans fat still prints 0 g; 0.6 g more doesn't, and no known limit always asks
  assert.deepEqual(unsettled({ ...perServing, trans: { value: 0, extra: 0.1, missing: ['Flour'] } }), []);
  assert.deepEqual(unsettled({ ...perServing, trans: { value: 0, extra: 0.6, missing: ['Cheese'] }, vitaminD: { value: 0, extra: null, missing: ['Pork'] } }), ['trans', 'vitaminD']);
});

test('serving size and servings wording', () => {
  assert.deepEqual([55.4, 30, 4.8, 3.3, 1.26].map(servingGramsText), ['55g', '30g', '5g', '3.5g', '1.3g']);
  assert.deepEqual([1, 8, 2.5, 2.3, 7.6, 0.4].map(servingsText), ['1 serving per container', '8 servings per container', '2.5 servings per container', 'about 2.5 servings per container', 'about 8 servings per container', 'about 1 serving per container']);
});

test('contradictions are pointed out', () => {
  assert.deepEqual(factProblems(SAMPLE), []);
  assert.equal(factProblems({ ...SAMPLE, addedSugars: 20 }).length, 1);
  assert.equal(factProblems({ ...SAMPLE, saturated: 9 }).length, 1);
});

test('every layout holds every nutrient in the order of the rule, and typed text is escaped', () => {
  const label = { servings: '8 servings per container', size: '<b>2/3 cup</b>', grams: 55, facts: SAMPLE };
  for (const layout of ['vertical', 'tabular', 'linear']) {
    const html = nutritionLabelHtml(label, layout);
    const text = html.replace(/aria-label="[^"]*"/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    let at = 0;
    for (const words of ['8 servings per container', 'Serving size', '(55g)', 'Calories', '230', 'Total Fat 8g', 'Fat 1g', 'Trans Fat 0g', 'Cholesterol 0mg', 'Sodium 160mg', 'Total Carbohydrate 37g', 'Fiber 4g', 'Total Sugars 12g', 'Includes 10g Added Sugars', 'Protein 3g', 'Vitamin D 2mcg', 'Calcium 260mg', 'Iron 8mg', 'Potassium 240mg']) {
      const next = text.indexOf(words, at);
      assert.ok(next >= 0, `${layout}: ${words}`);
      at = next;
    }
    assert.ok(!html.includes('<b>2/3 cup</b>'));
  }
});

test('sheets: copies fill pages, each layout has paper, blank ones have no numbers', () => {
  const label = { servings: '', size: '1 cookie', grams: 30, facts: SAMPLE };
  assert.equal(nutritionSheetHtml(label, { layout: 'vertical', sheetId: 'letter', copies: 7 }).match(/class="page"/g).length, 2);
  assert.match(nutritionSheetHtml(label, { layout: 'vertical', sheetId: '4x6' }), /@page\{size:4in 6in/);
  // The 4 × 2 sheet is too low for the standard layout: letter paper instead
  assert.match(nutritionSheetHtml(label, { layout: 'vertical', sheetId: '4x2' }), /size:letter/);
  for (const { layouts } of PACKAGES) for (const layout of layouts) assert.ok(NUTRITION_SHEETS.some((sheet) => sheet.layouts.includes(layout)));
  const blank = nutritionSheetHtml(null, { layout: 'vertical' });
  assert.ok(!/\d(?:g|mg|mcg|%)</.test(blank.split('<body>')[1]));
});

test('the net weight has to fit the servings on the panel', async () => {
  const { packMismatch } = await import('../lib/nutrition-label.js');
  // The label from the report: one serving of 29 g, net weight 2.5 oz (70 g)
  assert.deepEqual(packMismatch({ servings: '', grams: 29 }, 70.87), { grams: 29, servings: 1 });
  assert.equal(packMismatch({ servings: '', grams: 29 }, 28.35), null);
  assert.equal(packMismatch({ servings: '12 servings per container', grams: 30 }, 360), null);
  assert.equal(packMismatch({ servings: '12 servings per container', grams: 30 }, 340.2), null);
  assert.deepEqual(packMismatch({ servings: '12 servings per container', grams: 30 }, 700), { grams: 360, servings: 12 });
  // 2.2 servings are printed as "about 2", 1.4 as "about 1": rounding is not a mistake
  assert.equal(packMismatch({ servings: 'about 2 servings per container', grams: 100 }, 220), null);
  assert.equal(packMismatch({ servings: 'about 1 serving per container', grams: 100 }, 140), null);
  assert.equal(packMismatch({ servings: '1,200 servings per container', grams: 1 }, 1200), null);
  assert.equal(packMismatch(null, 100), null);
  assert.equal(packMismatch({ servings: '', grams: 29 }, 0), null);
});

test('two columns: the whole pack from the exact numbers, only for more than one serving', () => {
  const typed = Object.fromEntries(LABEL_KEYS.map((key) => [key, '1']));
  const values = { ...LABEL_START, layout: 'dual', servingGrams: '50', container: '2.5', typed: { ...typed, calories: '233', fat: '12.4' } };
  const form = readLabelForm(values, { manual: true });
  assert.equal(form.layout, 'dual');
  assert.equal(form.label.count, 2.5);
  const html = nutritionLabelHtml(form.label, form.layout);
  // 233 → 230 and 582.5 → 580, not 2.5 × 230; fat 12.4 → 12g and 31g
  assert.match(html, /230<\/b><b>580/);
  assert.match(html, /12g<\/span><b>15%<\/b><\/span><span class="nf-2c"><span>31g<\/span><b>40%/);
  assert.equal(readLabelForm({ ...values, container: '' }, { manual: true }).layout, 'vertical');
  assert.equal(readLabelForm({ ...values, container: '1' }, { manual: true }).label.count, undefined);
  assert.deepEqual([1.9, 2, 3, 3.1].map(needsTwoColumns), [false, true, true, false]);
  assert.match(nutritionSheetHtml(form.label, { layout: 'dual', sheetId: '4x6' }), /Per container/);
});
