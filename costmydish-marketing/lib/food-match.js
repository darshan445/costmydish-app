/**
 * Finds the USDA food an ingredient name means. Runs on the server (lib/server/foods.js): the food list is too big for the browser.
 * Only a name from the tested everyday list, or a food's own name, is `sure`. Everything else is a suggestion the person has to accept.
 */
import { plainName, wholeName } from './dish-rows.js';

/** The food as the browser gets it. */
export function foodForBrowser(food, nutrients) {
  return {
    id: food.i,
    name: food.n,
    text: food.t,
    per100: Object.fromEntries(nutrients.map((key, index) => [key, food.v[index]])),
    ...(food.cup && { cup: food.cup[0] }),
    ...(food.one && { one: food.one }),
    ...(food.s && { sizes: food.s }),
    ...(food.a && { added: food.a }),
    // Plants hold next to no cholesterol or vitamin D, and their fat next to no trans fat (see missingLimit in nutrition.js)
    ...(PLANT_CATEGORIES.has(food.c) || (food.c === 4 && /^oil,|shortening/i.test(food.t)) || /^(?:cereals, )?oats\b/i.test(food.t) || (food.c === 19 && !/milk|cream|caramel|toffee/i.test(food.t)) ? { plant: true } : {}),
  };
}
const PLANT_CATEGORIES = new Set([2, 9, 11, 12, 16, 20]);

const SMALL_WORDS = new Set(['and', 'or', 'with', 'of', 'the', 'a', 'in', 'for', 'your', 'favorite', 'favourite', 'good', 'quality', 'plain', 'raw']);

export function buildFoodIndex(data) {
  const byId = new Map(data.foods.map((food) => [food.i, food]));
  const whole = new Map();
  const plain = new Map();
  const add = (map, key, entry) => { if (key && !map.has(key)) map.set(key, entry); };
  const usual = data.foods.filter((food) => food.k);
  const names = usual.map((food) => [food, [food.n, ...food.k].map((text) => {
    const [name, grams] = text.split('=');
    return { name, one: Number(grams) || null };
  })]);
  for (const [food, list] of names) for (const { name, one } of list) add(whole, wholeName(name), { food, one });
  // "Cinnamon" and "ground cinnamon" both stand in the list; a name that only matches after dropping words comes second
  for (const [food, list] of names) for (const { name, one } of list) add(plain, plainName(name), { food, one });
  for (const food of data.foods) if (!food.k) for (const name of [food.n, food.t]) add(whole, wholeName(name), { food, one: null });

  const searchable = data.foods.map((food) => {
    const title = wholeName(food.n).split(' ');
    return { food, title, words: new Set([...title, ...wholeName(food.t).split(' '), ...(food.k ?? []).flatMap((name) => wholeName(name.split('=')[0]).split(' '))]) };
  });
  return { byId, whole, plain, searchable, nutrients: data.nutrients };
}

function score(entry, tokens) {
  let points = 0;
  for (const token of tokens) {
    if (entry.words.has(token)) points += 10;
    else if (token.length >= 3 && [...entry.words].some((word) => word.startsWith(token))) points += 6;
    else return 0;
    const at = entry.title.indexOf(token);
    if (at === 0) points += 6;
    else if (at > 0) points += 2;
  }
  if (entry.food.k) points += 12;
  if (/\braw\b|\bdry\b/i.test(entry.food.t)) points += 2;
  return points - Math.min(8, entry.food.t.length / 14);
}

/** Up to `limit` foods for typed words, best first. */
export function searchFoods(index, text, limit = 12) {
  const exact = index.whole.get(wholeName(text)) ?? index.plain.get(plainName(text));
  const tokens = [...new Set(wholeName(text).split(' '))].filter((token) => token && !SMALL_WORDS.has(token)).slice(0, 8);
  if (tokens.length === 0) return exact ? [exact.food] : [];
  const found = index.searchable.map((entry) => [score(entry, tokens), entry.food]).filter(([points]) => points > 0)
    .sort((a, b) => b[0] - a[0] || a[1].n.length - b[1].n.length).map(([, food]) => food);
  return [...new Set([...(exact ? [exact.food] : []), ...found])].slice(0, limit);
}

/** { food, sure, one } or null. `one` is the weight of one when the name says it ("garlic cloves": 3 g each). */
export function matchFood(index, name) {
  const exact = index.whole.get(wholeName(name)) ?? index.plain.get(plainName(name));
  if (exact) return { ...exact, sure: true };
  const tokens = plainName(name).split(' ').filter(Boolean);
  // "Kerrygold butter" is a butter, but only the person knows
  for (let start = 1; start < tokens.length; start += 1) {
    const ending = index.plain.get(tokens.slice(start).join(' '));
    if (ending) return { ...ending, sure: false };
  }
  const [food] = searchFoods(index, plainName(name), 1);
  return food ? { food, one: null, sure: false } : null;
}
