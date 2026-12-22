import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyMenu, menuCsv, topEarner } from '../lib/menu-engineering.js';

const MENU = [
  { name: 'Star', cost: 4, price: 16, sold: 100 },
  { name: 'Plowhorse', cost: 5, price: 11, sold: 100 },
  { name: 'Puzzle', cost: 5, price: 25, sold: 20 },
  { name: 'Dog, small', cost: 4, price: 9, sold: 10 },
];

test('sorts items by average margin and the 70% popularity rule', () => {
  const result = classifyMenu(MENU);
  assert.equal(result.totalMargin, 1200 + 600 + 400 + 50);
  assert.equal(result.avgMargin.toFixed(2), '9.78'); // 2,250 ÷ 230 items
  assert.equal(result.popularityLine.toFixed(3), '0.175'); // 70% of 1 ÷ 4
  assert.deepEqual(result.rows.map((row) => row.kind), ['star', 'plowhorse', 'puzzle', 'dog']);
});

test('items with a missing number are left out, and an empty menu is safe', () => {
  assert.equal(classifyMenu([...MENU, { name: 'New', cost: null, price: 5, sold: 1 }]).rows.length, 4);
  const empty = classifyMenu([]);
  assert.equal(empty.avgMargin, 0);
  assert.equal(topEarner(empty.rows), null);
});

test('top earner is by total margin, and the CSV has a line per item', () => {
  const { rows } = classifyMenu(MENU);
  assert.equal(topEarner(rows).name, 'Star');
  const lines = menuCsv(rows, { star: 'Star', plowhorse: 'Plowhorse', puzzle: 'Puzzle', dog: 'Dog' }).trim().split('\r\n');
  assert.equal(lines.length, 5);
  assert.equal(lines[1], 'Star,4.00,16.00,100,12.00,25.0,43.5,1200.00,Star');
  assert.ok(lines[4].startsWith('"Dog, small",'));
});
