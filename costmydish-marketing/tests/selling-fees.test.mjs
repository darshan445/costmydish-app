import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dishStatus } from '../lib/dish-status.js';
import { costOfOne, countsWork, EMPTY_EXTRAS, extrasAreValid, extrasFromRecord, extrasToRecord, fullCost, goalPrice, hasExtras, sizeCost, sizePrice, withFullCost } from '../lib/full-cost.js';
import { dishImpact } from '../lib/price-impact.js';
import { dishNumbers, emptyQuote, quoteProfit, typedLine } from '../lib/quote.js';
import { feeErrors, feePresets, feeText, saleFees, withoutFees } from '../lib/selling-fees.js';

const near = (a, b, note) => assert.ok(Math.abs(a - b) < 0.0051, `${note ?? ''} ${a} is not ${b}`);
const etsy = { name: 'Etsy', percent: '9.5', amount: '0.45', per: 'sale', count: '1' };
const booth = { name: 'Market booth', percent: '', amount: '40', per: 'day', count: '100' };
const card = { name: 'Card', percent: '2.6', amount: '0.15', per: 'sale', count: '6' };
const extras = (...fees) => ({ ...EMPTY_EXTRAS, fees });

test('what a fee takes: a share of the price, money on an order, a day at the market', () => {
  near(saleFees(extras(etsy), { price: 20 }).each, 2.35);
  near(saleFees(extras(booth), { price: 3 }).each, 0.4);
  near(saleFees(extras(booth), { price: 15, holds: 6 }).each, 2.4);
  // Six cookies in an order share the 15 cents; a box of six is one order, and so is a box of twelve
  near(saleFees(extras(card), { price: 3 }).each, 0.078 + 0.025);
  near(saleFees(extras(card), { price: 15, holds: 6 }).each, 0.39 + 0.15);
  near(saleFees(extras(card), { price: 30, holds: 12 }).each, 0.78 + 0.15);
  near(saleFees(extras(etsy, booth), { price: 10 }).each, 0.95 + 0.45 + 0.4);
  assert.equal(saleFees(null, { price: 10 }).each, 0);
  assert.equal(feeText({ percent: 9.5, amount: 0.45, per: 'sale' }, (n) => `$${n.toFixed(2)}`), '9.5% + $0.45');
  assert.equal(feeText({ percent: 0, amount: 40, per: 'day' }, (n) => `$${n}`), '$40 a day');
});

test('a booth needs how many are sold; wrong numbers can’t be saved', () => {
  assert.equal(feeErrors({ ...booth, count: '' }).count, 'How many?');
  assert.equal(feeErrors({ ...card, count: '' }).count, null);
  assert.equal(extrasAreValid(extras({ ...booth, count: '' })), false);
  assert.equal(extrasAreValid(extras({ ...etsy, percent: '95' })), false);
  assert.equal(extrasAreValid(extras({ ...etsy, percent: '60' }, { ...etsy, percent: '60' })), false);
  assert.equal(extrasAreValid(extras(etsy, booth)), true);
  assert.ok(feePresets(true).some((row) => row.name === 'Etsy' && row.percent === '9.5') && feePresets(false).every((row) => !row.percent && !row.amount));
});

test('the suggested price pays for the fees, and the profit counts them', () => {
  // Costs $2 to make. 40% profit after Etsy: price − 9.5% − $0.45 − $2 = 40% of the price
  const goal = { type: 'percent', value: 40 };
  const price = goalPrice(2, goal, 1, saleFees(extras(etsy)));
  near((price - price * 0.095 - 0.45 - 2) / price, 0.4);
  const money = goalPrice(2, { type: 'amount', value: 1.5 }, 1, saleFees(extras(etsy)));
  assert.ok(money - money * 0.095 - 0.45 - 2 >= 1.5 - 1e-9);
  // Fees and profit that need more than the whole price
  assert.equal(goalPrice(2, { type: 'percent', value: 92 }, 1, saleFees(extras(etsy))), null);
  const full = fullCost(extras(etsy), { ingredientCost: 24, makes: 12, price: 5 });
  near(full.realProfit, 5 - 2 - 0.925);
  near(full.perItem, 2);
  assert.ok(full.breakEvenPrice * (1 - 0.095) - 0.45 - 2 >= -1e-9 && full.breakEvenPrice < 2.75);
});

const main = { id: 'm', isDefault: true, unitName: 'piece', quantity: 12, price: 5, target: 40, costPerUnit: 2, foodCostPercent: 40, suggestedPrice: 5, profit: 3, status: 'good' };
const box = { id: 'b', isDefault: false, unitName: 'box', quantity: 2, price: 24, target: 40, costPerUnit: 12, foodCostPercent: 50, suggestedPrice: 30, profit: 12, status: 'warning' };
const cost = { totalCost: 24, missing: 0, lines: [], main, formats: [main, box], target: 40 };

test('a recipe with fees: profit, cost of one and suggested price of every size', () => {
  const counted = withFullCost(cost, extras(etsy));
  near(counted.main.realProfit, 5 - 2 - 0.925);
  near(costOfOne(counted.main), 2.925);
  near(counted.main.fullCostPerUnit, 2, 'the cost to make stays without fees');
  // Food cost 40% leaves $5 after fees, rounded up to a cent
  const kept = counted.main.suggestedPrice * 0.905 - 0.45;
  assert.ok(kept >= 5 - 1e-9 && kept < 5.02);
  near(counted.formats[1].realProfit, 24 - 12 - 24 * 0.095 - 0.45);
  assert.ok(counted.feesCounted && !counted.pricedInFull);
  assert.equal(withFullCost(cost, { ...EMPTY_EXTRAS }), cost);
  // At a price that covers making it but not selling it, it loses money
  assert.equal(withFullCost({ ...cost, main: { ...main, price: 2.3 }, formats: [{ ...main, price: 2.3 }] }, extras(etsy)).main.status, 'loss');
});

test('fees alone don’t say that labor is counted, and a quote or a shop price leaves them out', () => {
  const dish = { id: 'd', name: 'Cookie', cost: withFullCost(cost, extras(etsy)), extras: extras(etsy) };
  assert.equal(hasExtras(dish.extras), true);
  assert.equal(countsWork(dish.extras), false);
  assert.equal(dishStatus({ ...dish, cost: { ...dish.cost, formats: [dish.cost.main] } }).label, 'Labor and packaging not added');
  near(dishNumbers(dish).cost, 2);
  near(dishNumbers(dish, { unit: 'box', holds: 6 }).cost, 12);
  near(fullCost(withoutFees(dish.extras), { ingredientCost: 24, makes: 12, price: 4 }).realProfit, 2);
});

test('sizes: the price of a box pays for its own order', () => {
  const size = { unit: 'box', count: '6', split: false, packaging: [], each: true, price: '' };
  const one = sizeCost(extras(card), size, { ingredientCost: 24, makes: 12 });
  const price = sizePrice({ ...extras(card), profitType: 'percent', profitValue: '50' }, one, 30);
  near((price - 12 - price * 0.026 - 0.15) / price, 0.5);
});

test('fees go to the database and back, and empty rows stay out', () => {
  const record = extrasToRecord(extras(etsy, booth, { name: '', percent: '', amount: '', per: 'sale', count: '1' }));
  assert.deepEqual(record.fees, [{ name: 'Etsy', percent: 9.5, amount: 0.45, per: 'sale', count: 1 }, { name: 'Market booth', percent: 0, amount: 40, per: 'day', count: 100 }]);
  assert.deepEqual(extrasToRecord(extrasFromRecord(record)).fees, record.fees);
  assert.equal(extrasFromRecord({ packaging: [], fees: [] }).fees, undefined);
});

test('a dearer ingredient: the new price also pays the share Etsy takes of it', () => {
  const item = { id: 'i', name: 'Butter', purchase_price: 6, purchase_quantity: 1, purchase_unit: 'kg', waste_percent: 0 };
  const dish = { id: 'd', name: 'Cookie', extras: extras(etsy), recipe_ingredients: [{ quantity: 4000, unit: 'g', ingredient: item }], cost: { ...withFullCost({ ...cost, formats: [main] }, extras(etsy)) } };
  const [impact] = dishImpact([dish], { before: { i: { ...item, purchase_price: 3 } }, start: { m: 5 } });
  // From $1 to $2 a piece
  near(impact.cost.before, 1);
  near(impact.cost.after, 2);
  near(impact.profit.before, 5 - 1 - 0.925);
  const [{ offer }] = impact.formats;
  near(offer.price * 0.905 - 0.45 - 2, impact.profit.before);
});

test('a card fee on a quote comes off the profit only she sees', () => {
  const doc = { ...emptyQuote({ business: { cardFee: '3' } }), lines: [{ ...typedLine('Cake'), price: '100', ownCost: '40' }], tax: '10' };
  const profit = quoteProfit(doc);
  // 3% of $110
  assert.deepEqual([profit.cardFee, profit.cost, profit.profit], [3.3, 43.3, 56.7]);
  assert.equal(quoteProfit({ ...doc, cardFee: '' }).profit, 60);
});
