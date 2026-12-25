import assert from 'node:assert/strict';
import test from 'node:test';
import { cleanItems, paid, printedSize } from '../../supabase/functions/scan-receipt/lines.ts';

const item = (raw_text, line_total, more = {}) => ({ raw_text, name: raw_text.toLowerCase(), kind: 'food', packs: 1, pack_size: null, pack_unit: null, line_total, unsure: false, ...more });
const totals = (items, printed) => cleanItems(items, printed).map((line) => [line.line_total, line.packs, line.unsure]);

const MARKET = [
  'BUTTER UNSLTD 1LB 11.58', '2 @ 5.79', 'CPN BUTTER 1.50-', 'FLOUR AP 5LB 4.29', 'EGGS LARGE 18CT 5.49', 'INSTANT SAVINGS 1.00-',
  'BANANAS', '2.31 lb @ 0.59/lb 1.36', 'SUGAR GRAN 4LB 7.58', '2 @ 3.79', 'BOGO 3.79-', 'VANILLA EXTRACT 8OZ 14.99', 'SUBTOTAL 39.00', 'LOYALTY 5.00-', 'TOTAL 34.00',
];

test('a coupon comes off the item it is printed under', () => {
  const items = [
    item('BUTTER UNSLTD 1LB 2 @ 5.79', 11.58, { packs: 2 }), item('FLOUR AP 5LB', 4.29), item('EGGS LARGE 18CT', 5.49),
    item('2.31 lb @ 0.59/lb', 1.36), item('SUGAR GRAN 4LB 2 @ 3.79', 7.58, { packs: 2 }), item('VANILLA EXTRACT 8OZ', 14.99),
  ];
  const lines = cleanItems(items, MARKET);
  assert.deepEqual(lines.map((line) => line.line_total), [10.08, 4.29, 4.49, 1.36, 3.79, 14.99]);
  assert.equal(lines[0].raw_text, 'BUTTER UNSLTD 1LB 2 @ 5.79 · CPN BUTTER 1.50-');
  assert.ok(lines.every((line) => !line.unsure));
  // The reader's lines with their amounts, or its own sum already done
  assert.deepEqual(cleanItems([item('BUTTER UNSLTD 1LB 11.58', 10.08, { packs: 2 }), item('BANANAS', 1.36)], MARKET).map((line) => line.line_total), [10.08, 1.36]);
  // A name over two lines: its coupon isn't sure, so it is looked at
  assert.deepEqual(totals([item('KERRYGOLD', 4.99), item('MILK', 2)], ['KERRYGOLD 4.99', 'IRISH BUTTER', 'CPN 1.00-', 'MILK 2.00']), [[4.99, 1, true], [2, 1, false]]);
  // Without the printed lines nothing changes
  assert.equal(cleanItems(items)[0].line_total, 11.58);
});

test('a coupon of an item that was not found is not taken off another one', () => {
  const lines = cleanItems([item('BUTTER UNSLTD 1LB', 11.58), item('LRG EGG', 5.49), item('BANANAS', 1.36)], MARKET);
  assert.deepEqual(lines.map((line) => [line.line_total, line.unsure]), [[10.08, false], [5.49, true], [1.36, false]]);
});

test('the ways a minus is printed', () => {
  for (const line of ['CPN 1.50-', 'CPN -1.50', 'CPN -$1.50', 'CPN $1.50-', 'CPN 1,50-', 'CPN-1.50', 'CPN 1.50-A', '1.00- CPN 0.50-']) assert.equal(paid(5.79, 'BUTTER 5.79', [line]).total, 4.29, line);
  assert.equal(paid(1234.5, 'CATERING 1,234.50', ['PROMO 1,000.00-']).total, 234.5);
  // Not a discount: a quantity, a weight, a code, "you saved" without a minus
  for (const line of ['2 @ 5.79', '2.31 lb @ 0.59/lb 1.36', '8-10 LB', 'YOU SAVED 1.00', 'ITEM 12-34567']) assert.equal(paid(5.79, 'BUTTER 5.79', [line]).total, 5.79, line);
});

test('nothing comes off twice', () => {
  // Card price printed on the item, the regular price and the savings under it
  assert.equal(paid(3.99, 'BUTTER 3.99 S', ['Regular Price 4.99', 'Card Savings 1.00-']).total, 3.99);
  // The regular price wasn't read: nothing comes off, and the person looks at it
  assert.deepEqual(totals([item('BUTTER 3.99 S', 3.99)], ['BUTTER 3.99 S', 'Card Savings 1.00-']), [[3.99, 1, true]]);
  // The reader did the sum itself
  assert.equal(paid(10.08, 'BUTTER UNSLTD 11.58', ['2 @ 5.79', 'CPN 1.50-']).total, 10.08);
  assert.equal(paid(10.08, 'BUTTER UNSLTD', ['2 @ 5.79', 'CPN 1.50-']).total, 10.08);
  // More off than was paid can't be right, so it is left and looked at
  assert.deepEqual(totals([item('GUM', 1)], ['GUM 1.00', 'CPN 5.00-']), [[1, 1, true]]);
});

test('a coupon read as an item is a discount; a return is not', () => {
  assert.deepEqual(totals([item('BUTTER', 5.79), item('COUPON 1.50-', 1.5)], ['BUTTER 5.79', 'COUPON 1.50-']), [[4.29, 1, false]]);
  assert.deepEqual(totals([item('KS BUTTER', 14.99), item('0000351234 / 1159 4.00-', -4)], ['1159 KS BUTTER 14.99', '0000351234 / 1159 4.00-']), [[10.99, 1, false]]);
  assert.deepEqual(totals([item('BUTTER', 5.79), item('RETURN MILK 3.00-', -3)], ['BUTTER 5.79', 'RETURN MILK 3.00-']), [[5.79, 1, false], [null, 1, true]]);
});

test('buy one, get one free on two lines is two packs for the price of one', () => {
  assert.deepEqual(totals([item('SUGAR', 3.79), item('SUGAR', 3.79)], ['SUGAR 3.79', 'SUGAR 3.79', 'BOGO FREE 3.79-']), [[3.79, 2, false]]);
  assert.deepEqual(totals([item('MILK', 2), item('SUGAR', 3.79)], ['MILK 2.00', 'SUGAR 3.79', 'BOGO FREE 3.79-']), [[2, 1, false], [null, 1, true]]);
});

test('the size printed on the line, when the reader left it out', () => {
  const read = (line) => { const pack = printedSize(line); return pack && [pack.size, pack.unit]; };
  assert.deepEqual(read('BUTTER UNSLTD 1LB'), [1, 'lb']);
  assert.deepEqual(read('EGGS LARGE 18CT 5.49'), [18, 'piece']);
  assert.deepEqual(read('VANILLA EXTRACT 8OZ'), [8, 'oz']);
  assert.deepEqual(read('VANILLA EXTRACT 80Z'), [8, 'oz']);
  assert.deepEqual(read('OLIVE OIL 16.9 FL OZ 8.99'), [16.9, 'fl_oz']);
  assert.deepEqual(read('MILK 2% 1GAL 3.89'), [1, 'gallon']);
  assert.deepEqual(read('FLOUR 2,5KG'), null);
  assert.deepEqual(read('SUGAR 500 G 1.20'), [500, 'g']);
  assert.deepEqual(read('BUTTER 1LB 2 @ 5.79'), [1, 'lb']);
  assert.deepEqual(read('2.31 lb @ 0.59/lb'), [2.31, 'lb']);
  // Not sure, so the Library or the person says it
  for (const line of ['COLA 6X16OZ', 'BUTTER 4/1LB', 'MILK 1/2 GAL', 'CHIPS 12CT 1OZ', 'SUGAR POWDERED 10X', 'BANANAS 1.36', 'GUM 2 @ 1.00']) assert.equal(read(line), null, line);
  assert.deepEqual(cleanItems([item('FLOUR AP 5LB', 4.29)]).map((line) => [line.pack_size, line.pack_unit]), [[5, 'lb']]);
  assert.deepEqual(cleanItems([item('FLOUR AP 5LB', 4.29, { pack_size: 10, pack_unit: 'lb' })])[0].pack_size, 10);
});
