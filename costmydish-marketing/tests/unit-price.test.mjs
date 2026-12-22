import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareUnitPrices, pricePer, unitPriceText } from '../lib/unit-price.js';

test('price per ounce, pound, gram and piece', () => {
  assert.equal(pricePer({ price: 8, size: 2, unit: 'lb' }, 'oz').toFixed(4), '0.2500');
  assert.equal(pricePer({ price: 8, size: 2, unit: 'lb' }, 'lb').toFixed(4), '4.0000');
  assert.equal(pricePer({ price: 5, size: 1, unit: 'kg' }, 'g', 100).toFixed(4), '0.5000');
  assert.equal(pricePer({ price: 6, packs: 2, size: 12, unit: 'piece' }, 'dozen').toFixed(4), '3.0000');
  assert.equal(pricePer({ price: 6, size: 12, unit: 'oz' }, 'ml'), null);
  assert.equal(pricePer({ price: 6, size: 0, unit: 'oz' }, 'oz'), null);
});

test('cheapest pack across mixed weight units', () => {
  const [group] = compareUnitPrices([
    { id: 1, name: 'Small', price: 3.2, packs: 1, size: 16, unit: 'oz' },
    { id: 2, name: 'Large', price: 12, packs: 1, size: 5, unit: 'lb' },
    { id: 3, name: 'Multi', price: 9, packs: 3, size: 16, unit: 'oz' },
  ]);
  assert.deepEqual(group.rows.map((row) => row.best), [false, true, false]);
  // $3.20/lb against $2.40/lb
  assert.equal(Math.round(group.saving), 25);
  assert.equal(Math.round(group.rows[0].moreThanBest), 33);
});

test('weight, volume and count stay apart; a tie has no saving', () => {
  const groups = compareUnitPrices([{ price: 2, size: 1, unit: 'lb' }, { price: 4, size: 2, unit: 'lb' }, { price: 3, size: 1, unit: 'l' }]);
  assert.deepEqual(groups.map((group) => group.family), ['weight', 'volume']);
  assert.equal(groups[0].saving, 0);
  assert.deepEqual(groups[0].rows.map((row) => row.best), [true, true]);
  assert.equal(groups[1].rows[0].best, false);
});

test('unit price text', () => {
  assert.equal(unitPriceText(0.0049, '$'), '$0.0049');
  assert.equal(unitPriceText(0.125, '$'), '$0.125');
  assert.equal(unitPriceText(2.4, '$'), '$2.40');
  assert.equal(unitPriceText(null, '$'), '—');
});
