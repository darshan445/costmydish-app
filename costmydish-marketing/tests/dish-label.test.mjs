import assert from 'node:assert/strict';
import { test } from 'node:test';
import { labelRecord, labelStart, recipeFingerprint } from '../lib/dish-label.js';
import { jsonbSize, LABEL_MAX_BYTES } from '../lib/jsonb-size.js';
import { sortByWeight } from '../lib/food-label.js';

const ingredient = (id, name, price = 2) => ({ id, name, purchase_price: price, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0 });
const FLOUR = ingredient('flour', 'All-purpose flour');
const CHIPS = ingredient('chips', 'Chocolate chips');
const EGGS = ingredient('eggs', 'Eggs');
const makeDish = (rows, name = 'Cookies') => ({ id: 'd', name, recipe_ingredients: rows.map(([item, quantity, unit], index) => ({ id: `r${index}`, quantity, unit, ingredient: item })) });
const dish = makeDish([[EGGS, 2, 'piece'], [CHIPS, 170, 'g'], [FLOUR, 2, 'cup']]);
const row = (start, id) => start.values.rows.find((item) => item.id === id);
/** The database rows after saving these values. */
function store(target, values) {
  const next = labelRecord(target, values);
  return { record: { label: JSON.parse(JSON.stringify(next.label)), recipe_fingerprint: next.confirmed ? next.fingerprint : null, checked_at: next.confirmed ? '2026-12-22' : null }, madeOf: next.madeOf, settings: next.settings };
}

test('weights: cups from our chart, eggs from USDA, heaviest first', () => {
  const start = labelStart(dish);
  assert.deepEqual([row(start, 'flour').unit, row(start, 'flour').estimated], ['g', true]);
  assert.ok(Number(row(start, 'flour').weight) > 200);
  assert.deepEqual([row(start, 'eggs').weight, row(start, 'eggs').estimated], ['100', true]);
  const order = sortByWeight(start.values.rows.map((item) => ({ ...item, weight: item.weight ? Number(item.weight) : null }))).map((item) => item.id);
  assert.deepEqual(order, ['flour', 'chips', 'eggs']);
  assert.equal(start.values.confirmed, false);
});

test('the same ingredient used twice is one entry', () => {
  const start = labelStart(makeDish([[FLOUR, 100, 'g'], [CHIPS, 120, 'g'], [FLOUR, 1, 'oz']]));
  assert.equal(start.values.rows.length, 2);
  assert.equal(row(start, 'flour').weight, '128.3');
});

test('packaging saved as an ingredient stays off the label unless put back', () => {
  const boxed = makeDish([[FLOUR, 100, 'g'], [ingredient('box', 'Cake box'), 1, 'piece']]);
  const start = labelStart(boxed);
  assert.deepEqual(start.values.off.map((item) => item.id), ['box']);
  const back = labelStart(boxed, store(boxed, { ...start.values, rows: [...start.values.rows, ...start.values.off], off: [] }));
  assert.deepEqual(back.values.off, []);
});

test('fingerprint: ingredients, amounts, units and made-of text count; price and order do not', () => {
  const print = recipeFingerprint(dish, { chips: 'sugar' });
  assert.ok(print.length <= 200);
  assert.equal(recipeFingerprint(makeDish([[FLOUR, 2, 'cup'], [EGGS, 2, 'piece'], [{ ...CHIPS, purchase_price: 99 }, 170, 'g']]), { chips: ' sugar ' }), print);
  assert.notEqual(recipeFingerprint(dish, { chips: 'sugar, milk' }), print);
  assert.notEqual(recipeFingerprint(makeDish([[EGGS, 3, 'piece'], [CHIPS, 170, 'g'], [FLOUR, 2, 'cup']]), { chips: 'sugar' }), print);
  assert.notEqual(recipeFingerprint(makeDish([[EGGS, 2, 'piece'], [CHIPS, 170, 'oz'], [FLOUR, 2, 'cup']]), { chips: 'sugar' }), print);
  assert.notEqual(recipeFingerprint(makeDish([[{ ...EGGS, name: 'Duck eggs' }, 2, 'piece'], [CHIPS, 170, 'g'], [FLOUR, 2, 'cup']]), { chips: 'sugar' }), print);
});

const start = labelStart(dish);
const filled = {
  ...start.values,
  rows: [...start.values.rows.map((item) => (item.id === 'eggs' ? { ...item, weight: '100' } : item.id === 'chips' ? { ...item, sub: 'sugar, soy lecithin', name: 'Dark chocolate chips' } : item)), { id: 'extra-x', name: 'Water', weight: '10', unit: 'g', sub: '' }],
  overrides: { 'tree-nuts': true, milk: false }, details: { 'tree-nuts': 'almonds' }, confirmed: true, weight: '12', business: 'Shop\nStreet 1', homeKitchen: true, price: '$6', sheetId: '4x2',
};

test('a saved label comes back as it was', () => {
  const again = labelStart(dish, store(dish, filled));
  assert.equal(again.changed, false);
  assert.equal(again.values.confirmed, true);
  assert.deepEqual({ ...again.values, rows: again.values.rows.map(({ name, weight, unit, sub }) => [name, weight, unit, sub]) }, { ...filled, rows: filled.rows.map(({ name, weight, unit, sub }) => [name, weight, unit, sub]) });
});

test('a changed recipe says what changed, asks for a new check and brings unticked allergens back', () => {
  const saved = store(dish, filled);
  const milk = ingredient('milk', 'Milk');
  const changed = labelStart(makeDish([[EGGS, 4, 'piece'], [CHIPS, 170, 'g'], [milk, 50, 'ml']]), saved);
  assert.equal(changed.changed, true);
  assert.equal(changed.values.confirmed, false);
  assert.deepEqual(changed.changes.sort(), ['All-purpose flour was removed', 'Milk was added', 'The amount of Eggs changed']);
  assert.deepEqual(changed.values.overrides, { 'tree-nuts': true });
  // The weight typed for 2 eggs follows to 4
  assert.equal(row(changed, 'eggs').weight, '200');
  // An allergen unticked before the first check is not trusted either
  const unchecked = labelStart(makeDish([[milk, 50, 'ml']]), store(dish, { ...filled, confirmed: false }));
  assert.deepEqual([unchecked.changed, unchecked.values.overrides.milk], [false, undefined]);
});

test('the label name follows a renamed recipe until it has its own', () => {
  const saved = store(dish, filled);
  assert.equal(labelStart({ ...dish, name: 'Best cookies' }, saved).values.name, 'Best cookies');
  assert.equal(labelStart({ ...dish, name: 'Best cookies' }, store(dish, { ...filled, name: 'Shop cookies' })).values.name, 'Shop cookies');
});

test('broken or empty saved data still opens', () => {
  const odd = labelStart(dish, { record: { label: { names: [], weights: 'x', extra: [null], off: null, allergens: { milk: 'yes' }, sheetId: 'gone' }, recipe_fingerprint: null, checked_at: null } });
  assert.equal(odd.values.sheetId, '4x3.33');
  assert.deepEqual(odd.values.overrides, {});
  assert.equal(labelStart({ id: 'd', name: 'Empty', recipe_ingredients: [{ id: 'r', quantity: 1, unit: 'g', ingredient: null }] }).removed, 1);
});

test('a long label still fits the table: the list of what changed goes first, then it says so', () => {
  const extra = (count, length) => Array.from({ length: count }, (_, index) => ({ id: `extra-${index}`, name: `Extra ${index}`, weight: '1', unit: 'g', sub: 'x'.repeat(length) }));
  const items = Array.from({ length: 60 }, (_, index) => ingredient(`5f0c8a52-7f0e-4a35-9c1d-${String(index).padStart(12, '0')}`, `Ingredient number ${index}`));
  const big = makeDish(items.map((item) => [item, 100, 'g']));
  const values = labelStart(big).values;
  assert.equal(labelRecord(big, values).label.source.length, 60);
  const long = labelRecord(big, { ...values, rows: [...values.rows, ...extra(7, 1500)] });
  assert.deepEqual([long.label.source, long.tooLong], [undefined, false]);
  assert.ok(jsonbSize(long.label) <= LABEL_MAX_BYTES);
  assert.equal(labelRecord(big, { ...values, rows: [...values.rows, ...extra(10, 1900)] }).tooLong, true);
});

test('the size estimate counts bytes, not letters', () => {
  for (const value of [{ a: 1 }, ['x', 'é', '寿司'], { a: { b: [1.25, null, true] } }, {}]) assert.ok(jsonbSize(value) >= 8);
  assert.ok(jsonbSize({ name: '寿司'.repeat(100) }) > 600);
});
