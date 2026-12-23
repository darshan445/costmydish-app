// Example recipe of the public nutrition tools, with its foods looked up on the server so the page shows real numbers at once.
import { nameKey } from '../library-match.js';
import { matchNames } from './foods.js';

/** rows: [{ name }] */
export function knownFoods(rows) {
  const names = [...new Set(rows.map((row) => nameKey(row.name)))];
  const found = matchNames(names);
  return {
    foods: Object.fromEntries(found.filter(Boolean).map(({ food }) => [food.id, food])),
    matches: Object.fromEntries(names.map((name, index) => [name, found[index] && { id: found[index].food.id, sure: found[index].sure, one: found[index].one }])),
  };
}

export const COOKIES = {
  name: 'Chocolate chip cookies',
  servings: '24',
  rows: [
    ['All-purpose flour', '2 1/4', 'cup'], ['Baking soda', '1', 'tsp'], ['Salt', '1/2', 'tsp'], ['Unsalted butter', '1', 'cup'],
    ['Granulated sugar', '3/4', 'cup'], ['Brown sugar', '3/4', 'cup'], ['Eggs', '2', 'each'], ['Vanilla extract', '2', 'tsp'], ['Chocolate chips', '2', 'cup'],
  ].map(([name, amount, unit], index) => ({ id: `example-${index}`, name, amount, unit })),
};
