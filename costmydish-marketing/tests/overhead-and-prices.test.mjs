import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cakeTotals, getCake, slimTiers, suggestTiers } from '../lib/cake-servings.js';
import { easyPrices } from '../lib/easy-prices.js';
import { emptyOverhead, normalizeOverhead, overheadError, overheadPerBatch } from '../lib/overhead.js';

test('even prices are just above the suggested one, never below it', () => {
  assert.deepEqual(easyPrices(5.36), [5.5, 6]);
  assert.deepEqual(easyPrices(3.1), [3.25, 3.5, 4]);
  assert.deepEqual(easyPrices(1.86), [2]);
  assert.deepEqual(easyPrices(5.5), [6]); // already even: only the next whole one
  assert.deepEqual(easyPrices(6), []);
  assert.deepEqual(easyPrices(48.2), [49, 50]);
  assert.deepEqual(easyPrices(1234.5), [1235, 1240, 1250]);
  for (const none of [null, undefined, 0, -1, NaN]) assert.deepEqual(easyPrices(none), []);
  for (let cents = 1; cents < 30000; cents += 7) {
    const price = cents / 100;
    const list = easyPrices(price);
    assert.ok(list.length <= 3 && list.every((easy) => easy > price), String(price));
    assert.deepEqual(list, [...list].sort((a, b) => a - b));
  }
});

test('monthly bills give the overhead of one batch', () => {
  // The bills of a home bakery: $398.25 a month over 20 batches
  const bills = [['1000', '15'], ['250', '15'], ['100', '10'], ['65', '15'], ['20', ''], ['207', '100']].map(([amount, share]) => ({ name: 'x', amount, share }));
  const { monthly, perBatch } = overheadPerBatch({ bills, batches: '20', months: '12' });
  assert.equal(monthly, 150 + 37.5 + 10 + 9.75 + 20 + 207);
  assert.equal(Number(perBatch.toFixed(4)), 21.7125);
  // Half a year of selling carries a full year of bills
  assert.equal(Number(overheadPerBatch({ bills, batches: '20', months: '6' }).perBatch.toFixed(4)), 43.425);
  // Not known yet, and wrong numbers
  assert.equal(overheadPerBatch({ bills, batches: '', months: '12' }).perBatch, null);
  assert.deepEqual(overheadPerBatch({ bills: [{ name: 'x', amount: 'abc', share: '' }], batches: '20', months: '12' }), { monthly: null, perBatch: null });
  assert.equal(overheadPerBatch({ ...emptyOverhead(), batches: '20' }).perBatch, null);
  assert.ok(overheadError('120', 'share') && overheadError('13', 'months') && overheadError('0', 'batches'));
  assert.equal(overheadError('', 'batches'), null);
});

test('bills kept in the browser: only what belongs there comes back', () => {
  assert.deepEqual(normalizeOverhead(null), emptyOverhead());
  assert.deepEqual(normalizeOverhead({ bills: [{ name: 'Rent', amount: '100', share: 5, more: 1 }, null], batches: '8', x: 1 }), { bills: [{ name: 'Rent', amount: '100', share: '' }], batches: '8', months: '12' });
});

test('cake layers: 3 give the same slices or half as many again slimmer, 4 give twice as many', () => {
  const eight = [{ id: 'round-8', qty: 1 }];
  const batter = getCake('round-8').batter;
  assert.deepEqual(cakeTotals(eight, 'party'), { servings: 20, most: null, batter: batter * 2 });
  assert.deepEqual(cakeTotals(eight, 'party', { layers: 3 }), { servings: 20, most: 30, batter: batter * 3 });
  assert.deepEqual(cakeTotals(eight, 'party', { layers: 4 }), { servings: 40, most: null, batter: batter * 4 });
  for (const guests of [1, 7, 20, 25, 50, 61, 120, 333, 900]) for (const cut of ['party', 'wedding']) for (const shape of ['round', 'square', 'sheet']) for (const keepTop of [false, true]) {
    const options = { keepTop: keepTop && shape !== 'sheet' };
    for (const layers of [2, 3, 4]) assert.ok(cakeTotals(suggestTiers(guests, cut, shape, { ...options, layers }), cut, { ...options, layers }).servings >= guests, `${guests} ${cut} ${shape} ${layers}`);
    const slim = slimTiers(guests, cut, shape, options);
    if (slim) assert.ok(cakeTotals(slim, cut, { ...options, layers: 3 }).most >= guests, `slim ${guests} ${cut} ${shape}`);
  }
  assert.equal(slimTiers(null, 'party', 'round'), null);
});
