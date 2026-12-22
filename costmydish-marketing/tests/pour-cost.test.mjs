import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOTTLES, drinkCost, drinkPrice, poursPerBottle } from '../lib/pour-cost.js';

test('one pour of a 750 ml bottle', () => {
  const [vodka, , wine, keg] = BOTTLES;
  // 750 ml ÷ 44.36 ml = 16.9 pours
  assert.equal(drinkCost([vodka]).total.toFixed(3), '1.301');
  assert.equal(poursPerBottle(vodka), 16);
  assert.equal(poursPerBottle(wine), 5);
  assert.equal(poursPerBottle(keg), 124);
  assert.equal(poursPerBottle(vodka, '10'), 15);
});

test('waste raises the cost of every pour', () => {
  assert.equal(drinkCost([{ ...BOTTLES[0] }], { waste: '20' }).total.toFixed(3), (1.30121 / 0.8).toFixed(3));
});

test('cocktail with garnish, and an unfinished row', () => {
  const rows = [BOTTLES[0], { price: '4', size: '32', unit: 'fl_oz', pour: '4', pourUnit: 'fl_oz' }];
  assert.equal(drinkCost(rows, { garnish: 0.15 }).total.toFixed(2), '1.95');
  assert.equal(drinkCost([...rows, { price: '', size: '1', unit: 'l', pour: '1', pourUnit: 'fl_oz' }]).complete, false);
});

test('price at target and pour cost at a menu price', () => {
  assert.equal(drinkPrice(1.3, 20).suggested, 6.5);
  assert.equal(drinkPrice(2, 20, 8).pourCost, 25);
  assert.equal(drinkPrice(2, 20, 8).profit, 6);
  assert.equal(drinkPrice(0, 20).suggested, null);
});
