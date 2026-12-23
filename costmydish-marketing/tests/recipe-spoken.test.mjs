import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dishFromText } from '../lib/recipe-reader.js';
import { splitSpoken } from '../lib/recipe-spoken.js';
import { speechClass, speechMessage, transcriptOf, withSpoken } from '../lib/speech.js';

const read = (text) => {
  const dish = dishFromText(text, { library: [], unitSystem: 'metric' });
  return [dish.name, dish.makes, dish.rows.map((row) => `${row.useQty} ${row.useUnit} ${row.name}`).join('; '), dish.notCosted.join('; ')];
};

for (const [spoken, ...expected] of [
  ['two cups flour one cup sugar three eggs half a cup of butter a teaspoon of baking powder and a pinch of salt makes twenty four cookies', '', '24', '240 g Flour; 200 g Sugar; 3 each Eggs; 113.4 g Butter; 4 g Baking powder', 'a pinch of salt'],
  ['2 cups flour 1 cup sugar 3 eggs 1/2 cup butter', '', '', '240 g Flour; 200 g Sugar; 3 each Eggs; 113.4 g Butter', ''],
  ['banana bread two and a quarter cups flour three ripe bananas two eggs', 'Banana bread', '', '270 g Flour; 3 each Ripe bananas; 2 each Eggs', ''],
  ['two hundred and fifty grams of butter five hundred grams flour one hundred grams icing sugar', '', '', '250 g Butter; 500 g Flour; 100 g Icing sugar', ''],
  ['I need a cup and a half of milk then two eggs and three tablespoons of oil', '', '', '1.5 cup Milk; 2 each Eggs; 3 tbsp Oil', ''],
  ['flour two cups sugar one cup butter half a cup', '', '', '240 g Flour; 200 g Sugar; 113.4 g Butter', ''],
  ['chicken curry serves four six hundred grams chicken thighs two onions four hundred milliliters coconut milk salt to taste', 'Chicken curry', '4', '600 g Chicken thighs; 2 each Onions; 400 ml Coconut milk', 'salt to taste'],
  ['one kilo of potatoes two hundred milliliters cream some butter and salt and pepper to taste', '', '', '1 kg Potatoes; 200 ml Cream', 'some butter; salt and pepper to taste'],
  ['a dozen eggs a pound of bacon and two loaves of bread', '', '', '1 dozen Eggs; 1 lb Bacon; 2 loaf Bread', ''],
  ['pizza dough five hundred grams of flour three hundred and twenty five grams of milk ten grams of salt makes four pizzas', 'Pizza dough', '4', '500 g Flour; 325 g Milk; 10 g Salt', ''],
  ['Cake: 200 g flour, 4 eggs. Frosting: 150 g butter, 300 g icing sugar, a splash of milk. Makes 12 cupcakes', 'Cake', '12', '200 g Flour; 4 each Eggs; 150 g Butter; 300 g Icing sugar', 'a splash of milk'],
]) test(`spoken: ${spoken.slice(0, 60)}`, () => assert.deepEqual(read(spoken), expected));

test('one ingredient, sizes, and lists that already are lists stay as they are', () => {
  for (const text of ['1 cup sugar, plus 2 tbsp for dusting', '2 x 400 g tins tomatoes', '1 cup (240 ml) milk', '1 1/2 cups flour', '200 g butter', '1-2 eggs', 'Bread\n500 g flour\n1 cup milk (240 ml)', 'flour\t500\tg']) assert.equal(splitSpoken(text), text);
});

test('spoken words come after what was there', () => {
  assert.equal(withSpoken('', 'two eggs'), 'two eggs');
  assert.equal(withSpoken('Cake ', 'two eggs'), 'Cake two eggs');
  assert.equal(withSpoken('Cake\n2 eggs', '1 cup milk'), 'Cake\n2 eggs\n1 cup milk');
  assert.equal(withSpoken('Cake', ''), 'Cake');
  assert.equal(transcriptOf([[{ transcript: ' two eggs' }], [{ transcript: ' one cup ' }], [{ transcript: '' }]]), 'two eggs one cup');
});

test('speech: only where the browser has it, in plain words when it fails', () => {
  const Fake = class {};
  assert.equal(speechClass({ isSecureContext: true, webkitSpeechRecognition: Fake }), Fake);
  assert.equal(speechClass({ isSecureContext: false, SpeechRecognition: Fake }), null);
  assert.equal(speechClass({ isSecureContext: true }), null);
  assert.equal(speechMessage('aborted'), '');
  for (const code of ['not-allowed', 'audio-capture', 'no-speech', 'network', 'anything']) assert.match(speechMessage(code), /\w+\./);
});
