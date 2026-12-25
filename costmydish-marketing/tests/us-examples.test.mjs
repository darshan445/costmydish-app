import assert from 'node:assert/strict';
import test from 'node:test';
import { rowCost } from '../lib/dish-rows.js';
import { greeting, emailUrl, textUrl } from '../lib/quote.js';
import { readNumber, numberError } from '../lib/tool-number.js';
import { usRows } from '../lib/us-examples.js';

const cost = (rows) => rows.map(([name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent = '']) => rowCost({ name, buyPrice, buyQty, buyUnit, useQty, useUnit, wastePercent }).cost);
const COOKIES = [
  ['All-purpose flour', '2.50', '1', 'kg', '250', 'g'], ['Butter', '8.00', '1', 'kg', '150', 'g'], ['Eggs', '0.30', '1', 'each', '2', 'each'], ['Sugar', '1.80', '1', 'kg', '100', 'g'],
  ['Milk', '1.20', '1', 'l', '240', 'ml'], ['Vanilla extract', '15.00', '1', 'l', '5', 'ml'], ['Icing sugar', '2.20', '1', 'kg', '400', 'g'], ['Chicken breast', '9.00', '1', 'kg', '500', 'g', '10'], ['Fettuccine', '3.00', '500', 'g', '400', 'g'],
];

test('example recipes in US units cost the same, line by line and in total', () => {
  const us = usRows(COOKIES);
  assert.deepEqual(us.map(([name, , qty, unit, used, usedUnit]) => `${name}: ${used} ${usedUnit} from ${qty} ${unit}`), [
    'All-purpose flour: 2 cup from 5 lb', 'Butter: ⅔ cup from 1 lb', 'Eggs: 2 each from 1 each', 'Sugar: ½ cup from 4 lb', 'Milk: 1 cup from 1 gallon', 'Vanilla extract: 1 tsp from 8 fl_oz',
    'Powdered sugar: 3½ cup from 2 lb', 'Chicken breast: 1 lb from 1 lb', 'Fettuccine: 14 oz from 1 lb',
  ]);
  cost(COOKIES).forEach((before, index) => assert.ok(Math.abs(before - cost(us)[index]) < 0.011, us[index][0]));
  const total = (rows) => cost(rows).reduce((sum, value) => sum + value, 0).toFixed(2);
  assert.equal(total(us), total(COOKIES));
});

test('kitchen fractions are numbers in the free tools too', () => {
  assert.deepEqual(['1 1/2', '1½', '½', '3/4', '2', '1.25', '11/2'].map((text) => readNumber(text, {})), [1.5, 1.5, 0.5, 0.75, 2, 1.25, 5.5]);
  for (const text of ['1/0', '1/', 'a half', '1 2']) assert.equal(numberError(text), 'Enter a valid number', text);
});

test('a message greets a person by first name and a business by its whole name', () => {
  assert.deepEqual(['Emily Carter', 'Ann', 'Mary Jo Smith', 'The Corner Cafe', 'Smith & Sons', 'Oak Street Bakery', 'Mrs Carter', ''].map(greeting), ['Hi Emily,', 'Hi Ann,', 'Hi Mary,', 'Hi The Corner Cafe,', 'Hi Smith & Sons,', 'Hi Oak Street Bakery,', 'Hi Mrs Carter,', 'Hi,']);
  assert.equal(emailUrl('Hi & bye', 'Quote 7', 'Emily, emily@example.com 512 555 0100'), 'mailto:emily@example.com?subject=Quote%207&body=Hi%20%26%20bye');
  assert.equal(textUrl('Hi', 'emily2@example.com (512) 555-0100'), 'sms:5125550100?&body=Hi');
  assert.equal(textUrl('Hi', ''), 'sms:?&body=Hi');
});
