import assert from 'node:assert/strict';
import test from 'node:test';
import { CAKES, cakeTotals, panCups, PAN_SIZES, sheetCuts, suggestTiers } from '../lib/cake-servings.js';
import { drinkPlan, wineText } from '../lib/party-drinks.js';
import { buyPounds, cupsText, guestRows, portionPlan, PORTION_FOODS, poundsText } from '../lib/portions.js';

const near = (actual, expected, off = 0.01) => assert.ok(Math.abs(actual - expected) <= off, `${actual} is not ${expected}`);

test('rice by hand: 50 people, side recipe', () => {
  // 50 × ¼ cup = 12.5 cups; 12.5 ÷ 2⅓ = 5.36 lb; × 7.5 = 40.2 cups cooked
  const plan = portionPlan({ food: 'rice', kindId: 'long', amount: 0.25, adults: 50, packSize: 5 });
  near(plan.dryCups, 12.5); near(plan.pounds, 5.357); near(plan.cookedCups, 40.18); assert.equal(plan.packs, 2);
});

test('rice by hand: 10 adults and 4 children, brown, main', () => {
  // 12 eaters × ½ cup = 6 cups; ÷ 2.25 = 2.667 lb; × 6.5 = 17.3 cups
  const plan = portionPlan({ food: 'rice', kindId: 'brown', amount: 0.5, adults: 10, children: 4 });
  assert.equal(plan.eaters, 12); near(plan.pounds, 2.667); near(plan.cookedCups, 17.33);
});

test('pasta by hand', () => {
  // 25 × 3 oz = 75 oz = 4.69 lb → 5 boxes; penne 4.6875 × 7.75 = 36.3 cups
  const penne = portionPlan({ food: 'pasta', kindId: 'penne', amount: 3, adults: 25, packSize: 1 });
  near(penne.pounds, 4.6875); near(penne.cookedCups, 36.33); assert.equal(penne.packs, 5);
  // 8 × 4 oz with 25% extra = 40 oz = 2.5 lb
  near(portionPlan({ food: 'pasta', kindId: 'spaghetti', amount: 4, adults: 8, extra: 25 }).pounds, 2.5);
});

test('meat by hand', () => {
  // 30 × 8 oz = 15 lb cooked; ÷ 0.7 = 21.43 lb raw chicken
  const chicken = portionPlan({ food: 'meat', kindId: 'breast', amount: 8, adults: 30 });
  near(chicken.cookedPounds, 15); near(chicken.pounds, 21.43);
  // 20 × 4 oz = 5 lb; ÷ 0.74 = 6.76 lb ground beef
  near(portionPlan({ food: 'meat', kindId: 'ground', amount: 4, adults: 20 }).pounds, 6.757);
});

test('brisket and pulled pork by hand', () => {
  // 20 × 8 oz = 10 lb cooked = 20 lb raw at half: the figure on Smoked BBQ Source; two 13 lb briskets
  const brisket = portionPlan({ food: 'brisket', kindId: 'packer', amount: 8, adults: 20, packSize: 13 });
  near(brisket.cookedPounds, 10); near(brisket.pounds, 20); assert.equal(brisket.packs, 2);
  near(portionPlan({ food: 'brisket', kindId: 'flat', amount: 4, adults: 12 }).pounds, 3 / 0.69);
  // 40 sandwiches × 4 oz = 10 lb cooked = 20 lb raw
  near(portionPlan({ food: 'pork', kindId: 'boneless', amount: 4, adults: 40 }).pounds, 20);
  near(portionPlan({ food: 'pork', kindId: 'bone-in', amount: 5.33, adults: 12 }).pounds, 12 * 5.33 / 16 / 0.52);
});

test('missing or zero numbers give no plan', () => {
  assert.equal(portionPlan({ food: 'rice', kindId: 'long', amount: null, adults: 5 }), null);
  assert.equal(portionPlan({ food: 'rice', kindId: 'long', amount: 1, adults: 0 }), null);
});

test('shopping text', () => {
  assert.equal(buyPounds(5.357), 5.5); assert.equal(buyPounds(20.1), 20.5); assert.equal(poundsText(20), '20 lb');
  assert.equal(cupsText(2.5), '2.5 cups'); assert.equal(cupsText(1), '1 cup'); assert.equal(cupsText(40.18), '40 cups (10 qt)');
  assert.equal(guestRows('rice', 'long', (plan) => plan.dryCups).length, 7);
  for (const food of Object.values(PORTION_FOODS)) assert.ok(food.roles.length >= 2 && food.kinds.length >= 4);
});

test('cake servings match the chart and add up', () => {
  const tiers = [{ id: 'round-6', qty: 1 }, { id: 'round-9', qty: 1 }, { id: 'round-12', qty: 1 }];
  assert.equal(cakeTotals(tiers, 'wedding').servings, 100); // 12 + 32 + 56
  assert.equal(cakeTotals(tiers, 'wedding', { keepTop: true }).servings, 88);
  assert.equal(cakeTotals(tiers, 'wedding').batter, 30.5); // 2 × (2.25 + 5 + 8)
  assert.equal(cakeTotals([{ id: 'oval-7¾ × 5½', qty: 1 }], 'party').batter, null);
  assert.equal(new Set(CAKES.map((cake) => cake.id)).size, CAKES.length);
});

test('suggested tiers always feed everyone', () => {
  assert.deepEqual(suggestTiers(20, 'party').map((tier) => tier.id), ['round-8']);
  assert.deepEqual(suggestTiers(100, 'wedding').map((tier) => tier.id), ['round-6', 'round-9', 'round-12']);
  assert.deepEqual(suggestTiers(150, 'party', 'sheet'), [{ id: 'sheet-12 × 18', qty: 3 }]);
  for (const cut of ['party', 'wedding']) for (const shape of ['round', 'square', 'sheet']) for (const keepTop of [false, true]) {
    for (let guests = 1; guests <= 700; guests += 1) {
      assert.ok(cakeTotals(suggestTiers(guests, cut, shape, { keepTop }), cut, { keepTop: keepTop && shape !== 'sheet' }).servings >= guests, `${guests} ${cut} ${shape} ${keepTop}`);
    }
  }
  assert.equal(suggestTiers(0, 'party'), null);
});

test('sheet cakes cut into whole pieces', () => {
  assert.deepEqual(sheetCuts(18, 12, 2, 2), { across: 9, down: 6, pieces: 54 });
  assert.deepEqual(sheetCuts(18, 12, 2, 3), { across: 9, down: 4, pieces: 36 });
  assert.equal(sheetCuts(24, 18, 2, 2).pieces, 108);
  assert.equal(sheetCuts(13, 9, 2, 2).pieces, 24);
  assert.equal(sheetCuts(13, 9, 2, 3).pieces, 18);
  assert.equal(sheetCuts(0, 9, 2, 3), null);
});

test('pan volume: a 9 in round pan holds about 8.8 cups', () => {
  near(panCups(PAN_SIZES.find((pan) => pan.name === '9 in round').area), 8.81);
  near(panCups(117), 16.21);
});

test('drinks by hand: 100 guests, 80 drinking, 5 hours, full bar, toast', () => {
  // 400 drinks: wine 200 ÷ 5 = 40; beer 80 → 4 cases; spirits 120 ÷ 16 = 7.5 → 8; toast 80 ÷ 8 = 10 and 20 ÷ 8 → 3
  const plan = drinkPlan({ guests: 100, drinkers: 80, hours: 5, split: { wine: 50, beer: 20, spirits: 30 }, toast: true, prices: { wine: 14, beerCase: 19, spirits: 22, toast: 15, soft: 0.75 } });
  assert.deepEqual([plan.drinks, plan.wine, plan.beer, plan.beerCases, plan.spirits, plan.bubbly, plan.zeroBubbly, plan.soft, plan.waterLitres], [400, 40, 80, 4, 8, 10, 3, 100, 120]);
  // 560 + 76 + 176 + 195 + 75
  assert.equal(plan.cost, 1082);
  assert.equal(wineText(plan.wineCases, plan.wine), '40 bottles (3 cases + 4)');
});

test('drinks by hand: beer and wine with a spare drink', () => {
  // 15 × (3 + 1) = 60 drinks: the America's Test Kitchen example. Half and half: 6 wine, 30 beer
  const plan = drinkPlan({ guests: 15, drinkers: 15, hours: 3, spare: true, split: { wine: 50, beer: 50, spirits: 0 } });
  assert.deepEqual([plan.drinks, plan.wine, plan.beer, plan.spirits, plan.soft], [60, 6, 30, 0, 0]);
});

test('impossible drink numbers give no plan', () => {
  const split = { wine: 50, beer: 50, spirits: 0 };
  assert.equal(drinkPlan({ guests: 10, drinkers: 12, hours: 3, split }), null);
  assert.equal(drinkPlan({ guests: 10, drinkers: 5, hours: 3, split: { ...split, beer: 40 } }), null);
});
