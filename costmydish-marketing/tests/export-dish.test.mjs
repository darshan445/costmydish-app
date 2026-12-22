import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  csvEscape,
  dishSheetFilename,
  formatQuantity,
  generateDishCsv,
  generateDishSheetHtml,
  generateLibraryCsv,
  libraryFilename,
  priceChanges,
  sellingFormatName,
  slugifyFilename,
} from '../lib/export-dish.js';

const BOM = '﻿';
const generatedAt = new Date('2026-12-18T10:00:00Z');

// Shape of lib/dashboard-data.js loadDish(): the recipe row plus its cost picture
const dish = {
  id: 'd1',
  name: 'Brownies, "fudgy"',
  category: 'dessert',
  target_food_cost_percent: 30,
  recipe_ingredients: [
    { id: 'r1', quantity: 200, unit: 'g', ingredient: { id: 'i1', name: 'Butter', purchase_price: 5, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0 } },
    { id: 'r2', quantity: 0.5, unit: 'kg', ingredient: { id: 'i2', name: 'Sugar', purchase_price: 2, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 10 } },
  ],
  cost: {
    totalCost: 2,
    target: 30,
    lines: [
      { id: 'r1', ingredientId: 'i1', name: 'Butter', quantity: 200, unit: 'g', cost: 1 },
      { id: 'r2', ingredientId: 'i2', name: 'Sugar', quantity: 0.5, unit: 'kg', cost: 1 },
    ],
    main: { quantity: 12, unitName: 'piece', unitLabel: 'Piece', costPerUnit: 2 / 12, suggestedPrice: 0.56 },
    formats: [
      {
        id: 'f1', isDefault: true, unitName: 'piece', unitLabel: 'Piece', quantity: 12, price: 1,
        costPerUnit: 2 / 12, suggestedPrice: 0.56, foodCostPercent: 16.67, profit: 1 - 2 / 12, batchProfit: 10, status: 'good',
      },
      {
        id: 'f2', isDefault: false, unitName: 'whole', unitLabel: 'Whole', quantity: 1, price: null,
        costPerUnit: 2, suggestedPrice: 6.67, foodCostPercent: null, profit: null, batchProfit: null, status: null,
      },
    ],
  },
};

function rows(csv) {
  return csv.slice(1).split('\n');
}

test('csvEscape quotes commas, quotes and line breaks', () => {
  assert.equal(csvEscape('plain'), 'plain');
  assert.equal(csvEscape('a,b'), '"a,b"');
  assert.equal(csvEscape('say "hi"'), '"say ""hi"""');
  assert.equal(csvEscape('two\nlines'), '"two\nlines"');
  assert.equal(csvEscape(null), '');
  assert.equal(csvEscape(12), '12');
});

test('csvEscape stops spreadsheet formulas', () => {
  assert.equal(csvEscape('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvEscape('+1'), "'+1");
  assert.equal(csvEscape('@cmd'), "'@cmd");
  assert.equal(csvEscape('-2,3'), `"'-2,3"`);
  // Negative money uses the minus sign character, not a hyphen, so it is left alone
  assert.equal(csvEscape('−$1.00'), '−$1.00');
});

test('file names match the app', () => {
  assert.equal(slugifyFilename('  Brownies & Co! '), 'brownies-co');
  assert.equal(slugifyFilename('!!!'), 'dish');
  assert.equal(dishSheetFilename(dish, 'csv'), 'brownies-fudgy-cost-sheet.csv');
  assert.equal(dishSheetFilename(dish), 'brownies-fudgy-cost-sheet');
  assert.equal(libraryFilename(generatedAt), 'costmydish-library-2026-12-18.csv');
});

test('formatQuantity trims decimals like the app', () => {
  assert.equal(formatQuantity(2), '2');
  assert.equal(formatQuantity(1.5), '1.5');
  assert.equal(formatQuantity(0.333), '0.33');
  assert.equal(formatQuantity(null), '');
});

test('selling format names read like the app', () => {
  assert.equal(sellingFormatName(dish.cost.formats[0], 'Brownies'), '12 pieces (Brownies)');
  assert.equal(sellingFormatName(dish.cost.formats[1], 'Brownies'), '1 whole dish (Brownies)');
  assert.equal(sellingFormatName({ quantity: 2, unitName: 'whole' }, ''), '2 whole dishes');
  assert.equal(sellingFormatName({ quantity: 3, unitName: 'dozen' }, ''), '3 dozen');
});

test('dish CSV starts with a BOM and has the app sections and columns', () => {
  const csv = generateDishCsv({ dish, symbol: '$', generatedAt });
  assert.ok(csv.startsWith(BOM));
  const lines = rows(csv);
  assert.equal(lines[0], 'CostMyDish cost sheet');
  assert.equal(lines[1], 'Dish,"Brownies, ""fudgy"""');
  assert.equal(lines[2], 'Category,Dessert');
  assert.equal(lines[3], 'Target food cost %,30');
  assert.equal(lines[4], 'Yield quantity,12');
  assert.equal(lines[5], 'Total dish cost,$2.00');
  assert.equal(lines[6], 'Downloaded,2026-12-18');
  assert.equal(lines[8], 'Selling format,Selling price,Cost per unit,Food cost %,Profit per unit,Dish profit,Suggested min price,Margin status');
  assert.equal(lines[9], '"12 pieces (Brownies, ""fudgy"")",$1.00,$0.17,16.7%,$0.83,$10.00,$0.56,On target');
  assert.equal(lines[10], '"1 whole dish (Brownies, ""fudgy"")",,$2.00,,,,$6.67,');
  assert.equal(lines[12], 'Ingredient,Used qty,Used unit,Cost in dish,% of dish cost,Buy price,Buy qty,Buy unit,Waste %');
  assert.equal(lines[13], 'Butter,200,g,$1.00,50%,$5.00,1,kg,0');
  assert.equal(lines[14], 'Sugar,0.5,kg,$1.00,50%,$2.00,1,kg,10');
  assert.equal(lines.at(-1), 'TOTAL,,,$2.00,100%,,,,');
});

test('dish CSV totals: uncosted lines stay blank and the total uses the dish total', () => {
  const withMissing = {
    ...dish,
    cost: {
      ...dish.cost,
      lines: [...dish.cost.lines, { id: 'r3', name: 'Removed ingredient', quantity: 1, unit: 'piece', cost: null, missing: true }],
    },
  };
  const lines = rows(generateDishCsv({ dish: withMissing, symbol: '€', generatedAt }));
  assert.equal(lines.at(-2), 'Removed ingredient,1,piece,,,,,,');
  assert.equal(lines.at(-1), 'TOTAL,,,€2.00,100%,,,,');
});

test('dish CSV with no ways to sell shows the cost-only row', () => {
  const plain = { ...dish, cost: { ...dish.cost, formats: [] } };
  const lines = rows(generateDishCsv({ dish: plain, symbol: '$', generatedAt }));
  assert.equal(lines[9], 'Price per piece,,$0.17,,,,$0.56,');
});

test('empty dish CSV leaves money blank instead of $0.00', () => {
  const empty = { name: 'Empty', recipe_ingredients: [], cost: { totalCost: 0, target: 30, lines: [], main: { quantity: 1, unitName: null }, formats: [] } };
  const lines = rows(generateDishCsv({ dish: empty, symbol: '$', generatedAt }));
  assert.equal(lines[5], 'Total dish cost,');
  assert.equal(lines.at(-1), 'TOTAL,,,,,,,,');
});

test('library CSV: BOM, header, sorted by name, notes escaped', () => {
  const items = [
    { name: 'sugar', purchase_price: 2, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0, notes: null, updated_at: '2026-12-01T09:00:00Z' },
    { name: 'Butter', purchase_price: 4.5, purchase_quantity: 250, purchase_unit: 'g', waste_percent: 5, notes: 'Brand, salted', updated_at: '2026-11-20T09:00:00Z' },
    { name: '=HYPERLINK("x")', purchase_price: 1, purchase_quantity: 1, purchase_unit: 'fl_oz', waste_percent: 0, notes: '' },
  ];
  const csv = generateLibraryCsv({ items, symbol: '£', generatedAt });
  assert.ok(csv.startsWith(BOM));
  const lines = rows(csv);
  assert.deepEqual(lines.slice(0, 5), [
    'CostMyDish ingredient library',
    'Downloaded,2026-12-18',
    'Items,3',
    '',
    'Name,Buy price,Buy quantity,Buy unit,Waste %,Notes,Updated',
  ]);
  assert.equal(lines[5], `"'=HYPERLINK(""x"")",£1.00,1,fl oz,0,,`);
  assert.equal(lines[6], 'Butter,£4.50,250,g,5,"Brand, salted",2026-11-20');
  assert.equal(lines[7], 'sugar,£2.00,1,kg,0,,2026-12-01');
});

test('printable sheet escapes the dish name and sets the PDF title', () => {
  const html = generateDishSheetHtml({ dish: { ...dish, name: '<b>Cake</b>' }, symbol: '$', generatedAt });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('<title>b-cake-b-cost-sheet</title>'));
  assert.ok(html.includes('&lt;b&gt;Cake&lt;/b&gt;'));
  assert.ok(!html.includes('<b>Cake</b>'));
  assert.ok(html.includes('Ingredients · 2'));
  assert.ok(html.includes('On target'));
  assert.ok(html.includes('$2.00'));
});

test('price changes are newest first with direction and percent', () => {
  const changes = priceChanges([
    { id: 'a', old_price: 2, new_price: 2.5, changed_at: '2026-11-01T00:00:00Z' },
    { id: 'b', old_price: 2.5, new_price: 2, changed_at: '2026-12-01T00:00:00Z' },
    { id: 'c', old_price: 0, new_price: 1, changed_at: '2026-10-01T00:00:00Z' },
  ]);
  assert.deepEqual(changes.map((c) => c.id), ['b', 'a', 'c']);
  assert.equal(changes[0].direction, 'down');
  assert.equal(changes[0].percent, -20);
  assert.equal(changes[1].direction, 'up');
  assert.equal(changes[1].percent, 25);
  assert.equal(changes[2].percent, null);
});

test('full cost is on the sheets only when the dish has extra costs', () => {
  assert.doesNotMatch(generateDishCsv({ dish, generatedAt }), /Full cost/);
  assert.doesNotMatch(generateDishSheetHtml({ dish, generatedAt }), /Full cost/);
  const extras = { packaging: [{ name: '<Box>', cost: '0.10', quantity: '1', per: 'item' }], labourMinutes: '30', labourRate: '12', overheadType: 'percent', overheadValue: '10' };
  // The main format needs its price for the real profit: $1 − (2 + 1.2 + 6 + 0.2) / 12
  const full = { ...dish, extras, cost: { ...dish.cost, main: dish.cost.formats[0] } };
  const csv = rows(generateDishCsv({ dish: full, generatedAt }));
  assert.ok(csv.includes('FULL COST,$9.40,$0.78'));
  assert.ok(csv.includes('Real profit per piece (at your price),,$0.22'));
  const html = generateDishSheetHtml({ dish: full, generatedAt });
  assert.match(html, /&lt;Box&gt; \(1 per piece\)/);
  assert.match(html, /\$9\.40/);
});
