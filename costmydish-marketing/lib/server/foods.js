// The USDA food list. Import from server code only (API routes): the file is over 1 MB.
import data from './usda-foods.json' with { type: 'json' };
import { buildFoodIndex, foodForBrowser, matchFood, searchFoods } from '../food-match.js';

let index;
const foods = () => { index ??= buildFoodIndex(data); return index; };
const show = (food) => foodForBrowser(food, data.nutrients);

export const findFoods = (text) => searchFoods(foods(), text).map(show);
export const foodsById = (ids) => ids.map((id) => foods().byId.get(id)).filter(Boolean).map(show);
/** One entry per name, in order: { food, sure, one } or null. */
export const matchNames = (names) => names.map((name) => {
  const match = matchFood(foods(), name);
  return match && { food: show(match.food), sure: match.sure, ...(match.one && { one: match.one }) };
});
