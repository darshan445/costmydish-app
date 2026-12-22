import assert from 'node:assert/strict';
import test from 'node:test';
import { tidyIngredientName } from '../lib/dish-rows.js';
import { findFoods, foodsById, matchNames } from '../lib/server/foods.js';

const one = (name) => matchNames([name])[0];

// What people write → the food it has to be. Every one is a sure match.
const EXPECTED = {
  'all-purpose flour': 'All-purpose flour', flour: 'All-purpose flour', 'plain flour': 'All-purpose flour', '2% milk': '2% milk',
  'Flour, sifted': 'All-purpose flour', 'bread flour': 'Bread flour', 'strong white bread flour': 'Bread flour', 'whole wheat flour': 'Whole wheat flour', 'self-raising flour': 'Self-rising flour',
  butter: 'Butter, salted', 'butter, softened': 'Butter, salted', 'unsalted butter, melted': 'Butter, unsalted', 'salted butter': 'Butter, salted',
  egg: 'Egg, whole, raw', eggs: 'Egg, whole, raw', 'large eggs': 'Egg, whole, raw', 'egg yolks': 'Egg yolk, raw', 'egg whites': 'Egg white, raw',
  sugar: 'Granulated sugar', 'granulated sugar': 'Granulated sugar', 'white sugar': 'Granulated sugar', 'caster sugar': 'Granulated sugar', 'light brown sugar, packed': 'Brown sugar', 'brown sugar': 'Brown sugar', "confectioners' sugar": 'Powdered sugar', 'icing sugar': 'Powdered sugar',
  milk: 'Whole milk', 'whole milk': 'Whole milk', 'skim milk': 'Skim milk', buttermilk: 'Buttermilk', 'heavy cream': 'Heavy whipping cream', 'heavy whipping cream': 'Heavy whipping cream', 'sour cream': 'Sour cream', 'cream cheese, softened': 'Cream cheese',
  'chocolate chips': 'Semisweet chocolate', 'semi-sweet chocolate chips': 'Semisweet chocolate', 'milk chocolate chips': 'Milk chocolate', 'white chocolate chips': 'White chocolate', 'dark chocolate': 'Dark chocolate, 70–85%', 'cocoa powder': 'Cocoa powder, unsweetened', 'unsweetened cocoa powder': 'Cocoa powder, unsweetened',
  'baking powder': 'Baking powder', 'baking soda': 'Baking soda', salt: 'Salt', 'sea salt': 'Salt', 'kosher salt': 'Salt', 'vanilla extract': 'Vanilla extract', vanilla: 'Vanilla extract', yeast: 'Dry yeast', 'instant yeast': 'Dry yeast', cornstarch: 'Cornstarch',
  'vegetable oil': 'Vegetable oil (soybean)', 'olive oil': 'Olive oil', 'extra virgin olive oil': 'Olive oil', 'canola oil': 'Canola oil', 'coconut oil': 'Coconut oil', honey: 'Honey', 'maple syrup': 'Maple syrup', 'peanut butter': 'Peanut butter',
  'rolled oats': 'Rolled oats, dry', oats: 'Rolled oats, dry', walnuts: 'Walnuts', 'chopped walnuts': 'Walnuts', 'chopped pecans': 'Pecans', almonds: 'Almonds', 'sliced almonds': 'Almonds', 'almond flour': 'Almond flour', raisins: 'Raisins', bananas: 'Banana', 'ripe bananas, mashed': 'Banana', blueberries: 'Blueberries', apples: 'Apple, raw', 'lemon juice': 'Lemon juice', 'lemon zest': 'Lemon zest', lemon: 'Lemon', 'shredded coconut': 'Sweetened shredded coconut',
  'chicken breast': 'Chicken breast, raw, no skin', 'chicken breasts': 'Chicken breast, raw, no skin', 'boneless, skinless chicken breasts': 'Chicken breast, raw, no skin', 'chicken thighs': 'Chicken thigh, raw, no skin', 'ground beef': 'Ground beef, 80% lean, raw', 'ground pork': 'Ground pork, raw', bacon: 'Bacon, raw', salmon: 'Salmon, raw', shrimp: 'Shrimp, raw',
  onion: 'Onion, raw', 'yellow onion, diced': 'Onion, raw', 'cloves garlic': 'Garlic', 'cloves garlic, minced': 'Garlic', garlic: 'Garlic', carrots: 'Carrot, raw', celery: 'Celery', 'red bell pepper': 'Red bell pepper', tomatoes: 'Tomato, raw', potatoes: 'Potato, raw', mushrooms: 'Mushrooms, raw', spinach: 'Spinach, raw', 'green onions': 'Green onions', 'tomato paste': 'Tomato paste', '(14 oz) can diced tomatoes': 'Canned tomatoes',
  rice: 'White rice, dry', 'white rice': 'White rice, dry', 'brown rice': 'Brown rice, dry', pasta: 'Pasta, dry', spaghetti: 'Pasta, dry', 'cooked rice': 'White rice, cooked', 'chicken broth': 'Chicken broth', 'chicken stock': 'Chicken broth', 'soy sauce': 'Soy sauce', water: 'Water', 'warm water': 'Water',
  cinnamon: 'Cinnamon', 'ground cinnamon': 'Cinnamon', 'black pepper': 'Black pepper', pepper: 'Black pepper', cumin: 'Cumin', paprika: 'Paprika', nutmeg: 'Nutmeg', 'ground ginger': 'Ground ginger', 'fresh ginger': 'Fresh ginger', 'dried oregano': 'Dried oregano', 'fresh basil': 'Fresh basil', 'dried basil': 'Dried basil',
  'cheddar cheese, shredded': 'Cheddar cheese', 'shredded cheddar': 'Cheddar cheese', parmesan: 'Parmesan cheese', 'grated parmesan cheese': 'Parmesan cheese', mozzarella: 'Mozzarella cheese', 'shredded mozzarella cheese': 'Mozzarella cheese', 'greek yogurt': 'Greek yogurt, whole milk', 'sweetened condensed milk': 'Sweetened condensed milk',
  'black beans': 'Black beans, cooked', chickpeas: 'Chickpeas, canned, drained', mayonnaise: 'Mayonnaise', ketchup: 'Ketchup', 'graham crackers': 'Graham crackers', 'pumpkin puree': 'Pumpkin puree, canned',
};

test('everyday ingredient names find the plain food', () => {
  const wrong = Object.entries(EXPECTED).flatMap(([name, food]) => {
    const match = one(tidyIngredientName(name));
    return match?.sure && match.food.name === food ? [] : [`${name} → ${match?.food.name ?? 'nothing'}${match?.sure ? '' : ' (not sure)'}`];
  });
  assert.deepEqual(wrong, []);
});

test('two describing words before a comma stay with the name', () => {
  assert.equal(tidyIngredientName('boneless, skinless chicken breasts'), 'Boneless skinless chicken breasts');
  assert.equal(tidyIngredientName('butter, softened'), 'Butter');
});

test('a name we only guess is never marked sure', () => {
  for (const name of ['Kerrygold butter', 'Sugar snap peas', 'Coconut sugar', 'Garlic salt', 'Vegan butter', 'Peanut butter cups', 'Gluten-free flour', 'Oat milk creamer', 'Almond extract', 'Beyond burger']) {
    assert.notEqual(one(name)?.sure, true, name);
  }
  assert.equal(one('Kerrygold butter').food.name, 'Butter, salted');
  assert.equal(one('Zzyzx powder of nothing'), null);
  assert.equal(one(''), null);
});

test('the weight of one comes with names that say what one is', () => {
  assert.equal(one('Garlic cloves').one, 3);
  assert.equal(one('Butter stick').one, 113);
  assert.equal(one('Eggs').food.one, 50);
  assert.equal(one('Eggs').food.sizes['extra large'], 56);
});

test('search puts the plain food first and keeps missing values missing', () => {
  assert.equal(findFoods('butter')[0].name, 'Butter, salted');
  assert.equal(findFoods('turnip raw')[0].name, 'Turnips, raw');
  assert.ok(findFoods('chick').length > 0);
  assert.deepEqual(findFoods('   '), []);
  assert.ok(findFoods('cheese').length <= 12);
  const [sugar] = foodsById([169655]);
  assert.equal(sugar.per100.trans, null);
  assert.equal(sugar.added, 'all');
  assert.equal(foodsById([1]).length, 0);
});

test('added sugars: only real sweeteners count in full', () => {
  const added = (name) => one(name).food.added ?? 'none';
  for (const name of ['Sugar', 'Honey', 'Maple syrup', 'Brown sugar', 'Molasses', 'Corn syrup']) assert.equal(added(name), 'all', name);
  for (const name of ['Chocolate chips', 'Jam', 'Ketchup', 'Sweetened condensed milk']) assert.equal(added(name), 'some', name);
  for (const name of ['Milk', 'Banana', 'Flour', 'Cake flour', 'Oats', 'Butter', 'Cocoa powder', 'Raisins', 'Orange juice']) assert.equal(added(name), 'none', name);
});
