import assert from 'node:assert/strict';
import test from 'node:test';
import { costOfOne, dishesWith, newPackaging, packagingState } from '../lib/packaging.js';

const box = { id: 'p1', name: 'Cake box', cost: 0.48, pack_price: 24, pack_quantity: 50 };

test('one costs the pack price divided by how many are in it', () => {
  assert.equal(costOfOne(24, 50), 0.48);
  assert.equal(costOfOne(10, 30), 0.3333);
});

test('a row follows the saved packaging while its name and cost are the same', () => {
  assert.equal(packagingState({ name: 'cake  box', cost: '0.48' }, [box]).state, 'same');
  assert.equal(packagingState({ name: 'Cake box', cost: '0.55' }, [box]).state, 'own');
  assert.equal(packagingState({ name: 'Ribbon', cost: '0.10' }, [box]).state, 'new');
  assert.equal(packagingState({ name: 'Ribbon', cost: '' }, [box]).state, 'none');
  assert.equal(packagingState({ name: '', cost: '1' }, [box]).state, 'none');
});

test('packaging typed on a recipe is kept once, without prices of 0', () => {
  assert.deepEqual(newPackaging([{ name: 'Cake box', cost: 0.6 }, { name: 'Ribbon', cost: 0.1 }, { name: 'ribbon', cost: 0.2 }, { name: 'Gift note', cost: 0 }, { name: 'Packaging', cost: 1 }], [box]), [{ name: 'Ribbon', cost: 0.1 }]);
});

test('counts the recipes that follow it', () => {
  const extras = new Map([['a', { packaging: [{ name: 'Cake box', cost: '0.48' }] }], ['b', { packaging: [{ name: 'Cake box', cost: '0.5' }] }], ['c', { packaging: [] }]]);
  assert.equal(dishesWith(box, extras), 1);
});
