import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planParam, readPlanParam, shoppingList } from '../lib/batch-plan.js';
import { extrasAreValid, extrasFromRecord, extrasToRecord, formatCost, goalPrice, normalizeExtras, sizeCost, sizePrice, withFullCost } from '../lib/full-cost.js';
import { kitchenSheetHtml, packingList } from '../lib/kitchen-sheet.js';
import { dishImpact } from '../lib/price-impact.js';
import { changedLines, dishLine, normalizeQuote, quotePlan, refreshLines } from '../lib/quote.js';
import { formatTitle, newSize, quickSizes, sizeErrors, sizeFormats, sizeHolds, sizeName, sizesAreValid, sizesOf } from '../lib/sizes.js';
import { stepsIn, stepsList } from '../lib/steps.js';
import { normalizeWizardDish } from '../lib/wizard-draft.js';

const near = (value, expected) => assert.ok(Math.abs(value - expected) < 1e-9, `${value} is not ${expected}`);
const bag = { name: 'Bag', cost: '0.45', quantity: '1', per: 'item' };
const sticker = { name: 'Sticker', cost: '0.15', quantity: '1', per: 'item' };
const windowBox = { name: 'Window box', cost: '0.80', quantity: '1' };
const box = { ...newSize('box', 'piece', '6'), packaging: [windowBox], each: false, price: '12' };
const dozen = { ...newSize('dozen', 'piece', '12'), packaging: [] };
// 24 cookies: $7.20 of ingredients, an hour at $18
const extras = { packaging: [bag, sticker], labourMinutes: '60', labourRate: '18', overheadType: 'amount', overheadValue: '', sizes: [box, dozen] };
const batch = { ingredientCost: 7.2, makes: 24 };

const format = (id, unitName, quantity, price, isDefault = false) => ({ id, unitName, unitLabel: null, isDefault, quantity, price, target: 30, costPerUnit: 7.2 / quantity, suggestedPrice: null, status: price == null ? null : 'good', foodCostPercent: price == null ? null : (7.2 / quantity / price) * 100 });
const cookies = (own = extras) => {
  const formats = [format('one', 'piece', 24, 2, true), format('six', 'box', 4, 12), format('twelve', 'dozen', 2, null)];
  const cost = { missing: 0, totalCost: 7.2, target: 30, main: formats[0], formats, lines: [{ id: 'r', cost: 7.2 }] };
  const flour = { id: 'flour', name: 'Bread flour', purchase_price: 7.2, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0 };
  return { id: 'cookies', name: 'Cookies', extras: own, usedIn: [], recipe_ingredients: [{ id: 'r', quantity: 1, unit: 'kg', ingredient: flour }], cost: withFullCost(cost, own) };
};

test('a box of 6 costs six cookies and its own box, not their bags', () => {
  const six = sizeCost(extras, box, batch);
  near(six.food, 1.8);
  // 6 × (0.30 + 0.75 of her time) + 0.80
  near(six.cost, 7.1);
  // The dozen keeps the bag and sticker of every cookie
  near(sizeCost(extras, dozen, batch).cost, 12 * (0.3 + 0.75 + 0.6));
  // $1.25 on every cookie is $7.50 on the box; without a goal the food cost target gives the price
  assert.equal(sizePrice({ ...extras, profitType: 'amount', profitValue: '1.25' }, six, 30), 14.6);
  assert.equal(sizePrice(extras, six, 30), goalPrice(1.8 / 0.3 + 5.3, { type: 'percent', value: 1e-9 }));
});

test('names: box of 6, dozen, and the slice of a cake', () => {
  assert.deepEqual([sizeName('box', 6), sizeName('dozen', 12), sizeName('slice', 1 / 12), sizeName('piece', 6), sizeName('whole', 12)], ['Box of 6', 'Dozen', 'Slice', '6 pieces', 'Whole dish']);
  const slice = newSize('slice', 'whole', '12');
  assert.equal(slice.split, true);
  near(sizeHolds(slice), 1 / 12);
  assert.deepEqual(sizeFormats([slice], 2), [{ unitName: 'slice', unitQuantity: 24, sellingPrice: null }]);
  assert.deepEqual(quickSizes('piece', [box]).map(([name]) => name), ['Dozen']);
  assert.deepEqual(quickSizes('whole', []).map(([name]) => name), ['Slices']);
});

test('a size is saved as a selling format the phone app knows, and comes back with its box', () => {
  assert.deepEqual(sizeFormats(extras.sizes, 24), [{ unitName: 'box', unitQuantity: 4, sellingPrice: 12 }, { unitName: 'dozen', unitQuantity: 2, sellingPrice: null }]);
  const record = extrasToRecord(extras);
  // The dozen has nothing of its own to keep
  assert.deepEqual(record.sizes, [{ unit: 'box', holds: 6, packaging: [{ name: 'Window box', cost: 0.8, quantity: 1 }], each: false }]);
  const dish = cookies(extrasFromRecord(record));
  assert.deepEqual(sizesOf(dish), [{ ...box, packaging: [{ name: 'Window box', cost: '0.8', quantity: '1' }] }, dozen]);
  // Saved again after the batch makes 36: still a box of 6
  assert.equal(sizeFormats(sizesOf(dish), 36)[0].unitQuantity, 6);
});

test('the recipe page: each size with its own cost, and a loss shows', () => {
  const { formats, main } = cookies().cost;
  near(formats[0].fullCostPerUnit, 1.65);
  near(formats[1].fullCostPerUnit, 7.1);
  near(formats[2].fullCostPerUnit, 19.8);
  near(formats[1].realProfit, 4.9);
  assert.equal(formatTitle(formats[1], main), 'Box of 6');
  const cheap = cookies({ ...extras, sizes: [{ ...box, packaging: [{ ...windowBox, cost: '6' }] }] });
  assert.equal(cheap.cost.formats[1].status, 'loss');
  // Only a box, no other costs: the single one stays as it was
  const only = cookies({ ...extras, packaging: [], labourMinutes: '', labourRate: '' });
  assert.equal(only.cost.formats[0].fullCostPerUnit, undefined);
  near(only.cost.formats[1].fullCostPerUnit, 2.6);
});

test('mistakes: no count, twice the same size, a wrong price', () => {
  assert.equal(sizesAreValid([box, dozen]), true);
  assert.equal(sizeErrors({ ...box, count: '' }).count, 'Enter a number');
  assert.equal(sizeErrors(box, [box]).count, 'You have this size already');
  assert.equal(extrasAreValid({ ...extras, sizes: [{ ...box, count: '0' }] }), false);
  assert.equal(extrasAreValid({ ...extras, sizes: [{ ...box, price: '1,5' }] }), false);
  assert.deepEqual(normalizeExtras({ sizes: [{ unit: 'rocket' }, null, { unit: 'box', count: 6 }] }).sizes, [{ unit: 'box', count: '6', split: false, price: '', packaging: [], each: true }]);
});

test('a dearer ingredient: the box is measured with its own box in it', () => {
  const dish = cookies();
  const flour = dish.recipe_ingredients[0].ingredient;
  const [impact] = dishImpact([dish], { before: { flour: { ...flour, purchase_price: 4.8 } } });
  const six = impact.formats.find((entry) => entry.id === 'six');
  assert.equal(six.title, 'box of 6');
  // Before: 12 − (6 × (0.20 + 0.75) + 0.80) = 5.50. Now 4.90
  near(six.earned, 5.5);
  near(six.earns, 4.9);
  // Sold in boxes only: the report is about the box, its own box included
  dish.cost.formats[0].price = null;
  const [boxes] = dishImpact([dish], { before: { flour: { ...flour, purchase_price: 4.8 } } });
  assert.equal(boxes.title, 'box of 6');
  near(boxes.cost.before, 6.5);
  near(boxes.cost.after, 7.1);
  near(formatCost(dish.cost.formats[1], dish.cost.main, dish.extras, 7.2), 7.1);
});

test('a quote with boxes: price, cost, and what to bake and buy', () => {
  const dish = cookies();
  const line = dishLine(dish, { code: 'USD', format: dish.cost.formats[1] });
  assert.deepEqual([line.name, line.unit, line.qty, line.price, line.holds], ['Cookies, box of 6', 'box', '1', '12', 6]);
  near(line.dish.cost, 7.1);
  const doc = normalizeQuote({ lines: [{ ...line, qty: '3' }, { ...dishLine(dish, { code: 'USD' }), qty: '10' }] });
  assert.equal(doc.lines[0].holds, 6);
  const plan = quotePlan(doc);
  assert.deepEqual(plan, [{ id: 'cookies', makes: '28', packs: [{ unit: 'box', holds: 6, count: 3 }] }]);
  const address = planParam(plan);
  assert.equal(address, 'cookies:28:box_6_3');
  assert.deepEqual(readPlanParam(address), plan);
  // 3 boxes, and bags for the 10 loose ones only
  const bought = Object.fromEntries(shoppingList([{ dish, makes: 28, packs: plan[0].packs }]).filter((item) => item.packaging).map(({ name, buy }) => [name, buy]));
  assert.deepEqual(bought, { Bag: '10', Sticker: '10', 'Window box': '3' });
  // Dearer now: the line follows. A size that is gone stays as it was quoted
  const dearer = cookies({ ...extras, sizes: [{ ...box, packaging: [{ ...windowBox, cost: '1' }] }] });
  assert.equal(changedLines(doc, new Map([['cookies', dearer]])).length, 1);
  near(refreshLines(doc, new Map([['cookies', dearer]])).lines[0].dish.cost, 7.3);
  const gone = { ...dish, cost: { ...dish.cost, formats: [dish.cost.formats[0]] } };
  assert.equal(changedLines(doc, new Map([['cookies', gone]])).length, 0);
});

test('steps: numbers go, and a pasted recipe brings its own', () => {
  assert.deepEqual(stepsList('1. Mix\n\n 2) Bake\n• Cool\nStep 4: Eat'), ['Mix', 'Bake', 'Cool', 'Eat']);
  assert.deepEqual(stepsList('350 °F oven\n2 minutes more'), ['350 °F oven', '2 minutes more']);
  assert.deepEqual(stepsList('2.5 cups of flour go in\n12-minute rest\n3.Bake'), ['2.5 cups of flour go in', '12-minute rest', 'Bake']);
  const text = 'Brown sugar cookies\nMakes 24\n\nIngredients\n3 cups flour\n\nInstructions:\n1. Cream the butter.\n2. Bake 12 minutes at 350.\n\nNotes\nKeeps a week';
  assert.deepEqual(stepsIn(text), ['Cream the butter.', 'Bake 12 minutes at 350.']);
  assert.deepEqual(stepsIn('2 cups flour\nDirections\nHeat the oven to 350°F and line two baking sheets with paper. Cream the butter and the sugar until it is light. Bake for 12 minutes.'), ['Heat the oven to 350°F and line two baking sheets with paper.', 'Cream the butter and the sugar until it is light.', 'Bake for 12 minutes.']);
  assert.deepEqual(stepsIn('2 cups flour\n1 egg'), []);
  assert.deepEqual(stepsIn('Cake\nMethod\nMix\nFrosting\nMethod\nWhip'), []);
  assert.equal(normalizeWizardDish({ name: 'A', steps: 'Mix' }).steps, 'Mix');
  assert.equal('steps' in normalizeWizardDish({ name: 'A' }), false);
});

test('the kitchen sheet has amounts, steps and packing, and no money at all', () => {
  const html = kitchenSheetHtml({ dish: { ...cookies(), name: 'Cookies & cream' }, makes: 48, yields: '48 pieces', steps: ['Mix <well>', 'Bake'], photo: 'data:image/jpeg;base64,AAAA' });
  assert.match(html, /Cookies &amp; cream/);
  assert.match(html, /Makes 48 pieces · 2 × the recipe/);
  assert.match(html, /2 kg<\/td><td>Bread flour/);
  assert.match(html, /<li>Mix &lt;well&gt;<\/li>/);
  assert.match(html, /<b>Box of 6:<\/b> window box/);
  assert.match(html, /data:image\/jpeg;base64,AAAA/);
  assert.doesNotMatch(html, /[$€£₹]|price|cost/i);
  assert.deepEqual(packingList(cookies()), [['Piece', ['bag', 'sticker']], ['Box of 6', ['window box']], ['Dozen', ['bag', 'sticker']]]);
});
