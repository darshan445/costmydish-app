/**
 * A recipe without prices, made for a label or nutrition facts (table web_light_recipes). It is shaped like a saved dish here,
 * so the label, nutrition and batch pages work on it as they do on a dish. It never has a cost.
 * rows: [{ id, name, amount, unit }] as typed · label: { label, madeOf, recipe_fingerprint, checked_at } · nutrition: { record, rows }.
 */
import { labelIngredients, labelStart, usesKey, weightOf } from './dish-label.js';
import { dishRow } from './dish-rows.js';
import { GRAMS } from './food-label.js';
import { nameKey, normalizeName } from './library-match.js';
import { choicesFromRows, linesFromRows, nutritionFingerprint, nutritionSource, readAmount } from './nutrition-recipe.js';
import { applyAmounts } from './try-amounts.js';

const list = (value) => (Array.isArray(value) ? value : []);
const object = (value) => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});

const newId = () => `i${Math.random().toString(36).slice(2, 10)}`;
export const emptyLightRow = (unit = 'g') => ({ id: newId(), name: '', amount: '', unit });

/** Rows to store: the ones with a name, each with an id that stays the same while the recipe is edited. */
export function tidyLightRows(rows) {
  const seen = new Set();
  return list(rows).filter((row) => normalizeName(row.name)).map((row) => {
    const id = /^i[a-z0-9]{1,12}$/.test(row.id) && !seen.has(row.id) ? row.id : newId();
    seen.add(id);
    return { id, name: normalizeName(row.name).slice(0, 120), amount: String(row.amount).trim(), unit: row.unit };
  });
}

/** What still has to be filled in before the recipe can be used, or null. */
export function lightProblem({ name, rows }) {
  if (!name.trim()) return 'Give it a name.';
  const named = rows.filter((row) => row.name.trim());
  if (!named.length) return 'Add at least one ingredient.';
  const without = named.find((row) => !readAmount(row.amount));
  if (without) return `Add how much ${without.name.trim()} you use.`;
  if (rows.some((row) => !row.name.trim() && String(row.amount).trim())) return 'One amount has no ingredient name.';
  return null;
}

/** The recipe in the shape of a dish from lib/dashboard-data.js. The same ingredient on two rows is one ingredient. */
export function lightDish(recipe) {
  const first = new Map();
  const { lines } = linesFromRows(list(recipe.rows));
  return {
    id: recipe.id,
    name: recipe.name,
    light: true,
    recipe_ingredients: lines.map((line) => {
      if (!first.has(line.key)) first.set(line.key, { id: line.id, name: line.name });
      return { id: line.id, quantity: line.qty, unit: line.unit, ingredient: first.get(line.key) };
    }),
    extras: null,
    cost: { lines: [], missing: lines.length, totalCost: 0, formats: [], main: { quantity: null, unitName: 'serving', unitLabel: null, price: null, suggestedPrice: null } },
  };
}

/** The recipe's rows with amounts tried on the nutrition page (lib/try-amounts.js). */
export function lightWithAmounts(recipe, changes) {
  const uses = new Map(lightDish(recipe).recipe_ingredients.map((row) => [row.id, { id: row.ingredient.id, unit: row.unit, qty: row.quantity }]));
  return applyAmounts(list(recipe.rows), changes, (row) => uses.get(row.id) ?? {}, (row, amount) => ({ ...row, amount }));
}

/** The Add a dish form filled with this recipe. Prices are left for the person. */
export function lightToForm(recipe, options) {
  const servings = Number(object(object(recipe.nutrition).record).servings) || '';
  const { lines } = linesFromRows(list(recipe.rows));
  return { name: recipe.name, yieldQty: String(servings), yieldUnit: 'serving', targetPercent: '', sellingPrice: '', ingredients: lines.map((line) => dishRow(line, options)) };
}

// ---- Moving the label and nutrition to the dish it became ----

const grams = (weight) => Number(weight.weight) * GRAMS[weight.unit];
function sameAmount(a, b) {
  if (usesKey(a.uses) === usesKey(b.uses)) return true;
  const [before, now] = [weightOf(a), weightOf(b)];
  return Boolean(before && now) && Math.abs(grams(before) - grams(now)) <= grams(before) * 0.005;
}

/** pairs: [{ from, to, same }] by ingredient name · complete: nothing was added, left out or changed in amount. */
function pairUp(recipe, dish) {
  const from = labelIngredients(lightDish(recipe));
  const to = labelIngredients(dish);
  const pairs = to.flatMap((item) => {
    const match = from.find((other) => nameKey(other.name) === nameKey(item.name));
    return match ? [{ from: match, to: item, same: sameAmount(match, item) }] : [];
  });
  return { pairs, complete: pairs.length === from.length && pairs.length === to.length && pairs.every((pair) => pair.same) };
}

/** Are these the same recipe? A dish made of other things must not get this label. */
export function sharesIngredients(recipe, dish) {
  const { pairs } = pairUp(recipe, dish);
  return pairs.length > 0 && pairs.length >= labelIngredients(lightDish(recipe)).length / 2;
}

/**
 * The label form's values for the dish, taken over from the recipe, or null when it has no label.
 * It only stays checked when the ingredients, their amounts and what they are made of are the same.
 * madeOf, settings: what the account has for the dish's ingredients.
 */
export function carriedLabel(recipe, dish, { madeOf = {}, settings = null } = {}) {
  if (!recipe.label) return null;
  const { pairs, complete } = pairUp(recipe, dish);
  const before = labelStart(lightDish(recipe), { record: recipe.label, madeOf: object(recipe.label.madeOf) }).values;
  const now = labelStart(dish, { madeOf, settings }).values;
  let same = complete;
  const off = new Set();
  const rows = [...now.rows, ...now.off].map((row) => {
    const pair = pairs.find((item) => item.to.id === row.ingredientId);
    const old = pair && [...before.rows, ...before.off].find((item) => item.ingredientId === pair.from.id);
    if (!old) { if (now.off.includes(row)) off.add(row.id); return row; }
    if (before.off.includes(old)) off.add(row.id);
    if (row.sub.trim() && row.sub.trim() !== old.sub.trim()) same = false;
    return {
      ...row,
      name: old.name === pair.from.name ? row.name : old.name,
      sub: row.sub.trim() ? row.sub : old.sub,
      ...(pair.same && old.weight.trim() ? { weight: old.weight, unit: old.unit, estimated: old.estimated } : {}),
    };
  });
  return {
    ...before,
    name: before.name === recipe.name ? now.name : before.name,
    rows: [...rows.filter((row) => !off.has(row.id)), ...before.rows.filter((row) => !row.ingredientId)],
    off: rows.filter((row) => off.has(row.id)),
    // An allergen unticked for another recipe could hide one that is in this one
    overrides: same ? before.overrides : Object.fromEntries(Object.entries(before.overrides).filter(([, on]) => on)),
    confirmed: before.confirmed && same,
    business: now.business, shared: now.shared, homeKitchen: now.homeKitchen, homeState: now.homeState, statement: now.statement,
  };
}

const choiceText = (row) => JSON.stringify(choicesFromRows([{ ...row, ingredient_id: 'x' }]));

/**
 * What to store for the dish: { rows: { ingredient id: row }, next: recipe_nutrition columns }, or null without nutrition.
 * have: ingredient_nutrition rows the account already has. They stand, because other dishes use them.
 */
export function carriedNutrition(recipe, dish, have = []) {
  const { record, rows = [] } = object(recipe.nutrition);
  if (!record) return null;
  const { pairs, complete } = pairUp(recipe, dish);
  const idOf = (id) => pairs.find((pair) => pair.from.id === id)?.to.id;
  const known = new Map(have.map((row) => [row.ingredient_id, row]));
  let same = complete;
  const added = {};
  for (const { ingredient_id: old, ...row } of list(rows)) {
    const id = idOf(old);
    if (!id) continue;
    if (!known.has(id)) added[id] = row;
    else if (choiceText(known.get(id)) !== choiceText(row)) same = false;
  }
  const source = nutritionSource(dish, choicesFromRows([...have, ...Object.entries(added).map(([id, row]) => ({ ingredient_id: id, ...row }))]));
  const typed = Number(record.servings) || null;
  const servings = typed === source.makes ? null : typed;
  const finished = record.finished_grams == null ? null : Number(record.finished_grams);
  const checked = Boolean(record.checked_at && typed && same && record.recipe_fingerprint === nutritionFingerprint(nutritionSource(lightDish(recipe), choicesFromRows(rows)), { servings: typed, finished }));
  const { facts, source: ignored, ...label } = object(record.label);
  const ids = (values) => list(values).map(idOf).filter(Boolean);
  return {
    rows: added,
    next: {
      servings,
      finished_grams: finished,
      label: { ...label, off: ids(label.off), on: ids(label.on), source, ...(checked && facts ? { facts } : {}) },
      recipe_fingerprint: checked ? nutritionFingerprint(source, { servings, finished }) : null,
      checked_at: checked ? record.checked_at : null,
      label_made_at: record.label_made_at ?? null,
    },
  };
}
