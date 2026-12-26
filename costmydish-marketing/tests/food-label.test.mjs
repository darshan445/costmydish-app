import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chosenState, stateOf, STATES } from '../lib/cottage-food.js';
import { frontLabel, getSheet, ALLERGENS, allergenSources, containsLine, ingredientList, labelDate, labelFontSize, labelSheetHtml, LABEL_SHEETS, netWeightText, sortByWeight, suggestAllergens } from '../lib/food-label.js';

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
  // 50 states, Washington, D.C. and the second sentence of New Hampshire
  assert.equal(STATES.length, 52);
  assert.equal(new Set(STATES.map(({ id }) => id)).size, 52);
  for (const state of STATES) {
    // New York and California ask for the same words, so there the choice itself counts
    if (state.text) assert.equal(stateOf(` ${state.text} `).text, state.text);
    else assert.ok(state.note, state.name);
    assert.equal(chosenState(state.id, ''), state);
    assert.match(state.href, /^https:\/\/[^\s]+$/);
    assert.match(state.checked, /^December \d+, 2026$/);
  }
  assert.equal(chosenState('', STATES.find(({ id }) => id === 'TX').text).id, 'TX');
  assert.equal(stateOf('Made in a home kitchen.'), null);
  const label = { name: 'Cookies', ingredients: 'flour, '.repeat(60), contains: '', netWeight: '', business: '', bestBy: '', price: '', statement: STATES.find(({ id }) => id === 'FL').text };
  const sheet = LABEL_SHEETS[1];
  assert.ok(labelFontSize({ ...label, statementPoints: 11 }, sheet).size < labelFontSize(label, sheet).size);
  assert.match(labelSheetHtml({ ...label, statementPoints: 10 }, '4x2', 1), /font-size:max\(1em,10pt\)/);
});

test('allergens name the ingredients they come from', () => {
  assert.deepEqual(allergenSources([{ name: 'Butter' }, { name: 'Flour' }, { name: 'Chocolate', sub: 'milk powder' }]), { milk: ['Butter', 'Chocolate'], wheat: ['Flour'] });
});

test('round labels: text is as big as fits, a name on a lid is big, and too much text says so', () => {
  const lid = frontLabel({ name: 'Butter cake', business: 'Oak Bakery' });
  assert.deepEqual([labelFontSize(lid, getSheet('round-2.5')).size, labelFontSize(lid, getSheet('round-2.5')).tight], [20, false]);
  const full = { name: 'Butter Shortbread', ingredients: 'Unsalted butter, Granulated sugar', contains: 'Contains: Milk', netWeight: 'Net Wt 12 oz (340 g)', bestBy: 'Best by Jan 9, 2027', lot: 'Lot 1226-A', price: '', business: 'Sweet Kitchen\n412 Maple St, Austin, TX 78701', statement: '' };
  const plain = labelFontSize(full, getSheet('round-2.5'));
  const logo = labelFontSize({ ...full, logo: 'data:image/png;base64,AA' }, getSheet('round-2.5'));
  assert.ok(!plain.tight && !logo.tight && logo.size < plain.size && logo.size >= 7);
  assert.equal(labelFontSize({ ...full, ingredients: 'Sugar, '.repeat(150) }, getSheet('round-2')).tight, true);
  assert.equal(labelFontSize({ ...full, name: 'Supercalifragilisticexpialidociouscakewithalongname' }, getSheet('round-2')).tight, true);
});

test('round sheets, a sheet that is partly used, lot number and logo', () => {
  const label = { name: 'Lemon bars', ingredients: 'Sugar, flour, butter', contains: 'Contains: Wheat, Milk', netWeight: 'Net Wt 4 oz (113 g)', business: 'Sarah’s\nAustin, TX', bestBy: '', lot: 'Lot 1226-A', price: '', statement: '', logo: 'data:image/png;base64,AAAA' };
  const count = (html) => html.split('class="label"').length - 1;
  for (const sheet of LABEL_SHEETS) {
    assert.ok(sheet.left + sheet.cols * sheet.width + (sheet.cols - 1) * sheet.gapX <= (sheet.paper === 'a4' ? 8.27 : 8.5) + 1e-6, sheet.id);
    assert.ok(sheet.top + sheet.rows * sheet.height + (sheet.rows - 1) * sheet.gapY <= (sheet.paper === 'a4' ? 11.7 : 11) + 1e-6, sheet.id);
  }
  const round = labelSheetHtml(label, 'round-2', 12);
  assert.equal(count(round), 12);
  assert.match(round, /border-radius:50%/);
  assert.match(round, /Lot 1226-A/);
  assert.match(round, /<div class="logo"><img /);
  // 10 on a sheet, 3 gone: 7 fit, and the 8th starts a new sheet at the top
  const partly = labelSheetHtml(label, '4x2', 8, null, { start: 4 });
  assert.equal(count(partly), 8);
  assert.equal(partly.split('class="sheet"').length - 1, 2);
  assert.match(partly, /<div class="sheet"><div><\/div><div><\/div><div><\/div><div class="label">/);
  assert.equal(count(labelSheetHtml(label, '4x2', undefined, null, { start: 4 })), 7);
  assert.equal(frontLabel(label).ingredients, '');
  assert.equal(frontLabel(label).name, 'Lemon bars');
});
