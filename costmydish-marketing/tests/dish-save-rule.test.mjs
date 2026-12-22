import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canSaveEarly, isCostedRow, isFilledRow, saveBlocker, unfinishedRowCount } from '../lib/dish-save-rule.js';

const costed = { name: 'Butter', buyPrice: '4.50', buyQty: '1', buyUnit: 'kg', useQty: '200', useUnit: 'g', wastePercent: '' };
const unfinished = { name: 'Sugar', buyPrice: '2', buyQty: '1', buyUnit: 'kg', useQty: '', useUnit: 'g', wastePercent: '' };
const empty = { name: '', buyPrice: '', buyQty: '1', buyUnit: 'kg', useQty: '', useUnit: 'g', wastePercent: '' };
const base = { dishName: 'Brownies', makes: '', target: '30', sellingPrice: '', rows: [costed] };

test('a named dish with one costed ingredient can be saved without a yield', () => {
  assert.equal(canSaveEarly(base), true);
});

test('needs a dish name', () => {
  assert.equal(canSaveEarly({ ...base, dishName: '  ' }), false);
});

test('needs at least one costed ingredient', () => {
  assert.equal(canSaveEarly({ ...base, rows: [unfinished, empty] }), false);
  assert.equal(canSaveEarly({ ...base, rows: [] }), false);
});

test('unfinished cards do not block saving', () => {
  assert.equal(canSaveEarly({ ...base, rows: [costed, unfinished] }), true);
  assert.equal(unfinishedRowCount([costed, unfinished, empty]), 1);
});

test('a typed yield, target or price must be valid', () => {
  assert.equal(canSaveEarly({ ...base, makes: '12' }), true);
  assert.equal(canSaveEarly({ ...base, makes: '1.5' }), false);
  assert.equal(canSaveEarly({ ...base, target: '0' }), false);
  assert.equal(canSaveEarly({ ...base, sellingPrice: 'abc' }), false);
  assert.equal(canSaveEarly({ ...base, sellingPrice: '3.50' }), true);
});

test('row helpers', () => {
  assert.equal(isFilledRow(empty), false);
  assert.equal(isFilledRow(unfinished), true);
  assert.equal(isCostedRow(costed), true);
  assert.equal(isCostedRow({ ...costed, name: '' }), false);
  assert.equal(isCostedRow({ ...costed, useUnit: 'ml' }), false);
});

test('says what stops a save', () => {
  assert.equal(saveBlocker(base), null);
  assert.match(saveBlocker({ ...base, rows: [] }), /Add your ingredients/);
  assert.match(saveBlocker({ ...base, rows: [unfinished] }), /price of at least one/);
  assert.match(saveBlocker({ ...base, dishName: '' }), /dish name/);
  assert.match(saveBlocker({ ...base, makes: '1.5' }), /marked field/);
  assert.match(saveBlocker({ ...base, extrasValid: false }), /packaging/);
  // Editing: an ingredient already in the dish can't fall out because its price was cleared
  const rows = [costed, { ...unfinished, id: 'a' }];
  assert.equal(saveBlocker({ ...base, rows, savedIds: new Set() }), null);
  assert.match(saveBlocker({ ...base, rows, savedIds: new Set(['a']) }), /Sugar/);
});
