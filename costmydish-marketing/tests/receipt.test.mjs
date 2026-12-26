import assert from 'node:assert/strict';
import test from 'node:test';
import { isLiquid } from '../lib/dish-rows.js';
import { dishImpact } from '../lib/price-impact.js';
import { allowanceText, alreadySaved, boughtRows, editRow, mendLine, newIngredient, packPrice, readAllowance, receiptStock, reviewRows, startRows, withPackaging, withTarget } from '../lib/receipt.js';

const lib = (id, name, price, size, unit, waste = 0) => ({ id, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: waste });
const LIBRARY = [lib('butter', 'Butter', 4, 250, 'g'), lib('flour', 'All-purpose flour', 2.5, 1, 'kg'), lib('eggs', 'Eggs', 3.6, 1, 'dozen'), lib('chicken', 'Chicken thighs', 9, 1, 'kg')];
const line = (name, packs, size, unit, total, extra = {}) => ({ raw_text: name.toUpperCase(), name, kind: 'food', packs, pack_size: size, pack_unit: unit, line_total: total, unsure: false, ...extra });
const review = (lines, library = LIBRARY, picked) => reviewRows(startRows(lines, library), library, picked);
const one = (item, library) => review([item], library)[0];

test('price of one pack', () => {
  assert.equal(packPrice(7, 2), 3.5);
  assert.equal(packPrice(10, 3), 3.33);
  assert.equal(packPrice(3.6, 12), 0.3);
  assert.equal(packPrice(1, 300), 0.0033);
});

test('a sure match is ready, and only the price changes when the pack is the same', () => {
  const state = one(line('Butter', 2, 250, 'g', 9));
  assert.equal(state.status, 'ready');
  assert.deepEqual(state.values, { purchase_price: 4.5, purchase_quantity: 250, purchase_unit: 'g' });
  assert.equal(Math.round(state.change * 1000), 125);
  // Written another way, still the same pack
  assert.deepEqual(one(line('flour', 1, 1000, 'g', 3)).values, { purchase_price: 3, purchase_quantity: 1, purchase_unit: 'kg' });
  assert.equal(one(line('Eggs', 1, 12, 'piece', 3.6)).status, 'same');
});

test('OZ on a liquid is fluid ounces', () => {
  const vanilla = lib('vanilla', 'Vanilla extract', 18, 12, 'fl_oz');
  const scanned = line('Vanilla extract', 1, 16, 'oz', 22.99, { raw_text: 'VANILLA EXT PURE 16OZ' });
  const state = one(scanned, [vanilla]);
  assert.deepEqual([state.status, state.fluid, state.values], ['ready', true, { purchase_price: 22.99, purchase_quantity: 16, purchase_unit: 'fl_oz' }]);
  assert.equal(Math.round(state.change * 1000), -42);
  // The recipe that uses teaspoons keeps its cost
  const dish = { id: 'd', name: 'Cookies', recipe_ingredients: [{ quantity: 2, unit: 'tsp', ingredient: { ...vanilla, ...state.values } }], cost: { missing: 0, main: { quantity: 24, price: 2, target: 30 }, formats: [] } };
  assert.equal(dishImpact([dish], { before: { vanilla } })[0].broken, false);
  // The Library decides: someone who buys it by weight keeps weight, and anything bought by volume gets fluid ounces
  assert.equal(one(scanned, [lib('vanilla', 'Vanilla extract', 18, 12, 'oz')]).values.purchase_unit, 'oz');
  assert.equal(one(line('Sour cream', 1, 16, 'oz', 3), [lib('sour', 'Sour cream', 2, 8, 'fl_oz')]).values.purchase_unit, 'fl_oz');
  // Picking another ingredient by hand decides again, a typed unit stays
  const flour = lib('flour', 'Flour', 3, 5, 'lb');
  const [start] = startRows([line('Mystery bottle', 1, 16, 'oz', 5)], [vanilla, flour]);
  assert.deepEqual([start.unit, withTarget(start, vanilla).unit, withTarget(withTarget(start, vanilla), flour).unit, withTarget(start, null).unit], ['oz', 'fl_oz', 'oz', 'oz']);
  assert.equal(withTarget(editRow(start, { unit: 'oz' }), vanilla).unit, 'oz');
  // New ingredients go by name
  assert.equal(one(scanned, []).values.purchase_unit, 'fl_oz');
  assert.equal(one(line('Chocolate chips', 1, 12, 'oz', 3), []).values.purchase_unit, 'oz');
  for (const name of ['Vanilla extract', 'Olive oil', 'Whole milk', 'Milk, whole', 'Heavy whipping cream', 'Apple cider vinegar', 'Soy sauce', 'Light corn syrup', 'Chicken broth', 'Oat milk', 'Vanilla']) assert.equal(isLiquid(name), true, name);
  for (const name of ['Flour', 'Honey', 'Tomato sauce', 'Chocolate syrup', 'Cream cheese', 'Sour cream', 'Milk powder', 'Dry milk', 'Sweetened condensed milk', 'Milk chocolate', 'Buttermilk pancake mix', 'Vanilla almond granola', 'Tuna in olive oil', 'Water chestnuts', 'Vanilla sugar', 'Butter']) assert.equal(isLiquid(name), false, name);
});

test('slips of the reader that the printed text gives away', () => {
  // As the live reader answered on 25 December 2026
  const mend = (raw_text, name, pack_size, pack_unit) => { const fixed = mendLine({ raw_text, name, pack_size, pack_unit }); return [fixed.name, fixed.pack_size, fixed.pack_unit]; };
  assert.deepEqual(mend('1 BG 25 LB SUGAR POWDERED 10X 21.10 21.10', 'SUGAR', 25, 'lb'), ['powdered sugar', 25, 'lb']);
  assert.deepEqual(mend('2 BG 50 LB FLOUR BREAD UNBLEACHED 22.85 45.70', 'FLOUR', 50, 'lb'), ['bread flour', 50, 'lb']);
  assert.deepEqual(mend('220418 LT BRN SUGAR 7LB', 'brown sugar', 7, 'lb'), ['light brown sugar', 7, 'lb']);
  assert.deepEqual(mend('339142 BUTTER UNSLTD 4/1LB', 'butter', 4, 'lb'), ['unsalted butter', 4, 'lb']);
  assert.deepEqual(mend('CRM CHEESE 80Z 2.99 F', 'cream cheese', 80, 'oz'), ['cream cheese', 8, 'oz']);
  assert.deepEqual(mend('803122 HVY WHIP CRM 640Z', 'heavy whipping cream', 640, 'ml'), ['heavy whipping cream', 64, 'oz']);
  // What is right stays: a real 80 oz, a plain name, and nothing is guessed
  assert.deepEqual(mend('MILK 80 OZ', 'milk', 80, 'oz'), ['milk', 80, 'oz']);
  assert.deepEqual(mend('GM SUGAR 4LB', 'sugar', 4, 'lb'), ['sugar', 4, 'lb']);
  assert.deepEqual(mend('BREAD FLOUR 25LB', 'bread flour', 25, 'lb'), ['bread flour', 25, 'lb']);
  // So powdered sugar never lands on granulated
  const sugars = [lib('gran', 'Granulated sugar', 4, 4, 'lb'), lib('pow', 'Powdered sugar', 2.79, 2, 'lb')];
  assert.equal(one(line('SUGAR', 1, 25, 'lb', 21.1, { raw_text: '1 BG 25 LB SUGAR POWDERED 10X' }), sugars).item.id, 'pow');
  // Two packs read as one: it asks, and says where to look
  assert.match(one(line('butter', 1, 1, 'lb', 11.58, { raw_text: 'LAND BTR UNSLT 1LB 11.58' }), [lib('b', 'Unsalted butter', 4.99, 1, 'lb')]).checks[0], /goes up by 132%\. If you bought more than one, change “Packs bought”/);
});

test('another pack size changes price, size and unit together', () => {
  const state = one(line('Butter', 1, 1, 'lb', 6));
  assert.equal(state.samePack, false);
  assert.deepEqual(state.values, { purchase_price: 6, purchase_quantity: 1, purchase_unit: 'lb' });
  assert.ok(state.change < 0 && state.change > -0.5);
});

test('likely names, other kinds of unit and unknown names wait for a choice', () => {
  // Same word, other cut: only a suggestion
  assert.deepEqual([one(line('Chicken breast', 1, 1, 'kg', 9))].map(({ status, row }) => [status, row.suggestionId]), [['choose', 'chicken']]);
  const eggs = one(line('Eggs', 1, 600, 'g', 4));
  assert.deepEqual([eggs.status, eggs.row.suggestionId], ['choose', 'eggs']);
  const picked = reviewRows([withTarget(eggs.row, LIBRARY[2])], LIBRARY)[0];
  assert.equal(picked.status, 'check');
  assert.match(picked.checks[0], /by count, the receipt by weight/);
  assert.deepEqual(picked.values, { purchase_price: 4, purchase_quantity: 600, purchase_unit: 'g' });
  const unknown = one(line('Saffron', 1, 1, 'g', 9));
  assert.deepEqual([unknown.status, unknown.row.suggestionId], ['choose', null]);
  assert.equal(one(line('Light bulb', 1, null, null, 3, { kind: 'other' })).status, 'skip');
  assert.equal(one(line('Butter', 1, 250, 'g', 4.2, { kind: 'other' })).status, 'skip');
});

test('no size, no price, unsure and big moves need a tick; typing takes the tick back', () => {
  const noSize = one(line('Butter', 2, null, null, 9));
  assert.deepEqual([noSize.status, noSize.values.purchase_price, noSize.values.purchase_quantity], ['check', 4.5, 250]);
  assert.match(noSize.checks[0], /No pack size/);
  const ticked = { ...noSize.row, checked: true };
  assert.equal(reviewRows([ticked], LIBRARY)[0].status, 'ready');
  assert.equal(reviewRows([editRow(ticked, { total: '9.50' })], LIBRARY)[0].status, 'check');
  // A typed size is the person's own
  assert.equal(reviewRows([editRow(ticked, { size: '500' })], LIBRARY)[0].status, 'ready');

  const noPrice = one(line('Butter', 1, 250, 'g', null, { unsure: true }));
  assert.equal(noPrice.status, 'fix');
  const typed = reviewRows([editRow(noPrice.row, { total: '4.40' })], LIBRARY)[0];
  assert.deepEqual([typed.status, typed.checks], ['check', ['We couldn’t read the price']]);
  assert.equal(one(line('Butter', null, 250, 'g', 4.4, { unsure: true })).row.packs, '1');
  assert.match(one(line('Butter', null, 250, 'g', 4.4, { unsure: true })).checks[0], /how many/);
  assert.equal(one(line('Butter', 1, 250, 'g', 6)).status, 'ready');
  assert.match(one(line('Butter', 1, 250, 'g', 6.1)).checks[0], /goes up by 5[23]%/);
  assert.match(one(line('Butter', 1, 250, 'g', 1.9)).checks[0], /goes down by 53%/);
  assert.equal(reviewRows([editRow(noSize.row, { total: '2,50' })], LIBRARY)[0].problems.total.includes('comma'), true);
});

test('several lines of one ingredient: the last sets the price unless another is picked', () => {
  const lines = [line('Butter', 1, 250, 'g', 4.2), line('Flour', 1, 1, 'kg', 2.6), line('Unsalted butter', 2, 250, 'g', 8.8)];
  const states = review(lines);
  assert.deepEqual(states.map((state) => [state.status, state.twins]), [['other', 2], ['ready', 1], ['ready', 2]]);
  assert.deepEqual(review(lines, LIBRARY, { 'lib:butter': 'line-0' }).map((state) => state.status), ['ready', 'ready', 'other']);
  // The same for two lines of one new ingredient
  const fresh = startRows([line('Sugar', 1, 1, 'kg', 2), line('sugar', 1, 1, 'kg', 2.2)], []);
  assert.deepEqual(reviewRows(fresh, []).map((state) => state.status), ['other', 'ready']);
});

test('a first receipt starts as new ingredients, as many as fit', () => {
  const rows = startRows([line('Sugar', 1, 1, 'kg', 2), line('Bulb', 1, null, null, 2, { kind: 'other' }), line('Milk', 1, null, null, 2), line('Salt', 1, 500, 'g', 1)], [], 2);
  assert.deepEqual(rows.map((row) => row.action), ['new', 'skip', 'new', 'choose']);
  const [sugar, , milk] = reviewRows(rows, []);
  assert.deepEqual(newIngredient(sugar), { name: 'Sugar', purchase_price: 2, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0, notes: null });
  assert.deepEqual([milk.status, Object.keys(milk.problems)], ['fix', ['size', 'unit']]);
  // A new name that is already there can't be added twice
  const twin = reviewRows([withTarget(startRows([line('butter', 1, 250, 'g', 4)], LIBRARY)[0], null)], LIBRARY)[0];
  assert.match(twin.problems.name, /already in your ingredients/);
  assert.equal(alreadySaved(LIBRARY[0], { purchase_price: 4, purchase_quantity: 250, purchase_unit: 'g' }), true);
  assert.equal(alreadySaved(LIBRARY[0], { purchase_price: 4, purchase_quantity: 1, purchase_unit: 'g' }), false);
});

test('bought amounts go on the count: lines add up, and what was never counted starts with what was bought', () => {
  const stock = new Map([['butter', { quantity: 0.5, unit: 'kg', low_level: null }], ['eggs', { quantity: 6, unit: 'piece', low_level: null }]]);
  const rows = startRows([line('Butter', 2, 250, 'g', 8), line('Butter', 1, 1, 'kg', 14), line('Eggs', 1, 600, 'g', 4), line('Flour', 1, 1, 'kg', 2)], LIBRARY)
    .map((row) => ({ ...row, saved: true, libraryId: row.libraryId ?? 'eggs' }));
  const bought = boughtRows(rows, LIBRARY);
  assert.equal(bought.length, 4);
  assert.equal(boughtRows(rows, LIBRARY, ['line-0']).length, 3);
  assert.deepEqual(receiptStock(bought, stock), {
    changes: [{ id: 'butter', name: 'Butter', unit: 'kg', before: 0.5, used: 1.5, after: 2 }, { id: 'flour', name: 'All-purpose flour', unit: 'kg', before: null, used: 1, after: 1, first: true }],
    skipped: [{ id: 'eggs', name: 'Eggs', reason: 'unit' }],
  });
});

test('allowance text comes from the server numbers', () => {
  assert.equal(allowanceText(readAllowance({ limit: 3, used: 1, remaining: 2, period: 'total' })), '2 of 3 free scans left');
  assert.equal(allowanceText(readAllowance({ limit: 20, used: 1, remaining: 19, period: 'month' })), '19 of 20 scans left this month');
  assert.equal(readAllowance(null), null);
});

// ---- Boxes and bags ----

const BOXES = [{ id: 'box', name: 'Window box', cost: 0.48, pack_price: 24, pack_quantity: 50 }];
const boxLine = (name, packs, size, total, extra = {}) => line(name, packs, size, size == null ? null : 'piece', total, { kind: 'packaging', ...extra });
const boxed = (item, library = LIBRARY, packaging = BOXES) => reviewRows(startRows([item], library, Infinity, packaging), library, {}, packaging)[0];

test('a box on the receipt goes to packaging, priced by the piece', () => {
  const known = boxed(boxLine('Window box', 2, 50, 54));
  assert.deepEqual([known.status, known.row.action, known.packagingItem.id], ['ready', 'packaging', 'box']);
  assert.deepEqual(known.values, { name: 'Window box', cost: 0.54, pack_price: 27, pack_quantity: 50 });
  assert.equal(Math.round(known.change * 1000), 125);
  assert.equal(boxed(boxLine('window BOX', 1, 50, 24)).status, 'same');
  // New ones are added, a dozen is 12
  const fresh = boxed(line('Cookie bags', 1, 2, 'dozen', 6, { kind: 'packaging' }));
  assert.deepEqual([fresh.status, fresh.values], ['ready', { name: 'Cookie bags', cost: 0.25, pack_price: 6, pack_quantity: 24 }]);
});

test('almost the name of a saved box: she is asked, so it is not saved twice', () => {
  const row = boxed(boxLine('Cookie window box', 1, 50, 27));
  assert.equal(row.status, 'check');
  assert.match(row.checks[0], /You already have “Window box”/);
  const picked = reviewRows([withPackaging(row.row, BOXES[0])], LIBRARY, {}, BOXES)[0];
  assert.deepEqual([picked.status, picked.packagingItem.id, picked.values.cost], ['ready', 'box', 0.54]);
});

test('packaging without a count: the saved one to be checked, or she fills it in', () => {
  const saved = boxed(boxLine('Window box', 1, null, 26));
  assert.deepEqual([saved.status, saved.values.cost], ['check', 0.52]);
  assert.match(saved.checks[0], /doesn’t say how many/);
  const open = boxed(boxLine('Parchment', 1, null, 9));
  assert.deepEqual([open.status, open.problems.size], ['fix', 'Enter a number in a pack']);
  // 300 feet of wrap is no count
  assert.equal(boxed(line('Cling wrap', 1, 2, 'lb', 9, { kind: 'packaging' })).status, 'fix');
});

test('a box line with two counts: the pack is the bigger one, to be checked', () => {
  // Read as 6, that would be $7.50 a box
  const two = boxed(line('cookie window box', 1, 6, 'piece', 45, { kind: 'packaging', raw_text: 'WINDOW BOX 6CT COOKIE 50PK' }));
  assert.deepEqual([two.status, two.values], ['check', { name: 'Cookie window box', cost: 0.9, pack_price: 45, pack_quantity: 50 }]);
  assert.match(two.checks.at(-1), /more than one count: 6 and 50. We took 50/);
  // The reader took "50PK" for 50 packs
  assert.deepEqual(boxed(line('Window box', 50, 6, 'piece', 45, { kind: 'packaging', raw_text: 'WINDOW BOX 6CT COOKIE 50PK' })).values, { name: 'Window box', cost: 0.9, pack_price: 45, pack_quantity: 50 });
  assert.equal(boxed(line('cello bags', 100, null, null, 12, { kind: 'packaging', raw_text: 'CELLO BAGS 100CT' })).values.cost, 0.12);
  assert.equal(boxed(line('cello bags', 2, 100, 'piece', 24, { kind: 'packaging', raw_text: 'CELLO BAGS 100CT 2 @ 12.00' })).values.cost, 0.12);
  assert.equal(boxed(line('cello bags', 1, 100, 'piece', 12, { kind: 'packaging', raw_text: 'CELLO BAGS 100CT' })).status, 'ready');
});

test('packaging she keeps with her ingredients stays there, and a line can move', () => {
  const library = [...LIBRARY, lib('cakebox', 'Cake box', 10, 20, 'piece')];
  assert.equal(boxed(boxLine('Cake box', 1, 20, 11), library).item.id, 'cakebox');
  const [row] = startRows([line('Butter', 1, 250, 'g', 4)], LIBRARY);
  const moved = reviewRows([withPackaging(row, null)], LIBRARY, {}, BOXES)[0];
  assert.deepEqual([moved.row.action, moved.status], ['packaging', 'fix']);
  const twin = reviewRows([withPackaging({ ...row, name: 'window box' }, null)], LIBRARY, {}, BOXES)[0];
  assert.match(twin.problems.name, /already in your packaging/);
  // It never counts as something for the shelf
  assert.deepEqual(boughtRows([{ ...moved.row, saved: true, packagingId: 'box' }], LIBRARY), []);
});
