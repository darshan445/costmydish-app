import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MEAL_STYLES, adultPortions, cateringPrice, planFood, styleItems } from '../lib/catering.js';

test('children count as half an adult by default', () => {
  assert.equal(adultPortions({ adults: 40, children: 20 }), 50);
  assert.equal(adultPortions({ adults: 40, children: 20, childPercent: 75 }), 55);
});

test('50 adults at a buffet with 10% extra', () => {
  const { lines } = planFood({ items: styleItems('buffet'), adults: 50 });
  const by = Object.fromEntries(lines.map((line) => [line.id, line]));
  assert.equal(by.protein.total.toFixed(1), '24.1'); // 7 oz × 55 ÷ 16
  assert.equal(by.starch.total.toFixed(1), '6.9'); // ½ cup × 55 ÷ 4
  assert.equal(by.rolls.total, 83); // 82.5 rounded up
});

test('whole counts do not gain a piece from rounding', () => {
  const { lines } = planFood({ items: styleItems('taco'), adults: 100, extraPercent: 10 });
  assert.equal(lines.find((line) => line.id === 'tacoShells').total, 220);
});

test('cost uses the price per total unit, and a 0 portion costs nothing', () => {
  const items = styleItems('bbq').map((item) => ({ ...item, price: 2, perAdult: item.id === 'drinks' ? 0 : item.perAdult }));
  const { lines, foodCost } = planFood({ items, adults: 10, extraPercent: 0 });
  assert.equal(lines.at(-1).cost, 0);
  assert.equal(foodCost.toFixed(4), lines.reduce((sum, line) => sum + line.total * 2, 0).toFixed(4));
});

test('metric items cover the same styles, and appetizers can come before a meal', () => {
  for (const style of Object.keys(MEAL_STYLES)) assert.equal(styleItems(style, false).length, styleItems(style, true).length);
  assert.equal(styleItems('plated', true, { starters: true })[0].id, 'startersPieces');
  assert.equal(styleItems('appetizers', true, { starters: true })[0].id, 'appetizers');
});

test('price per person covers food at target plus shared staff and extras', () => {
  const result = cateringPrice({ guests: 50, foodCostPerGuest: 4.5, targetPercent: 30, labour: 360, extras: 150 });
  assert.equal(result.foodPrice, 15);
  assert.equal(result.extrasPerGuest, 10.2);
  assert.equal(result.perPerson, 25.2);
  assert.equal(result.quote, 1260);
  assert.equal(cateringPrice({ guests: 0, foodCostPerGuest: 4, targetPercent: 30 }).perPerson, null);
});
