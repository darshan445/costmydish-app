import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowCost } from '../lib/dish-rows.js';
import { MAX_PASTE, needsAi, pastedRows, readAiAnswer, readLine, readPasted } from '../lib/paste-recipe.js';

const item = (name, price, size, unit) => ({ id: name, name, purchase_price: price, purchase_quantity: size, purchase_unit: unit, waste_percent: 0 });
const LIBRARY = [item('Bread flour', 18.99, 25, 'lb'), item('Unsalted butter', 14.8, 4, 'lb'), item('Eggs', 7.98, 24, 'piece'), item('Light brown sugar', 2.79, 2, 'lb'), item('Vanilla extract', 22.99, 16, 'fl_oz')];
const short = ({ lines }) => lines.map((line) => (line.reason ? `? ${line.words}` : `${line.quantity} ${line.unit} ${line.name}`));

test('a recipe page: bullets, fractions, notes in brackets, and the steps left out', () => {
  const recipe = readPasted('Brown Sugar Cookies\n\nMakes 24 cookies\nPrep time: 15 min\n\nIngredients\n▢ 3 cups bread flour\n▢ 1 cup (2 sticks) unsalted butter, softened\n▢ 1 ½ cups packed light brown sugar\n▢ 2 large eggs\n▢ 2 tsp vanilla extract\n▢ 1/2 tsp salt\n\nInstructions\n1. Cream the butter and sugar.\n2. Bake at 350°F for 11 minutes.');
  assert.deepEqual([recipe.name, recipe.yieldQty, recipe.yieldUnit, recipe.leftOut], ['Brown Sugar Cookies', '24', 'piece', 4]);
  assert.deepEqual(short(recipe), ['3 cup Bread flour', '1 cup Unsalted butter', '1.5 cup Light brown sugar', '2 each Large eggs', '2 tsp Vanilla extract', '0.5 tsp Salt']);
  // The person's own words stay with every line
  assert.equal(recipe.lines[1].words, '1 cup (2 sticks) unsalted butter, softened');
  assert.equal(needsAi(recipe), false);
});

test('phone notes: amounts behind the name, a title with the yield', () => {
  const recipe = readPasted('cookies (24)\nflour - 3 cups\nbutter 1 cup\nbrown sugar 1.5 cups\neggs x2\nvanilla 2 teaspoons\npinch of salt');
  assert.deepEqual([recipe.name, recipe.yieldQty], ['Cookies', '24']);
  assert.deepEqual(short(recipe), ['3 cup Flour', '1 cup Butter', '1.5 cup Brown sugar', '2 each Eggs', '2 tsp Vanilla extract', '0.125 tsp Salt']);
  assert.equal(recipe.lines[5].note, 'A pinch counts as ⅛ tsp.');
  assert.deepEqual([readPasted('Brown sugar cookies, makes 24\n2 eggs').name, readPasted('Lemon cake - serves 8\n2 eggs').yieldQty, readPasted('Lemon cake - serves 8\n2 eggs').yieldUnit], ['Brown sugar cookies', '8', 'serving']);
});

test('US packs, sticks, ranges and headings without a colon', () => {
  const recipe = readPasted('Vanilla cupcakes with buttercream\nYield: 24 cupcakes\n2 ½ cups cake flour\n1 stick butter\n4 eggs\n\nButtercream\n3 sticks (1 1/2 cups) unsalted butter\n4-5 cups powdered sugar\n4 (8-ounce) packages cream cheese, softened\n1 (14 oz) can sweetened condensed milk\nDash of salt');
  assert.deepEqual(short(recipe), ['2.5 cup Cake flour', '0.5 cup Butter', '4 each Eggs', '1.5 cup Unsalted butter', '5 cup Powdered sugar', '32 oz Cream cheese', '14 oz Sweetened condensed milk', '0.125 tsp Salt']);
  assert.deepEqual([recipe.lines[1].note, recipe.lines[4].note], ['A stick is ½ cup.', 'We took the higher end.']);
  assert.equal(recipe.leftOut, 1);
});

test('metric, one line, and rows copied from Excel', () => {
  assert.deepEqual(short(readPasted('Victoria sponge (serves 8)\n225g self-raising flour\n4 medium eggs\n2 x 400g tins chopped tomatoes\n½ tsp baking powder')), ['225 g Self-raising flour', '4 each Medium eggs', '800 g Chopped tomatoes', '0.5 tsp Baking powder']);
  assert.deepEqual(short(readPasted('3 cups flour, 1 cup butter, 2 eggs, 1/2 tsp salt')), ['3 cup Flour', '1 cup Butter', '2 each Eggs', '0.5 tsp Salt']);
  assert.deepEqual(short(readPasted('Ingredient\tAmount\tUnit\nFlour\t500\tg\nEggs\t3\t')), ['500 g Flour', '3 each Eggs']);
});

test('what can’t be read stays, with its own words and a name to start from', () => {
  const recipe = readPasted('2 cups flour\n3 large eggs plus 1 egg yolk\nSalt to taste\nZest of 1 lemon');
  assert.deepEqual(short(recipe), ['2 cup Flour', '? 3 large eggs plus 1 egg yolk', '? Salt to taste', '? Zest of 1 lemon']);
  assert.deepEqual(recipe.lines.slice(1).map((line) => line.name), ['Large eggs', 'Salt', 'Zest of lemon']);
  assert.match(recipe.lines[1].reason, /More than one number/);
  // Written again by the person
  assert.deepEqual(readLine('4 large eggs'), { words: '4 large eggs', name: 'Large eggs', quantity: 4, unit: 'each', note: '' });
  assert.ok(readLine('some eggs').reason);
  assert.equal(readPasted('x'.repeat(MAX_PASTE + 1)).tooLong, true);
  assert.deepEqual(readPasted('').lines, []);
});

test('rows for the form: Library prices, the same ingredient added up, nothing made up', () => {
  const rows = pastedRows(readPasted('3 cups bread flour\n1 stick unsalted butter\n2 large eggs\n1 cup milk\nSalt to taste\n\nButtercream\n3 sticks butter').lines, LIBRARY, 'imperial');
  assert.deepEqual(rows.map((row) => [row.name, row.buyPrice, row.useQty, row.useUnit]), [['Bread flour', '18.99', '3', 'cup'], ['Unsalted butter', '14.8', '2', 'cup'], ['Eggs', '7.98', '2', 'each'], ['Milk', '', '1', 'cup'], ['Salt', '', '', 'oz']]);
  assert.equal(rows[1].pasted, '1 stick unsalted butter + 3 sticks butter');
  assert.equal(rows[4].pasted, 'Salt to taste');
  assert.ok(!('quantity' in rows[0]));
  // Everything the Library has can be costed straight away: 360 g flour, 2 cups butter, 2 eggs
  for (const row of rows.slice(0, 3)) assert.ok(rowCost(row).cost > 0, row.name);
  assert.ok(Math.abs(rowCost(rows[0]).cost - (18.99 / (25 * 453.592)) * 360) < 1e-6);
});

const PARAGRAPH = 'My grandma’s cookies: mix 3 cups of flour with 1 cup butter and 2 eggs, then add a splash of vanilla and bake. You get 24 cookies.';
test('a paragraph needs the AI, whose answer is checked against the text', () => {
  assert.equal(needsAi(readPasted(PARAGRAPH)), true);
  const recipe = readAiAnswer({ name: 'grandma’s cookies', makes: '24 cookies', ingredients: [{ amount: '3 cups', name: 'flour' }, { amount: '1 cup', name: 'butter' }, { amount: '2', name: 'eggs' }, { amount: 'a splash', name: 'vanilla' }] }, PARAGRAPH);
  assert.deepEqual([recipe.name, recipe.yieldQty, recipe.yieldUnit], ['grandma’s cookies', '24', 'piece']);
  assert.deepEqual(short(recipe), ['3 cup Flour', '1 cup Butter', '2 each Eggs', '? a splash vanilla']);
  assert.equal(recipe.lines[3].name, 'Vanilla extract');
  assert.deepEqual(short(readPasted('2 eggs\nA splash of milk\na knob of butter\na handful of walnuts')), ['2 each Eggs', '? A splash of milk', '? a knob of butter', '? a handful of walnuts']);
});

test('the AI can’t invent: an amount that isn’t in the text is taken off, an ingredient that isn’t there is left out', () => {
  const recipe = readAiAnswer({ name: 'Chocolate dream', makes: '48 cookies', ingredients: [{ amount: '4 cups', name: 'flour' }, { amount: '1 tsp', name: 'vanilla' }, { amount: '1 tsp', name: 'baking soda' }, { amount: null, name: 'butter' }, { amount: '2', name: 'eggs' }] }, PARAGRAPH);
  assert.deepEqual([recipe.name, recipe.yieldQty], ['', '']);
  assert.deepEqual(short(recipe), ['? flour', '? vanilla', '? butter', '2 each Eggs']);
  assert.deepEqual(readAiAnswer(null, PARAGRAPH).lines, []);
  assert.deepEqual(readAiAnswer({ ingredients: 'no' }, PARAGRAPH).lines, []);
});
