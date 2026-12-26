import assert from 'node:assert/strict';
import { test } from 'node:test';
import { accountSheets, joinPages, recipesCsv } from '../lib/export-all.js';
import { generateDishSheetHtml } from '../lib/export-dish.js';
import { EMPTY_EXTRAS, withFullCost } from '../lib/full-cost.js';
import { findList, readList, reviewList } from '../lib/ingredient-import.js';
import { emptyQuote, typedLine } from '../lib/quote.js';
import { readSheetFile } from '../lib/xlsx-read.js';
import { writeXlsx } from '../lib/xlsx-write.js';

const main = { id: 'm', isDefault: true, unitName: 'piece', unitLabel: 'Piece', quantity: 12, price: 3, target: 30, costPerUnit: 1, foodCostPercent: 33.3333, suggestedPrice: 3.34, profit: 2, status: 'warning' };
const lines = [{ id: '1', name: 'Butter & "salt" <x>', quantity: 226.8, unit: 'g', typed: { quantity: 1, unit: 'cup' }, cost: 9 }, { id: '2', name: '=1+1', quantity: 2, unit: 'piece', cost: 3 }];
const extras = { ...EMPTY_EXTRAS, packaging: [{ name: 'Bag', cost: '0.10', quantity: '1', per: 'item' }], labourMinutes: '30', labourRate: '20', fees: [{ name: 'Etsy', percent: '10', amount: '', per: 'sale', count: '1' }] };
const dish = (name, more = {}) => ({ id: name, name, created_at: '2026-12-20T08:00:00Z', extras, usedIn: [], cost: withFullCost({ totalCost: 12, missing: 0, lines, main, formats: [main, { ...main, id: 'b', isDefault: false, unitName: 'box', unitLabel: 'Box', quantity: 2, price: 16, costPerUnit: 6 }], target: 30 }, extras), ...more });
const library = [{ id: 'i1', name: 'Vanilla', purchase_price: 18, purchase_quantity: 12, purchase_unit: 'fl_oz', waste_percent: 0, notes: 'Costco', updated_at: '2026-12-21T00:00:00Z', dishCount: 1 }, { id: 'i2', name: 'Butter', purchase_price: 14.8, purchase_quantity: 4, purchase_unit: 'lb', waste_percent: 0, notes: null }];
const broken = dish('Apple pie', { cost: { totalCost: 5, missing: 1, lines: [{ id: '3', name: 'Apple', quantity: 1, unit: 'kg', cost: null, error: 'No cost' }], main: { ...main, price: null, status: null }, formats: [{ ...main, price: null, status: null }], target: 30 } });
const quote = { number: 4, kind: 'invoice', status: 'paid', customer: 'Emily', neededOn: '2027-01-05', total: 105, updatedAt: '2026-12-24T10:00:00Z', doc: { ...emptyQuote({ code: 'USD' }), paid: '50', contact: 'a@b.co', lines: [{ ...typedLine('Cake'), qty: '2', price: '50' }] } };
const data = { dishes: [dish('Cookies'), broken], wholesale: new Map([['Cookies', 2]]), library, packaging: [{ name: 'Bag', cost: 0.1 }], stock: new Map([['i2', { quantity: 2, unit: 'lb', low_level: 1, counted_at: '2026-12-22T12:00:00Z' }]]), quotes: [quote], methods: new Map([['Cookies', { steps: '1. Mix\n2. Bake' }]]) };

test('everything in one workbook: a sheet per kind, and numbers that are numbers', () => {
  const sheets = Object.fromEntries(accountSheets(data, 'USD').map((sheet) => [sheet.name, sheet]));
  assert.deepEqual(Object.keys(sheets), ['Recipes', 'Sizes', 'Recipe ingredients', 'Steps', 'Ingredients', 'Packaging', 'Inventory', 'Quotes and invoices']);
  const [pie, cookies] = sheets.Recipes.rows;
  const at = (row, title) => row[sheets.Recipes.columns.findIndex(([name]) => name === title)];
  assert.equal(pie[0], 'Apple pie');
  // Half a cost is no cost
  assert.deepEqual([at(pie, 'Full cost of a batch (USD)'), at(pie, 'Cost of one (USD)'), at(pie, 'Status')], ['', '', '1 without a cost']);
  // $12 of food, $1.20 of bags, $10 of labor and 10% of 12 × $3
  assert.deepEqual([at(cookies, 'Ingredient cost (USD)'), at(cookies, 'Packaging (USD)'), at(cookies, 'Labor (USD)'), at(cookies, 'Selling fees (USD)')].map((value) => Number(value.toFixed(2))), [12, 1.2, 10, 3.6]);
  assert.equal(Number(at(cookies, 'Full cost of a batch (USD)').toFixed(2)), 26.8);
  assert.equal(Number(at(cookies, 'Profit on one (USD)').toFixed(4)), Number((3 - 26.8 / 12).toFixed(4)));
  assert.equal(at(cookies, 'Wholesale price (USD)'), 2);
  assert.deepEqual(sheets['Recipe ingredients'].rows[1].slice(0, 7), ['Cookies', 'Butter & "salt" <x>', 1, 'cup', 226.8, 'g', 9]);
  assert.deepEqual(sheets.Steps.rows, [['Cookies', 1, 'Mix'], ['Cookies', 2, 'Bake']]);
  assert.deepEqual(sheets.Inventory.rows, [['Butter', 2, 'lb', 7.4, 1, '2026-12-22']]);
  assert.deepEqual(sheets['Quotes and invoices'].rows[0].slice(0, 9), [4, 'Invoice', 'Paid', 'Emily', 'a@b.co', '2027-01-05', '2 × Cake', 105, 50]);
  // Without quotes, steps and counts there are no empty sheets
  assert.deepEqual(accountSheets({ dishes: [dish('Cookies')] }, 'USD').map(({ name }) => name), ['Recipes', 'Sizes', 'Recipe ingredients']);
});

test('the Excel file opens, and its ingredients come back through the import', async () => {
  const file = await writeXlsx(accountSheets(data, 'USD'));
  const sheets = await readSheetFile(file, 'everything.xlsx');
  assert.equal(sheets.length, 8);
  const amounts = sheets.find(({ name }) => name === 'Recipe ingredients').rows;
  assert.deepEqual(amounts[2].slice(0, 5), ['Cookies', 'Butter & "salt" <x>', '1', 'cup', '226.8']);
  assert.equal(amounts[3][1], '=1+1');
  const states = reviewList(readList(findList(sheets.filter(({ name }) => name === 'Ingredients'))), library);
  assert.deepEqual(states.map(({ status }) => status), ['same', 'same']);
  // The whole file works too: the list with the pack prices is found among the sheets
  assert.deepEqual(readList(findList(sheets)).map(({ name }) => name), ['Butter', 'Vanilla']);
});

test('one row per recipe as CSV', () => {
  const [head, pie, cookies] = recipesCsv(data, 'USD').slice(1).trim().split('\n');
  assert.match(head, /^Recipe,Category,Makes,Unit,Ingredients,Ingredient cost \(USD\)/);
  assert.match(pie, /^Apple pie,/);
  assert.match(cookies, /,12\.00,1\.20,10\.00,0\.00,3\.60,26\.80,2\.23,3\.00,/);
  assert.doesNotMatch(cookies, /\$|%/);
});

test('several cost sheets are one document, each on its own page', () => {
  const html = generateDishSheetHtml({ dishes: [dish('Cookies'), broken] });
  assert.equal(html.match(/<h1>/g).length, 2);
  assert.equal(html.match(/<style>/g).length, 1);
  assert.match(html, /\.sheet \+ \.sheet \{ break-before: page/);
  const joined = joinPages(['<html><head><title>a</title><style>p{}</style></head><body><p>1</p></body></html>', '<html><head><title>b</title><style>p{}</style></head><body><p>2</p></body></html>'], 'Book <b>');
  assert.equal(joined, '<html><head><title>Book  b </title><style>p{}.page+.page{break-before:page}</style></head><body><div class="page"><p>1</p></div><div class="page"><p>2</p></div></body></html>');
});
