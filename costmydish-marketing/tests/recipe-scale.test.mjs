import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buyUnitOptions, convertLines, cupWeight, kitchenFraction, parseIngredientLine, parseRecipe, scaleRecipe, scaledLineCost, scalingNote, servingsFactor } from '../lib/recipe-scale.js';

const scaled = (line, factor) => scaleRecipe([parseIngredientLine(line)], factor)[0].text;

test('reads the ways people write amounts', () => {
  const cases = {
    '2 cups flour': [2, 'cup', 'flour'],
    '1 1/2 tsp salt': [1.5, 'tsp', 'salt'],
    '1½ cups sugar': [1.5, 'cup', 'sugar'],
    '1-1/2 cups milk': [1.5, 'cup', 'milk'],
    '¾ cup of butter': [0.75, 'cup', 'butter'],
    '200g dark chocolate': [200, 'g', 'dark chocolate'],
    '1,5 kg potatoes': [1.5, 'kg', 'potatoes'],
    '1,000 ml water': [1000, 'ml', 'water'],
    '3 large eggs': [3, null, 'large eggs'],
    'two onions': [2, null, 'onions'],
    '2 T olive oil': [2, 'tbsp', 'olive oil'],
    '2 t vanilla': [2, 'tsp', 'vanilla'],
    '• 8 fl. oz. cream': [8, 'fl_oz', 'cream'],
    '1 cup plus 2 tablespoons flour': [1.125, 'cup', 'flour'],
  };
  for (const [line, [qty, unit, name]] of Object.entries(cases)) {
    const parsed = parseIngredientLine(line);
    assert.equal(parsed.status, 'ok', line);
    assert.ok(Math.abs(parsed.qty - qty) < 1e-9, line);
    assert.equal(parsed.unit, unit, line);
    assert.equal(parsed.name, name, line);
  }
});

test('ranges scale at both ends', () => {
  assert.equal(scaled('2-3 cloves garlic', 2), '4–6 cloves garlic');
  assert.equal(scaled('1 to 2 tbsp honey', 2), '2–4 tbsp honey');
  assert.equal(scaled('2–3 cups stock', 0.5), '1–1½ cups stock');
});

test('units are tidied', () => {
  assert.equal(scaled('2 tsp sugar', 3), '2 tbsp sugar');
  assert.equal(scaled('4 tbsp butter', 2), '½ cup butter');
  assert.equal(scaled('1 tbsp oil', 0.5), '1½ tsp oil');
  assert.equal(scaled('1 cup flour', 0.125), '2 tbsp flour');
  assert.equal(scaled('500 g flour', 3), '1.5 kg flour');
  assert.equal(scaled('1 kg flour', 0.25), '250 g flour');
  assert.equal(scaled('8 oz cheese', 3), '1½ lb cheese');
  assert.equal(scaled('1 1/2 cups milk', 2), '3 cups milk');
});

test('a second amount scales, a pack size does not', () => {
  assert.equal(scaled('2 cups (240 g) flour', 2), '4 cups (480 g) flour');
  assert.equal(scaled('250g/9oz butter', 2), '500 g (18 oz) butter');
  assert.equal(scaled('1 (14 oz) can tomatoes', 3), '3 (14 oz) can tomatoes');
  assert.equal(scaled('2 x 400g tins beans', 2), '4 x 400g tins beans');
});

test('lines it cannot read are kept and flagged', () => {
  const lines = parseRecipe('For the sauce:\nSalt to taste\n\n9-inch pie crust\n1 cup flour, plus 2 tbsp for dusting');
  assert.deepEqual(lines.map((line) => line.status), ['heading', 'none', 'none', 'check']);
  assert.deepEqual(scaleRecipe(lines, 2).map((line) => line.text), ['For the sauce:', 'Salt to taste', '9-inch pie crust', '2 cups flour, plus 2 tbsp for dusting']);
});

test('fractions, factor and notes', () => {
  assert.equal(kitchenFraction(1.34).text, '1⅓');
  assert.equal(kitchenFraction(1.99).text, '2');
  assert.equal(servingsFactor(4, 10), 2.5);
  assert.equal(servingsFactor(0, 10), null);
  assert.match(scalingNote('instant yeast', 3), /75%/);
  assert.equal(scalingNote('instant yeast', 1), '');
  assert.equal(scaleRecipe([parseIngredientLine('1 cup sugar')], 1.45)[0].about, true);
});

test('cost follows the scaled amount', () => {
  const flour = parseIngredientLine('500 g flour');
  assert.equal(scaledLineCost(flour, 2, { buyPrice: '2.40', buyQty: '2', buyUnit: 'kg' }).cost.toFixed(2), '1.20');
  assert.equal(scaledLineCost(parseIngredientLine('3 eggs'), 2, { buyPrice: '3.60', buyQty: '1', buyUnit: 'dozen' }).cost.toFixed(2), '1.80');
  // 1 cup of flour is 120 g: 120 / 2000 × 2.40
  assert.equal(scaledLineCost(parseIngredientLine('1 cup flour, sifted'), 1, { buyPrice: '2.40', buyQty: '2', buyUnit: 'kg' }).cost.toFixed(3), '0.144');
  // No weight known for a cup of chickpeas, or for sugar snap peas
  assert.ok(scaledLineCost(parseIngredientLine('1 cup chickpeas'), 1, { buyPrice: '2.40', buyQty: '2', buyUnit: 'kg' }).error);
  assert.equal(cupWeight('sugar snap peas'), null);
  assert.equal(cupWeight('peanut butter'), 258);
  // 2 tsp of salt is 12 g, so 12 / 453.59 of a $2 pound
  assert.equal(scaledLineCost(parseIngredientLine('1 tsp salt'), 2, { buyPrice: '2', buyQty: '1', buyUnit: 'lb' }).cost.toFixed(3), '0.053');
  assert.equal(cupWeight('kosher salt'), null);
  const firstUnit = (text) => buyUnitOptions(parseIngredientLine(text))[0].units.at(-1)[0];
  assert.deepEqual(['1 tsp salt', '1 cup flour', '1 cup milk', '2 tbsp vegetable oil'].map(firstUnit), ['lb', 'lb', 'gallon', 'gallon']);
});

test('shows amounts in grams and ml, or in cups and spoons', () => {
  const convert = (line, system, factor = 1) => scaleRecipe(convertLines([parseIngredientLine(line)], system), factor)[0].text;
  assert.equal(convert('2 1/4 cups all-purpose flour', 'metric'), '270 g all-purpose flour');
  assert.equal(convert('1 cup sugar', 'metric', 2), '400 g sugar');
  assert.equal(convert('1 lb beef mince', 'metric'), '454 g beef mince');
  assert.equal(convert('2 cups chicken stock', 'metric'), '480 ml chicken stock');
  // No weight for it and too little to measure in ml
  assert.equal(convert('1 tsp vanilla paste', 'metric'), '1 tsp vanilla paste');
  // The recipe's own gram figure wins over the chart
  assert.equal(convert('2 cups (250 g) flour', 'metric'), '250 g flour');
  assert.equal(convert('200 g sugar', 'us'), '1 cup sugar');
  assert.equal(convert('240 ml stock', 'us', 2), '2 cups stock');
  assert.equal(convert('300 g beef mince', 'us'), '10⅝ oz beef mince');
  assert.equal(convert('3 eggs', 'us', 2), '6 eggs');
  assert.equal(convert('2 cups flour', 'us'), '2 cups flour');
});
