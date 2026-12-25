import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countryOf, countryRules, outsideUS } from '../lib/country.js';
import { gramsOfOne, rowCost, savedRow, typedAmount, typedNote, unitCanStay, usedQuantity, usedText, withFraction } from '../lib/dish-rows.js';
import { ALLERGENS, allergensFor, allergenSources, containsLine, getSheet, labelDate, labelFontSize, labelSheetHtml, labelSheets, netWeightText } from '../lib/food-label.js';
import { EMPTY_EXTRAS, fullPrice, withFullCost } from '../lib/full-cost.js';
import { lightWithAmounts } from '../lib/light-recipe.js';
import { nutritionSheetHtml, sheetsFor } from '../lib/nutrition-label.js';
import { normalizeList, priceListHtml } from '../lib/price-list.js';
import { emptyQuote, quoteHtml, quoteText, typedLine, whatsappUrl } from '../lib/quote.js';
import { decimalQuantity, parseQuantity, quantityError } from '../lib/recipe-scale.js';
import { amountsParam, applyAmounts, changedAmounts, readAmountsParam, triedTotals } from '../lib/try-amounts.js';

const row = (patch) => ({ name: 'Bread flour', buyPrice: '16.50', buyQty: '25', buyUnit: 'lb', useQty: '3', useUnit: 'cup', wastePercent: '', ...patch });

test('the suggested price pays for packaging and labor', () => {
  const main = { id: 'm', quantity: 24, price: 0.5, target: 30, costPerUnit: 0.19, suggestedPrice: 0.64, foodCostPercent: 38, profit: 0.31, status: 'high', isDefault: true };
  const cost = { totalCost: 4.56, target: 30, missing: 0, formats: [main], main, listStatus: 'high' };
  const extras = { ...EMPTY_EXTRAS, packaging: [{ name: 'Bag', cost: '0.60', quantity: '1', per: 'item' }], labourMinutes: '60', labourRate: '15' };
  const next = withFullCost(cost, extras);
  assert.equal(next.main.suggestedPrice, fullPrice(0.19, 30, 0.6 + 15 / 24));
  assert.ok(next.main.suggestedPrice > 0.19 + 0.6 + 15 / 24);
  assert.equal(next.main.status, 'loss');
  assert.equal(next.main.foodCostPercent, 38);
  assert.ok(Math.abs(next.main.fullCostPerUnit - (0.19 + 0.6 + 15 / 24)) < 1e-9);
  assert.equal(withFullCost(cost, null), cost);
});

test('cups are costed and saved in the unit of the pack', () => {
  const { cost, error, converted } = rowCost(row());
  assert.equal(error, null);
  assert.equal(converted.unit, 'g');
  assert.ok(Math.abs(cost - (16.5 / (25 * 453.59237)) * Number(converted.quantity)) < 1e-6);
  assert.equal(savedRow(row()).useUnit, 'g');
  const same = row({ useQty: '12', useUnit: 'oz' });
  assert.equal(savedRow(same), same);
  assert.match(rowCost(row({ name: 'Mystery mix' })).error, /don’t know what a cup of mystery mix weighs/i);
  assert.deepEqual(rowCost(row({ useQty: '' })), { cost: null, error: null });
  assert.equal(unitCanStay(row(), 'kg'), true);
  assert.equal(unitCanStay(row(), 'dozen'), false);
  assert.equal(unitCanStay({ name: 'Salt', useQty: '', useUnit: 'tsp' }, 'oz'), true);
  assert.equal(unitCanStay({ name: 'Secret mix', useQty: '', useUnit: 'tsp' }, 'oz'), false);
  assert.equal(gramsOfOne('Large eggs'), 50);
  assert.equal(gramsOfOne('Medium eggs'), 44);
});

test('fractions are amounts', () => {
  for (const [text, number] of [['1/4', 0.25], ['1 1/2', 1.5], ['1-1/2', 1.5], ['½', 0.5], ['1½', 1.5], ['2 ¾', 2.75], ['1 / 2', 0.5], ['1⁄2', 0.5], ['2.5', 2.5], [' 3 ', 3]]) {
    assert.equal(parseQuantity(text), number, text);
    assert.equal(quantityError(text), null, text);
  }
  assert.equal(decimalQuantity('1/3'), '0.333333');
  for (const text of ['1/0', '1/', '/2', '1 2', 'a half', '1/2/3', '-1/2']) assert.equal(quantityError(text), 'Enter a valid quantity', text);
  assert.match(quantityError('2,50'), /Remove the comma/);
  assert.equal(quantityError('0/4'), 'Quantity must be above 0');
  assert.equal(quantityError(''), 'Enter a quantity');
  const half = rowCost(row({ useQty: '1/2' }));
  assert.equal(half.converted.quantity, '60');
  assert.ok(Math.abs(half.cost * 3 - rowCost(row({ useQty: '1 1/2' })).cost) < 1e-9);
  assert.deepEqual([withFraction('1', '½'), withFraction('1¼', '½'), withFraction('', '½'), withFraction('0.25', '⅓'), withFraction('2.5', '¾')], ['1½', '1½', '½', '⅓', '2¾']);
});

test('cups come back as they were typed, while they are still true', () => {
  const back = (patch, name = 'Bread flour') => {
    const saved = savedRow(row(patch));
    return typedAmount({ name, quantity: Number(saved.useQty), unit: saved.useUnit, notes: typedNote(row(patch)) });
  };
  assert.deepEqual(back({}), { text: '3', quantity: 3, unit: 'cup' });
  assert.deepEqual(back({ useQty: '1 1/2' }), { text: '1 1/2', quantity: 1.5, unit: 'cup' });
  assert.deepEqual(back({ useQty: '⅓' }), { text: '⅓', quantity: 0.333333, unit: 'cup' });
  // Nothing was converted, so there is nothing to keep
  assert.equal(typedNote(row({ useQty: '12', useUnit: 'oz' })), null);
  assert.equal(typedNote(row({ name: 'Mystery mix' })), null);
  // Renamed in the Library, changed in the phone app, or a note that isn't ours
  assert.equal(back({}, 'Mystery mix'), null);
  assert.equal(typedAmount({ name: 'Bread flour', quantity: 400, unit: 'g', notes: '3 cup' }), null);
  assert.equal(typedAmount({ name: 'Bread flour', quantity: 360, unit: 'g', notes: 'sifted' }), null);
  assert.equal(typedAmount({ name: 'Bread flour', quantity: 360, unit: 'g', notes: null }), null);
  assert.deepEqual([usedText(3, 'cup'), usedText(1.5, 'cup'), usedText(0.25, 'cup'), usedText(1, 'cup'), usedText(2, 'piece'), usedText(226.8, 'g'), usedText(0.333333, 'tsp'), usedText(2, 'fl_oz')], ['3 cups', '1½ cups', '¼ cup', '1 cup', '2 pieces', '226.8 g', '⅓ tsp', '2 fl oz']);
  // An amount near a fraction isn't changed into it
  assert.equal(usedQuantity(0.34, 'cup'), '0.34');
});

test('allergens: local names, and more of them outside the US', () => {
  const list = [{ name: 'Maida' }, { name: 'Paneer' }, { name: 'Mustard powder' }, { name: 'Kaju' }, { name: 'Bean curd' }];
  assert.deepEqual(Object.keys(allergenSources(list)), ['milk', 'tree-nuts', 'wheat', 'soy']);
  assert.deepEqual(allergenSources(list).milk, ['Paneer']);
  const all = allergensFor(true);
  assert.ok(allergenSources(list, all).mustard);
  assert.equal(containsLine(['wheat', 'mustard'], {}, all), 'Contains: Wheat, Mustard');
  assert.equal(containsLine(['wheat', 'mustard']), 'Contains: Wheat');
  assert.equal(allergensFor(false), ALLERGENS);
});

test('country: nothing chosen works as the US', () => {
  assert.equal(countryOf({ user_metadata: { country: 'toString' } }), '');
  assert.equal(countryRules('').paper, 'letter');
  assert.deepEqual([outsideUS(''), outsideUS('US'), outsideUS('GB')], [false, false, true]);
  assert.equal(labelDate('2026-12-31', countryRules('GB').dates), '31 Dec 2026');
  assert.equal(netWeightText(12, 'oz', true), 'Net weight 340 g');
  assert.equal(labelSheets('letter')[0].id, '4x3.33');
  assert.match(labelSheetHtml({ name: 'Jam' }, labelSheets('a4')[0].id, 8), /size:A4/);
  assert.match(nutritionSheetHtml(null, { paper: 'a4' }), /size:A4/);
  assert.ok(!sheetsFor('linear', 'a4').some((sheet) => sheet.cellHeight));
});

test('quotes: how to pay, contact details, tax name and WhatsApp', () => {
  const doc = { ...emptyQuote({ business: { details: 'Sarah’s Cookies\n512 555 0100', payment: 'Venmo @sarah', tax: '10' } }), lines: [{ ...typedLine('Cookies'), qty: '60', price: '2' }], validUntil: '2027-01-31' };
  const paper = { kind: 'quote', number: 3, customer: 'Ann', neededOn: '2027-01-20', doc };
  assert.match(quoteText(paper), /How to pay: Venmo @sarah/);
  assert.match(quoteText(paper), /512 555 0100$/);
  assert.match(quoteText(paper), /\nTax \(10%\): /);
  assert.match(quoteText(paper, 'GB'), /VAT \(10%\)[\s\S]*31 Jan 2027/);
  assert.match(quoteHtml(paper), /How to pay: Venmo @sarah/);
  assert.equal(whatsappUrl('Hi & bye', '+1 (512) 555-0100'), 'https://wa.me/15125550100?text=Hi%20%26%20bye');
  assert.equal(whatsappUrl('Hi', '512 555 0100'), 'https://wa.me/?text=Hi');
});

test('trying amounts: totals follow, the recipe only on request', () => {
  const food = { per100: { calories: 100, protein: 20 } };
  const lines = [{ id: 'a-0', key: 'a', name: 'Chicken', qty: 100, unit: 'g', grams: 100, food }, { id: 'b-0', key: 'b', name: 'Rice', qty: 1, unit: 'cup', grams: 200, food }];
  const typed = { 'a-0': '150', 'b-0': '' };
  assert.equal(triedTotals(lines, typed).values.protein.value, 70);
  const changes = changedAmounts(lines, typed);
  assert.deepEqual(changes, [{ id: 'a', unit: 'g', from: 100, to: 150 }]);
  assert.deepEqual(readAmountsParam(amountsParam(changes)), changes);
  const rows = [{ i: 'a', q: 60 }, { i: 'a', q: 40 }, { i: 'b', q: 1 }];
  assert.deepEqual(applyAmounts(rows, changes, ({ i, q }) => ({ id: i, unit: 'g', qty: q }), (item, q) => ({ ...item, q })).map((item) => item.q), ['90', '60', 1]);
  const light = { id: 'l', name: 'Bowl', rows: [{ id: 'i1', name: 'Chicken', amount: '1/2', unit: 'lb' }, { id: 'i2', name: 'Rice', amount: '200', unit: 'g' }] };
  assert.deepEqual(lightWithAmounts(light, [{ id: 'i1', unit: 'lb', from: 0.5, to: 0.75 }]).map((item) => item.amount), ['0.75', '200']);
});

test('the price list for shops shows prices, never costs', () => {
  const list = normalizeList({ business: 'Sarah’s <b>Cookies</b>\n512 555 0100', from: '2027-01-02', minimum: '24 pieces', off: [1, 'x'], junk: true });
  assert.deepEqual(list.off, ['x']);
  assert.equal('junk' in list, false);
  const html = priceListHtml({ items: [{ name: 'Cookie', unit: 'piece', price: 1.25, retail: 2.5, profit: 0.4321 }], list, payment: 'Zelle', currency: 'USD' });
  for (const text of ['$1.25', '$2.50', 'Suggested retail price', 'Jan 2, 2027', '24 pieces', 'Zelle', '&lt;b&gt;']) assert.ok(html.includes(text), text);
  assert.ok(!html.includes('0.43'));
  assert.ok(!priceListHtml({ items: [{ name: 'Cookie', unit: 'piece', price: 1.25, retail: 2.5 }], list: { ...list, shopPrices: false }, currency: 'USD' }).includes('$2.50'));
});

test('a Texas label with everything on it fits the 4 × 2 in sticker', () => {
  const label = { name: 'Brown Sugar Cookies', ingredients: 'Bread flour, Brown sugar, Unsalted butter, Vanilla extract', contains: 'Contains: Milk, Wheat', statement: 'THIS PRODUCT WAS PRODUCED IN A PRIVATE RESIDENCE THAT IS NOT SUBJECT TO GOVERNMENTAL LICENSING OR INSPECTION.', netWeight: 'Net Wt 2 oz (56 g)', bestBy: 'Best by Jan 20, 2027', price: '', business: 'Sarah’s Cookies\n12 Oak St, Austin, TX 78701' };
  const { size, tight } = labelFontSize(label, getSheet('4x2'));
  assert.equal(tight, false);
  assert.ok(size >= 7 && size < 10, String(size));
  assert.equal(labelFontSize({ ...label, ingredients: label.ingredients.repeat(30) }, getSheet('4x2')).tight, true);
});
