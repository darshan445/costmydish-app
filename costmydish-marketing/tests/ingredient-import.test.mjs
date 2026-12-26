import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateLibraryCsv } from '../lib/export-dish.js';
import { findList, importTemplate, readAmount, readList, readSize, readUnit, reviewList } from '../lib/ingredient-import.js';
import { readPastedRows, readSheetFile } from '../lib/xlsx-read.js';

const size = (text) => { const found = readSize(text); return found && [found.quantity, found.unit]; };
const read = (rows) => readList(findList([{ name: 'Sheet1', rows }]) ?? {}).map(({ name, price, quantity, unit }) => [name, price, quantity, unit]);

test('pack sizes the way people and suppliers write them', () => {
  for (const [text, expected] of [
    ['25 lb', ['25', 'lb']], ['25LBS', ['25', 'lb']], ['10#', ['10', 'lb']], ['5 lb bag', ['5', 'lb']], ['bag, 25 lb', ['25', 'lb']], ['25 lb (11.3 kg)', ['25', 'lb']], ['2-lb', ['2', 'lb']],
    ['12 x 16 oz', ['192', 'oz']], ['12/16 oz', ['192', 'oz']], ['4/1 gal', ['4', 'gallon']], ['24 × 330ml', ['7920', 'ml']], ['6 packs of 200 g', ['1200', 'g']],
    ['1/2 lb', ['0.5', 'lb']], ['1 1/2 lb', ['1.5', 'lb']], ['½ gal', ['0.5', 'gallon']], ['16 fl. oz.', ['16', 'fl_oz']], ['1,000 g', ['1000', 'g']], ['2.5 kg', ['2.5', 'kg']],
    ['15 dozen', ['15', 'dozen']], ['dozen', ['1', 'dozen']], ['36 ct', ['36', 'piece']], ['each', ['1', 'each']], ['12', ['12', '']],
  ]) assert.deepEqual(size(text), expected, text);
  assert.equal(readSize('ask Maria'), null);
  assert.equal(readSize(''), null);
  assert.deepEqual(readSize('1 bag'), { quantity: '1', unit: 'piece', container: 'bag' });
  assert.equal(readUnit('Pounds').unit, 'lb');
});

test('prices with signs, thousands and commas', () => {
  for (const [text, expected] of [['$16.50', '16.5'], ['1,250.50', '1250.5'], ['1.250,50 €', '1250.5'], ['12,5', '12.5'], ['1,000', '1000'], ['₹250', '250'], ['16.50 USD', '16.5'], ['free', ''], ['-5', ''], ['', '']]) assert.equal(readAmount(text), expected, text);
});

test('columns in any order, under many names', () => {
  assert.deepEqual(read([['Item', 'Cost', 'Package Size'], ['Flour', '$16.50', '25 lb'], ['DAIRY', '', ''], ['Cream', '4.99', '32 fl oz'], ['Total', '21.49', '']]), [['Flour', '16.5', '25', 'lb'], ['Cream', '4.99', '32', 'fl_oz']]);
  assert.deepEqual(read([['UOM', 'Case price', 'Product', 'Qty', 'Unit cost'], ['LB', '20', 'Onion', '25', '0.80']]), [['Onion', '20', '25', 'lb']]);
  // A price for one unit
  assert.deepEqual(read([['Ingredient', 'Price per lb'], ['Sugar', '0.72']]), [['Sugar', '0.72', '1', 'lb']]);
  assert.deepEqual(read([['Ingredient', 'Unit price', 'Unit'], ['Sugar', '16.50', '25 lb bag'], ['Milk', '4', 'gal']]), [['Sugar', '16.5', '25', 'lb'], ['Milk', '4', '1', 'gallon']]);
  assert.deepEqual(read([['Ingredient', 'Price', 'Size (oz)'], ['Vanilla', '18', '12']]), [['Vanilla', '18', '12', 'oz']]);
  // No titles, or titles in another language
  assert.deepEqual(read([['Flour', '25 lb', '16.50'], ['Sugar', '10 lb', '8.25']]), [['Flour', '16.5', '25', 'lb'], ['Sugar', '8.25', '10', 'lb']]);
  assert.deepEqual(read([['Zutat', 'Preis', 'Menge'], ['Mehl', '1,20', '1 kg'], ['Eier', '3,50', '10 pcs']]), [['Mehl', '1.2', '1', 'kg'], ['Eier', '3.5', '10', 'piece']]);
  assert.equal(findList([{ name: 'x', rows: [[], ['']] }]), null);
});

test('waste, yield, store and notes come along', () => {
  const list = (rows) => readList(findList([{ name: 's', rows }]))[0];
  assert.equal(list([['Item', 'Price', 'Size', 'Waste %'], ['Onion', '1', '1 lb', '0.1']]).waste, '10');
  assert.equal(list([['Item', 'Price', 'Size', 'Yield %'], ['Onion', '1', '1 lb', '88%']]).waste, '12');
  assert.equal(list([['Item', 'Price', 'Size', 'Yield'], ['Onion', '1', '1 lb', '1']]).waste, '0');
  assert.equal(list([['Item', 'Price', 'Size', 'Vendor', 'Notes'], ['Onion', '1', '1 lb', 'Costco', 'Yellow']]).notes, 'Costco. Yellow');
});

const item = (name, price, quantity, unit, extra = {}) => ({ id: name, name, purchase_price: price, purchase_quantity: quantity, purchase_unit: unit, waste_percent: 0, notes: null, dishCount: 0, ...extra });
test('what each row would do to the ingredients she has', () => {
  const rows = readList(findList([{ name: 's', rows: [['Item', 'Price', 'Size'], ['butter', '5', '1 lb'], ['Sugar', '8.25', '10 lb'], ['Flour', '', '25 lb'], ['Salt', '1', 'a box'], ['SUGAR', '9', '10 lb'], ['Frosting', '3', '1 lb'], ['Eggs', '4.2', '1 dozen']] }]));
  const states = reviewList(rows, [item('Butter', 4, 1, 'lb', { waste_percent: 2, notes: 'Costco' }), item('Eggs', 4.2, 1, 'dozen'), item('Frosting', 2, 1, 'lb', { made: { recipeId: 'x' } })]);
  assert.deepEqual(states.map(({ status }) => status), ['update', 'new', 'fix', 'fix', 'twice', 'made', 'same']);
  // Her own name, waste and note stay when the list says nothing about them
  assert.deepEqual(states[0].values, { name: 'Butter', purchase_price: 5, purchase_quantity: 1, purchase_unit: 'lb', waste_percent: 2, notes: 'Costco' });
  assert.equal(states[2].errors.price, 'What did you pay?');
  assert.equal(states[3].errors.quantity, 'We couldn’t read “a box”');
});

test('our own download and the empty template come back in without a change', async () => {
  const items = [item('Butter, unsalted', 14.8, 4, 'lb', { waste_percent: 5, notes: 'Costco, "big" box' }), item('Vanilla', 18, 12, 'fl_oz'), item('Eggs', 4.2, 1, 'dozen')];
  const file = new TextEncoder().encode(generateLibraryCsv({ items, symbol: '$' }));
  const rows = readList(findList(await readSheetFile(file, 'library.csv')));
  assert.deepEqual(reviewList(rows, items).map(({ status }) => status), ['same', 'same', 'same']);
  assert.deepEqual(reviewList(readList(findList([{ name: 't', rows: readPastedRows(importTemplate(true)) }])), []).map(({ status }) => status), ['new', 'new']);
});

test('files from older Excel versions', async () => {
  const text = 'Item;Price;Size\nCrème fraîche;1,99;200 g\n';
  const windows = Uint8Array.from(text, (char) => char.charCodeAt(0));
  assert.deepEqual(readList(findList(await readSheetFile(windows, 'list.csv')))[0].name, 'Crème fraîche');
  const wide = new Uint8Array(new Uint16Array([0xfeff, ...Array.from(text.replaceAll(';', '\t'), (char) => char.charCodeAt(0))]).buffer);
  assert.deepEqual(readList(findList(await readSheetFile(wide, 'list.txt')))[0].price, '1.99');
});
