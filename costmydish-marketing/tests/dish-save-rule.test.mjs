import assert from 'node:assert/strict';
import { test } from 'node:test';
import { costState, isConfirmedRow, isCostedRow, isFilledRow, saveBlocker } from '../lib/dish-save-rule.js';

const costed = { name: 'Butter', buyPrice: '4.50', buyQty: '1', buyUnit: 'kg', useQty: '200', useUnit: 'g', wastePercent: '' };
const unfinished = { name: 'Sugar', buyPrice: '2', buyQty: '1', buyUnit: 'kg', useQty: '', useUnit: 'g', wastePercent: '' };
const estimated = { ...costed, name: 'Flour', priceFrom: 'estimate' };
const empty = { name: '', buyPrice: '', buyQty: '1', buyUnit: 'kg', useQty: '', useUnit: 'g', wastePercent: '' };
const base = { dishName: 'Brownies', makes: '12', target: '30', sellingPrice: '', rows: [costed] };

test('a named dish that makes 12, with one priced ingredient, can be saved', () => {
  assert.equal(saveBlocker(base), null);
  assert.equal(saveBlocker({ ...base, rows: [costed, unfinished, estimated, empty] }), null);
});

test('says what stops a save', () => {
  assert.match(saveBlocker({ ...base, rows: [] }), /Add your ingredients/);
  assert.match(saveBlocker({ ...base, rows: [unfinished, empty] }), /price of at least one/);
  assert.match(saveBlocker({ ...base, dishName: '  ' }), /dish name/);
  assert.match(saveBlocker({ ...base, makes: '' }), /How many does it make/);
  assert.match(saveBlocker({ ...base, makes: '1.5' }), /marked field/);
  assert.match(saveBlocker({ ...base, target: '0' }), /marked field/);
  assert.match(saveBlocker({ ...base, sellingPrice: 'abc' }), /marked field/);
  assert.equal(saveBlocker({ ...base, sellingPrice: '3.50' }), null);
  assert.match(saveBlocker({ ...base, extrasValid: false }), /packaging/);
});

test('an estimate alone is never enough, and an unsure amount has to be looked at', () => {
  assert.equal(isConfirmedRow(estimated), false);
  assert.match(saveBlocker({ ...base, rows: [estimated] }), /estimated price/);
  assert.match(saveBlocker({ ...base, rows: [costed, { ...costed, name: 'Milk', unsure: true }] }), /Check the amount of “Milk”/);
});

test('an ingredient that is already saved must stay complete', () => {
  const savedIds = new Set(['a']);
  assert.match(saveBlocker({ ...base, rows: [costed, { ...unfinished, id: 'a' }], savedIds }), /Finish or remove “Sugar”/);
  assert.equal(saveBlocker({ ...base, rows: [{ ...costed, id: 'a' }, { ...unfinished, id: 'b' }], savedIds }), null);
});

test('the cost is only final when every ingredient has one', () => {
  assert.deepEqual(costState([costed, estimated, empty]), { count: 2, priced: 2, open: 0, unsure: 0, estimates: 1, final: true });
  assert.deepEqual(costState([costed, unfinished]), { count: 2, priced: 1, open: 1, unsure: 0, estimates: 0, final: false });
  assert.equal(costState([{ ...costed, unsure: true }]).final, false);
  assert.equal(costState([]).final, false);
});

test('row helpers', () => {
  assert.equal(isFilledRow(empty), false);
  assert.equal(isFilledRow(unfinished), true);
  assert.equal(isCostedRow(costed), true);
  assert.equal(isCostedRow({ ...costed, name: '' }), false);
  assert.equal(isCostedRow({ ...costed, useUnit: 'ml' }), false);
});
