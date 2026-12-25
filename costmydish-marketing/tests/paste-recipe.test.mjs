import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowCost } from '../lib/dish-rows.js';
import { MAX_PASTE, bestReading, needsAi, onlyAName, pastedRows, readAiAnswer, readAiRecipes, readLine, readPasted } from '../lib/paste-recipe.js';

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
  assert.deepEqual(rows.map((row) => [row.name, row.buyPrice, row.useQty, row.useUnit]), [['Bread flour', '18.99', '3', 'cup'], ['Unsalted butter', '14.8', '2', 'cup'], ['Eggs', '7.98', '2', 'each'], ['Milk', '', '1', 'cup'], ['Salt', '', '', 'tsp']]);
  // A pack size nobody can know is asked for, a gallon of milk is filled in
  assert.deepEqual(rows.slice(3).map((row) => [row.buyQty, row.buyUnit]), [['1', 'gallon'], ['', 'oz']]);
  assert.equal(pastedRows([readLine('2 cups oats')], [], 'imperial')[0].buyQty, '');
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
  assert.deepEqual([recipe.name, recipe.yieldQty, recipe.yieldUnit], ['Grandma’s cookies', '24', 'piece']);
  assert.deepEqual(short(recipe), ['3 cup Flour', '1 cup Butter', '2 each Eggs', '? a splash of vanilla']);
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

test('amounts the way people say them', () => {
  const read = (text) => { const line = readLine(text); return line.reason ? `? ${line.name}` : `${Number(line.quantity.toFixed(3))} ${line.unit} ${line.name}`; };
  assert.deepEqual(['two and a half cups of flour', 'half a cup of milk', 'three quarters of a cup of oats', 'a cup and a half of milk', 'a stick and a half of butter', 'a couple of eggs', 'a dozen eggs', 'a quarter teaspoon salt', '1 cup half and half', 'half and half'].map(read),
    ['2.5 cup Flour', '0.5 cup Milk', '0.75 cup Oats', '1.5 cup Milk', '0.75 cup Butter', '2 each Eggs', '1 dozen Eggs', '0.25 tsp Salt', '1 cup Half and half', '? Half and half']);
});

test('the AI can’t swap amounts: each has to stand with its own ingredient', () => {
  const read = (text, ...pairs) => short(readAiAnswer({ ingredients: pairs.map(([amount, name]) => ({ amount, name })) }, text));
  assert.deepEqual(read(PARAGRAPH, ['1 cup', 'flour'], ['3 cups', 'butter'], ['2', 'eggs']), ['? flour', '? butter', '2 each Eggs']);
  // Behind the name, with commas or brackets
  assert.deepEqual(read('flour 3 cups, sugar 1 cup, butter (2 sticks), eggs - 2', ['3 cups', 'flour'], ['1 cup', 'sugar'], ['2 sticks', 'butter'], ['2', 'eggs']), ['3 cup Flour', '1 cup Sugar', '1 cup Butter', '2 each Eggs']);
  assert.deepEqual(read('I use two cups of flour and a stick and a half of butter', ['two cups', 'flour'], ['a stick and a half', 'butter']), ['2 cup Flour', '0.75 cup Butter']);
});

test('the AI may write an amount in digits: it counts when the text says the same amount, and her own words are shown', () => {
  const text = 'So for my grandma’s cookies I cream two sticks of butter with a cup and three quarters of packed brown sugar, then beat in one egg and a half cup of milk, an onion, a bit of ginger and a splash of vanilla. Mix in two and a half cups of flour, 250g oats, half a teaspoon of baking powder and a pinch of salt';
  const read = (...pairs) => readAiAnswer({ ingredients: pairs.map(([amount, name]) => ({ amount, name })) }, text);
  const right = read(['2', 'sticks of butter'], ['1 ¾ cups', 'packed brown sugar'], ['1', 'egg'], ['1/2 cup', 'milk'], ['1', 'onion'], ['null', 'splash of vanilla'], ['2.5 cups', 'flour'], ['250 g', 'oats'], ['½ tsp', 'baking powder'], ['null', 'pinch of salt']);
  assert.deepEqual(short(right), ['1 cup Butter', '1.75 cup Brown sugar', '1 each Egg', '0.5 cup Milk', '1 each Onion', '? splash of vanilla', '2.5 cup Flour', '250 g Oats', '0.5 tsp Baking powder', '0.125 tsp Salt']);
  assert.deepEqual([0, 1, 6, 8].map((at) => right.lines[at].words), ['two sticks of butter', 'a cup and three quarters of packed brown sugar', 'two and a half cups of flour', 'half a teaspoon of baking powder']);
  // Another amount, another unit, or "a bit" as one
  assert.deepEqual(short(read(['2 cups', 'butter'], ['1 cup', 'brown sugar'], ['2 cups', 'flour'], ['2', 'flour'], ['1 tsp', 'baking powder'], ['1', 'ginger'], ['1 tsp', 'vanilla'])), ['? butter', '? brown sugar', '? flour', '? flour', '? baking powder', '? ginger', '? vanilla']);
  // The unit left off: from the text
  assert.deepEqual(short(readAiAnswer({ ingredients: [{ amount: '2', name: 'flour' }] }, 'mix 2 cups flour with water')), ['2 cup Flour']);
});

test('when the AI is asked: only for something it can help with', () => {
  const asks = (text) => needsAi(readPasted(text), text);
  assert.equal(asks('Cookies\n2 cups flour\n1 cup sugar\nSalt to taste'), false);
  assert.equal(asks('2 cups flour\n1 cup sugar\nServes 4-6'), false);
  assert.equal(asks('2 cups flour\n3 large eggs plus 1 egg yolk'), true);
  assert.equal(asks('2 cups flour\n1 cup sugar\n\nBrush the top with one egg and a tablespoon of milk before it goes into the hot oven for half an hour'), true);
  assert.equal(asks('Cookies\nMakes 12\n2 cups flour\n\nBrownies\nMakes 9\n1 cup cocoa'), true);
  assert.equal(asks('butter, flour, some sugar'), true);
  assert.deepEqual(['chocolate chip cookies', 'Banana bread', 'butter, flour, some sugar', '2 eggs', 'Cookies\n2 eggs'].map((text) => onlyAName(readPasted(text), text)), ['Chocolate chip cookies', 'Banana bread', '', '', '']);
});

test('a clear line never changes: the AI only fills in the ones that were not read', () => {
  const text = 'Lemon bars\n2 cups flour\n1 cup sugar\n3 large eggs plus 1 egg yolk\nSalt to taste\n\nThen brush the whole top of it with one tablespoon of milk before it goes in the oven';
  const ai = readAiAnswer({ name: 'Lemon bars', makes: null, ingredients: [{ amount: '2 cups', name: 'cake flour' }, { amount: '3', name: 'large eggs' }, { amount: '1', name: 'egg yolk' }, { amount: null, name: 'salt' }, { amount: 'one tablespoon', name: 'milk' }] }, text);
  assert.deepEqual(short(bestReading(readPasted(text), ai)), ['2 cup Flour', '1 cup Sugar', '3 each Large eggs', '1 each Egg yolk', '? Salt to taste', '1 tbsp Milk']);
  assert.deepEqual([readPasted(text).leftOut, bestReading(readPasted(text), ai).leftOut], [1, 0]);
  assert.deepEqual(['a bit of cinnamon', 'a little salt', 'some brown sugar', 'a handful of walnuts'].map((words) => readLine(words).name), ['Cinnamon', 'Salt', 'Brown sugar', 'Walnuts']);
  // Without the AI the sentence with an amount is shown too, not dropped
  assert.deepEqual(short(bestReading(readPasted(text), null)), ['2 cup Flour', '1 cup Sugar', '? 3 large eggs plus 1 egg yolk', '? Salt to taste', '? Then brush the whole top of it with one tablespoon of milk before it goes in the oven']);
  assert.equal(bestReading(readPasted(text), null).leftOut, 0);
});

test('what the text is: a recipe name, a receipt, something else, or two recipes', () => {
  const text = 'can you give me something for banana bread please';
  assert.deepEqual(readAiRecipes({ kind: 'dish_name', dish: 'banana bread', recipes: [] }, text), { kind: 'dish_name', dish: 'Banana bread', recipes: [] });
  // A dish that isn't in the text, or a recipe without anything from the text
  assert.equal(readAiRecipes({ kind: 'dish_name', dish: 'lemon tart', recipes: [] }, text).kind, 'other');
  assert.equal(readAiRecipes({ kind: 'recipe', dish: null, recipes: [{ name: null, makes: null, ingredients: [{ amount: '2 cups', name: 'flour' }] }] }, text).kind, 'other');
  assert.equal(readAiRecipes({ kind: 'receipt', dish: null, recipes: [] }, 'BUTTER 5.79').kind, 'receipt');
  assert.equal(readAiRecipes(null, text).kind, 'other');
  const two = readAiRecipes({ kind: 'recipe', dish: null, recipes: [{ name: 'Cookies', makes: '12', ingredients: [{ amount: '2 cups', name: 'flour' }] }, { name: 'Brownies', makes: null, ingredients: [{ amount: '1 cup', name: 'cocoa' }] }] }, 'Cookies 2 cups flour. Brownies 1 cup cocoa');
  assert.deepEqual(two.recipes.map((recipe) => [recipe.name, short(recipe)]), [['Cookies', ['2 cup Flour']], ['Brownies', ['1 cup Cocoa']]]);
});
