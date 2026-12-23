import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { recipesFromSheets } from '../lib/sheet-import.js';
import { readSheetFile } from '../lib/xlsx-read.js';

const bytes = (text) => new TextEncoder().encode(text);
const template = new Uint8Array(readFileSync(new URL('../public/templates/recipe-costing-template.xlsx', import.meta.url)));

test('our own template reads back: name, yield, target, price and every row', async () => {
  const recipes = recipesFromSheets(await readSheetFile(template, 'recipe-costing-template.xlsx'));
  assert.equal(recipes.length, 1, 'the empty sheet, the menu and the unit list are not recipes');
  const [cookies] = recipes;
  assert.equal(cookies.name, 'Chocolate chip cookies');
  assert.equal(cookies.yieldQty, '24');
  assert.equal(cookies.targetPercent, '30');
  assert.equal(cookies.sellingPrice, '1');
  assert.equal(cookies.rows.length, 8);
  assert.deepEqual(cookies.rows[1], { name: 'Butter', buyPrice: '8', buyQty: '1', buyUnit: 'kg', useQty: '150', useUnit: 'g', wastePercent: '' });
  assert.deepEqual(cookies.unread, []);
});

test('a CSV works, percentages kept as fractions come back, and rows we cannot read are listed', async () => {
  const csv = 'Recipe name,"Soup, thick"\nBatch makes,4\n\nIngredient,Price paid,Pack size,Pack unit,Amount used,Used unit,Waste %\n"Onions, yellow",2,1,kg,500,g,0.1\nCarrots,1.5,1,kg,300,g,5\n,3,1,kg,100,g,\nSalt,,,,,,\n';
  const [soup] = recipesFromSheets(await readSheetFile(bytes(csv), 'soup.csv'));
  assert.equal(soup.name, 'Soup, thick');
  assert.equal(soup.yieldQty, '4');
  assert.equal(soup.rows[0].wastePercent, '10');
  assert.equal(soup.rows[1].wastePercent, '5');
  assert.ok(soup.unread.length >= 1);
  assert.ok(soup.unread.every((line) => line.why && !/skip it/.test(line.why)));
});

test('files that are not sheets give a clear reason', async () => {
  const code = async (data, name) => readSheetFile(data, name).then(() => 'read', (error) => error.code);
  assert.equal(await code(bytes('%PDF-1.7'), 'a.pdf'), 'not_a_sheet');
  assert.equal(await code(new Uint8Array([0xd0, 0xcf, 0x11]), 'old.xls'), 'not_a_sheet');
  assert.equal(await code(new Uint8Array([0xd0, 0xcf, 0x11]), 'locked.xlsx'), 'protected');
  assert.equal(await code(template.slice(0, 5000), 'half.xlsx'), 'not_a_sheet');
  assert.equal(await code(new Uint8Array(3 * 1024 * 1024), 'big.xlsx'), 'too_big');
  assert.deepEqual(recipesFromSheets(await readSheetFile(bytes('Name,Phone\nAna,555\n'), 'people.csv')), []);
});

test('without a price the row asks for one; an amount that does not fit the pack is listed, not guessed', async () => {
  const csv = 'Recipe name,Stew\nBatch makes,4\n\nIngredient,Price paid,Pack size,Pack unit,Amount used,Used unit\nFlour,2,1,kg,2,cup\nChickpeas,3,1,kg,1,cup\nMilk,,,,1,cup\n';
  const [stew] = recipesFromSheets(await readSheetFile(bytes(csv), 'stew.csv'), { unitSystem: 'imperial' });
  assert.deepEqual(stew.rows.map((row) => [row.name, row.buyPrice, row.buyUnit, row.useQty, row.useUnit]), [['Flour', '2', 'kg', '240', 'g'], ['Milk', '', 'gallon', '1', 'cup']]);
  assert.equal(stew.unread.length, 1);
  assert.match(stew.unread[0].text, /Chickpeas/);
  assert.match(stew.unread[0].why, /doesn’t fit the pack/);
});
