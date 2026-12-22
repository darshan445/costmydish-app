// Example recipe of the public nutrition tools, with its foods looked up on the server so the page shows real numbers at once.
import { nameKey } from '../library-match.js';
import { linesFromText } from '../nutrition-recipe.js';
import { matchNames } from './foods.js';

export function knownFoods(text) {
  const names = [...new Set(linesFromText(text).lines.map((line) => nameKey(line.name)))];
  const found = matchNames(names);
  return {
    foods: Object.fromEntries(found.filter(Boolean).map(({ food }) => [food.id, food])),
    matches: Object.fromEntries(names.map((name, index) => [name, found[index] && { id: found[index].food.id, sure: found[index].sure, one: found[index].one }])),
  };
}

export const COOKIES = {
  name: 'Chocolate chip cookies',
  servings: '24',
  text: `2 1/4 cups all-purpose flour
1 tsp baking soda
1/2 tsp salt
1 cup unsalted butter, softened
3/4 cup granulated sugar
3/4 cup brown sugar
2 large eggs
2 tsp vanilla extract
2 cups chocolate chips`,
};
