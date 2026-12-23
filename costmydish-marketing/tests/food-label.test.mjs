import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stateOf, STATES } from '../lib/cottage-food.js';
import { ALLERGENS, allergenSources, containsLine, ingredientList, labelDate, labelFontSize, labelSheetHtml, LABEL_SHEETS, netWeightText, sortByWeight, suggestAllergens } from '../lib/food-label.js';

const suggest = (...names) => suggestAllergens(names.map((name) => ({ name })));

test('the nine US major allergens', () => {
  assert.equal(ALLERGENS.length, 9);
});

test('suggests allergens from ingredient names', () => {
  assert.deepEqual(suggest('All-purpose flour', 'Butter', 'Eggs', 'Sugar'), ['milk', 'egg', 'wheat']);
  assert.deepEqual(suggest('Tahini', 'Soy sauce', 'Walnuts'), ['tree-nuts', 'soy', 'sesame']);
  assert.deepEqual(suggestAllergens([{ name: 'Chocolate', sub: 'cocoa butter, soy lecithin, milk powder' }]), ['milk', 'soy']);
});

test('look-alikes do not trigger milk, wheat or egg', () => {
  assert.deepEqual(suggest('Coconut milk', 'Rice flour', 'Cocoa butter', 'Cream of tartar', 'Eggplant', 'Butternut squash', 'Buckwheat flour'), []);
  assert.deepEqual(suggest('Peanut butter'), ['peanut']);
  assert.deepEqual(suggest('Almond flour'), ['tree-nuts']);
  assert.deepEqual(suggest('Rice flour, wheat flour'), ['wheat']);
});

test('contains line names the nut or fish', () => {
  assert.equal(containsLine(['wheat', 'milk', 'tree-nuts'], { 'tree-nuts': 'almonds, pecans' }), 'Contains: Milk, Tree nuts (almonds, pecans), Wheat');
  assert.equal(containsLine([]), '');
});

test('ingredients go heaviest first across units', () => {
  const sorted = sortByWeight([
    { name: 'Butter', weight: 8, unit: 'oz' },
    { name: 'Salt', weight: null, unit: 'g' },
    { name: 'Flour', weight: 500, unit: 'g', sub: 'wheat flour, niacin' },
    { name: 'Sugar', weight: 1, unit: 'lb' },
    { name: ' ', weight: 900, unit: 'g' },
  ]);
  assert.equal(ingredientList(sorted), 'Flour (wheat flour, niacin), Sugar, Butter, Salt');
});

test('net weight in oz and metric, never rounded up', () => {
  assert.equal(netWeightText(340, 'g'), 'Net Wt 11.9 oz (340 g)');
  assert.equal(netWeightText(12, 'oz'), 'Net Wt 12 oz (340 g)');
  assert.equal(netWeightText(1.5, 'lb'), 'Net Wt 24 oz (1 lb 8 oz) 680 g');
  assert.equal(netWeightText(1, 'lb'), 'Net Wt 16 oz (1 lb) 453 g');
  assert.equal(netWeightText(0, 'g'), '');
});

test('sheets fit on their paper and typed text is escaped', () => {
  for (const sheet of LABEL_SHEETS.filter((item) => !item.single)) {
    assert.ok(sheet.left + sheet.cols * sheet.width + (sheet.cols - 1) * sheet.gapX <= (sheet.paper === 'a4' ? 8.268 : 8.5), sheet.id);
    assert.ok(sheet.top + sheet.rows * sheet.height + (sheet.rows - 1) * sheet.gapY <= (sheet.paper === 'a4' ? 11.693 : 11), sheet.id);
  }
  const html = labelSheetHtml({ name: '<script>x</script>', ingredients: 'Flour & salt' }, '4x2', 12);
  assert.ok(!html.includes('<script>'));
  assert.ok(html.includes('Flour &amp; salt'));
  assert.equal(html.split('class="label"').length - 1, 12);
  assert.equal(html.split('class="sheet"').length - 1, 2);
  assert.equal(labelFontSize({ name: 'Cookies', ingredients: 'x'.repeat(900) }, LABEL_SHEETS[2]).tight, true);
});

test('blank labels and dates', () => {
  assert.equal(labelSheetHtml(null, '4x2').split('class="label"').length - 1, 10);
  assert.equal(labelDate('2026-12-31'), 'Dec 31, 2026');
  assert.equal(labelDate(''), '');
});

test('a state’s sentence is recognized word for word and printed at its smallest legal size', () => {
  assert.deepEqual(STATES.map(({ id }) => id).join(' '), 'AZ CA FL GA IL MD MI MN MT OH SC TX VA WA');
  for (const state of STATES) {
    assert.equal(stateOf(` ${state.text} `), state);
    assert.match(state.href, /^https:\/\/[^/]*(\.gov|legislature\.ca\.gov|flsenate\.gov|scstatehouse\.gov|virginia\.gov|legmt\.gov)\//);
  }
  assert.equal(stateOf('Made in a home kitchen.'), null);
  const label = { name: 'Cookies', ingredients: 'flour, '.repeat(60), contains: '', netWeight: '', business: '', bestBy: '', price: '', statement: STATES.find(({ id }) => id === 'FL').text };
  const sheet = LABEL_SHEETS[1];
  assert.ok(labelFontSize({ ...label, statementPoints: 11 }, sheet).size < labelFontSize(label, sheet).size);
  assert.match(labelSheetHtml({ ...label, statementPoints: 10 }, '4x2', 1), /font-size:max\(1em,10pt\)/);
});

test('allergens name the ingredients they come from', () => {
  assert.deepEqual(allergenSources([{ name: 'Butter' }, { name: 'Flour' }, { name: 'Chocolate', sub: 'milk powder' }]), { milk: ['Butter', 'Chocolate'], wheat: ['Flour'] });
});
