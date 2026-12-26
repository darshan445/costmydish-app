/**
 * The category of a recipe: her own when she picked one, else worked out from the name, so a list of 40 recipes is sorted without any work.
 * Every recipe saved on the website is 'main_course' for the phone app, so that one says nothing here.
 */
import { costOfOne } from './full-cost.js';

export const CATEGORY_MAX = 40;

const words = (list) => new RegExp(`(?<![a-z])(?:${list})(?![a-z])`, 'i');
// The first that fits wins: "Vanilla cupcakes with buttercream" are cupcakes, "Coffee cake" is a cake
const BY_NAME = [
  ['Meals', words('(?:crab|fish|rice|potato) cakes?|(?:spring|egg|summer|sushi|lobster) rolls?')],
  ['Cupcakes & muffins', words('cup ?cakes?|muffins?')],
  ['Cookies', words('cookies?|shortbreads?|biscotti|macarons?|macaroons?|snickerdoodles?|gingersnaps?|oreos?')],
  ['Brownies & bars', words('brownies?|blondies?|bars?')],
  ['Breakfast', words('pancakes?|waffles?|granola|oatmeal|omelet(?:te)?s?|french toast')],
  ['Cakes', words('(?:cheese|short|layer)?cakes?|cake ?pops?|tres leches')],
  ['Pies & tarts', words('pies?|tarts?|cobblers?|galettes?|quiches?')],
  ['Breads & rolls', words('[a-z]*breads?|rolls?|loaf|loaves|bagels?|buns?|focaccia|baguettes?|croissants?|scones?|sourdough|brioche|challah|donuts?|doughnuts?')],
  ['Frostings & fillings', words('butter ?creams?|frostings?|icings?|ganache|fillings?|curd|glaze')],
  ['Drinks', words('lattes?|coffees?|teas?|lemonades?|smoothies?|juices?|espressos?|cocktails?|mochas?|cappuccinos?|milkshakes?|chai|hot chocolate')],
  ['Candy & chocolate', words('fudge|truffles?|caramels?|toffees?|brittle|candy|candies|marshmallows?|chocolates|pralines?')],
  ['Sauces & jams', words('sauces?|jams?|jelly|jellies|salsas?|dips?|dressings?|syrups?|chutneys?|pickles?|pesto|hummus|preserves|marinades?|gravy')],
  ['Meals', words('soups?|stews?|chili|salads?|burgers?|pizzas?|pastas?|spaghetti|lasagn[ae]|tacos?|burritos?|sandwich(?:es)?|wraps?|curry|curries|rice|noodles?|chicken|beef|pork|steaks?|salmon|shrimps?|wings?|fries|bowls?|casseroles?|meatballs?|risotto')],
];
const BY_APP = {
  beverage: 'Drinks', dessert: 'Desserts', bakery: 'Baked goods', bread: 'Breads & rolls', breakfast: 'Breakfast', sauce_condiment: 'Sauces & jams', snack: 'Snacks',
  appetizer: 'Meals', salad: 'Meals', soup: 'Meals', pasta: 'Meals', pizza: 'Meals', sandwich: 'Meals', side: 'Meals',
};
export const OTHER = 'Other';
/** What the picker offers, next to the ones she already uses. */
export const COMMON_CATEGORIES = [...new Set(BY_NAME.map(([name]) => name))].filter((name) => name !== 'Meals').concat('Desserts', 'Snacks', 'Meals');

export const guessCategory = ({ name, category }) => BY_NAME.find(([, pattern]) => pattern.test(name ?? ''))?.[0] ?? BY_APP[category] ?? OTHER;
/** dish: from loadDishes or loadDish, ownCategory being what she picked. */
export const categoryOf = (dish) => dish.ownCategory || guessCategory(dish);

/** What she typed as a category, or null when it is empty. The same word in other capitals is the category she has. */
export function readCategory(text, known = []) {
  const typed = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, CATEGORY_MAX);
  return typed ? [...known, ...COMMON_CATEGORIES].find((name) => name.toLowerCase() === typed.toLowerCase()) ?? typed : null;
}

/** [[name, count]] of the categories in use, by name, with Other last. */
export function categoryCounts(dishes) {
  const counts = new Map();
  for (const dish of dishes) counts.set(categoryOf(dish), (counts.get(categoryOf(dish)) ?? 0) + 1);
  return [...counts].sort(([a], [b]) => Number(a === OTHER) - Number(b === OTHER) || a.localeCompare(b));
}

// ---- Order of the recipe list ----

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
/** Share of the price that is left on the size that earns least, or null without a price or with a cost missing. */
export function leastProfit({ cost }) {
  if (cost.missing) return null;
  const shares = cost.formats.filter((format) => format.price > 0).map((format) => (format.price - costOfOne(format)) / format.price);
  return shares.length ? Math.min(...shares) : null;
}
const foodCost = ({ cost }) => (cost.missing ? null : cost.main.foodCostPercent);
/** Recipes without the number go last, whatever the direction. */
const byNumber = (read, sign) => (a, b) => {
  const [x, y] = [read(a), read(b)];
  return Number(x == null) - Number(y == null) || (x == null ? 0 : (x - y) * sign) || byName(a, b);
};
const newest = (field) => (a, b) => String(b[field] ?? '').localeCompare(String(a[field] ?? '')) || byName(a, b);
export const RECIPE_SORTS = [
  ['newest', 'Newest first', newest('created_at')],
  ['name', 'A to Z', byName],
  ['profit', 'Lowest profit first', byNumber(leastProfit, 1)],
  ['food', 'Highest food cost first', byNumber(foodCost, -1)],
  ['changed', 'Last changed first', newest('updated_at')],
];
export const sortRecipes = (dishes, key) => [...dishes].sort((RECIPE_SORTS.find(([id]) => id === key) ?? RECIPE_SORTS[0])[2]);
