/**
 * A recipe used as an ingredient of other dishes: buttercream in a cake, six cookies in a gift box (website only).
 * To the phone app it is a Library item like any other. Here its price and size always follow the recipe, and labels, nutrition,
 * shopping lists and stock see what is inside it.
 * link: a row of web_made_ingredients { ingredient_id, recipe_id, makes_quantity, makes_unit, base_grams, base_makes }.
 * A Library item made from a recipe carries `made`: { recipeId, name, rows, missing, makes }.
 */
import { usedWeight } from './dish-rows.js';
import { convertQuantity, defaultUsedUnit, ingredientLineCost, unitFamily } from './food-cost.js';
import { packagingIngredients } from './full-cost.js';
import { nameKey } from './library-match.js';
import { parseQuantity } from './recipe-scale.js';

const tidy = (value, digits = 4) => Number(Number(value).toFixed(digits));

const lineCost = (row, buyPrice = String(row.ingredient.purchase_price ?? '')) => ingredientLineCost({
  buyPrice, buyQty: String(row.ingredient.purchase_quantity ?? ''), buyUnit: row.ingredient.purchase_unit,
  useQty: String(row.quantity ?? ''), useUnit: row.unit, wastePercent: String(row.ingredient.waste_percent ?? 0),
}).cost;

/** How much of one batch of its recipe a row uses: 0.5 for half. Null when the units don't fit. waste: what is thrown away counts too. */
function batchShare(row, waste) {
  const share = lineCost(row, '1');
  return share == null || waste ? share : share * (1 - Number(row.ingredient.waste_percent ?? 0) / 100);
}

/**
 * The rows with every recipe inside them replaced by its own ingredients, in the amounts this dish uses.
 * waste: for buying and stock, where trim counts. A recipe whose amount can't be worked out stays one row there; on a label its
 * ingredients are still named, with no amount, so an allergen is never lost.
 */
export function flatRows(rows, { waste = false } = {}) {
  return (rows ?? []).flatMap((row) => {
    const made = row.ingredient?.made;
    if (!made?.rows.length) return [row];
    const share = batchShare(row, waste);
    if (share == null && waste) return [row];
    return flatRows(made.rows, { waste }).map((part) => ({ ...part, id: `${row.id}/${part.id}`, quantity: tidy(Number(part.quantity) * (share ?? 0), 6), notes: null }));
  });
}

/** Does this recipe use the other one, directly or through a recipe inside it? */
export const usesRecipe = (rows, recipeId) => (rows ?? []).some(({ ingredient }) => ingredient?.made && (ingredient.made.recipeId === recipeId || usesRecipe(ingredient.made.rows, recipeId)));

/** One batch: { cost, missing: ingredients without a cost, grams: weight of what goes in, weighed: every ingredient's weight is known }. */
export function batchOf(rows) {
  const batch = { cost: 0, missing: 0, grams: 0, weighed: false };
  for (const row of rows) {
    const cost = row.ingredient ? lineCost(row) : null;
    if (cost == null || row.ingredient.made?.missing) batch.missing += 1;
    batch.cost += cost ?? 0;
  }
  const food = flatRows(rows).filter((row) => row.ingredient && packagingIngredients([row.ingredient.name]).length === 0);
  const weights = food.map((row) => usedWeight(row.ingredient.name, Number(row.quantity), row.unit));
  batch.grams = weights.reduce((sum, item) => sum + (item ? convertQuantity(Number(item.weight), item.unit, 'g') : 0), 0);
  batch.weighed = weights.length > 0 && weights.every(Boolean) && food.length === flatRows(rows).filter((row) => packagingIngredients([row.ingredient?.name ?? '']).length === 0).length;
  return batch;
}

/** Counted, or measured in the cups the recipe says it makes: then the yield of the recipe says how much a batch gives. */
const followsYield = (unit, makes) => ['count', 'loaf'].includes(unitFamily(unit)) || (makes?.unitName === 'cup' && unitFamily(unit) === 'volume');

/** What one batch gives now. A recipe that was doubled gives twice as much as when the amount was typed. */
function batchSize(link, { grams, makes }) {
  const [base, now] = followsYield(link.makes_unit, makes) ? [Number(link.base_makes), Number(makes?.quantity)] : [Number(link.base_grams), grams];
  const ratio = base > 0 && now > 0 ? now / base : 1;
  return Math.abs(ratio - 1) < 0.0005 ? Number(link.makes_quantity) : tidy(Number(link.makes_quantity) * ratio);
}

/**
 * Puts recipes inside recipes together. recipes: rows of `recipes` with their ingredients · makes: Map of recipe id → { quantity, unitName }.
 * Returns { recipes, live }: the recipes with `made` on every item that comes from one, and Map of ingredient id → its fields as the recipe is now.
 */
export function resolveRecipes(recipes, links, makes = new Map()) {
  const live = new Map();
  if (links.length === 0) return { recipes, live };
  const byId = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const linkOf = new Map(links.map((link) => [link.ingredient_id, link]));
  const done = new Map();
  const open = new Set();
  function item(link) {
    if (live.has(link.ingredient_id)) return live.get(link.ingredient_id);
    const source = byId.get(link.recipe_id);
    // A recipe can't contain itself. The form and the save refuse it; this keeps a page from hanging if one ever gets in
    if (!source || open.has(source.id)) return null;
    const rows = resolve(source).recipe_ingredients ?? [];
    const { cost, missing, grams } = batchOf(rows);
    const fields = {
      ...(cost > 0 ? { purchase_price: tidy(cost, 6) } : {}),
      purchase_quantity: batchSize(link, { grams, makes: makes.get(source.id) }),
      purchase_unit: link.makes_unit,
      made: { recipeId: source.id, name: source.name, rows, missing, makes: makes.get(source.id)?.quantity ?? null },
    };
    live.set(link.ingredient_id, fields);
    return fields;
  }
  function resolve(recipe) {
    if (done.has(recipe.id)) return done.get(recipe.id);
    open.add(recipe.id);
    const rows = (recipe.recipe_ingredients ?? []).map((row) => {
      const link = row.ingredient && linkOf.get(row.ingredient.id);
      const fields = link && item(link);
      return fields ? { ...row, ingredient: { ...row.ingredient, ...fields } } : row;
    });
    open.delete(recipe.id);
    const next = { ...recipe, recipe_ingredients: rows };
    done.set(recipe.id, next);
    return next;
  }
  const resolved = recipes.map(resolve);
  links.forEach(item);
  return { recipes: resolved, live };
}

/** Library items as stored that are no longer what their recipe costs or gives: [{ id, values }], for the phone app. */
export function outOfStep(items, live) {
  const out = new Map();
  for (const item of items) {
    const now = item && live.get(item.id);
    if (!now || now.made.missing || !(tidy(now.purchase_price ?? 0) > 0)) continue;
    const values = { purchase_price: tidy(now.purchase_price), purchase_quantity: now.purchase_quantity, purchase_unit: now.purchase_unit };
    if (Number(item.purchase_price) !== values.purchase_price || Number(item.purchase_quantity) !== values.purchase_quantity || item.purchase_unit !== values.purchase_unit) out.set(item.id, values);
  }
  return [...out].map(([id, values]) => ({ id, values }));
}

// ---- Picking a recipe in the dish form ----

const gramsIn = (grams, unitSystem) => (unitSystem === 'imperial' ? { quantity: String(tidy(convertQuantity(grams, 'g', 'oz'), 1)), unit: 'oz' } : { quantity: String(Math.round(grams)), unit: 'g' });

/** What one batch probably gives: the pieces or cups it makes, else the weight of its ingredients. Empty when that isn't known. */
function usualSize({ quantity, unitName }, batch, unitSystem) {
  if (unitName === 'cup' || unitName === 'dozen') return { quantity: String(quantity), unit: unitName };
  if (quantity > 1) return { quantity: String(quantity), unit: 'piece' };
  return batch.weighed && batch.grams >= 1 ? gramsIn(batch.grams, unitSystem) : { quantity: '', unit: unitSystem === 'imperial' ? 'oz' : 'g' };
}

/**
 * The person's recipes that can go into a dish, by name. dishes: from loadDishes · self: the dish being edited, which can't contain itself.
 * [{ id, name, itemId, cost, missing, size: { quantity, unit }, grams, weighed, makes, hasExtras, usedIn }]; itemId is null until it is used somewhere.
 */
export function recipeChoices(dishes, { self = null, unitSystem = 'metric' } = {}) {
  return dishes.filter((dish) => dish.id !== self && (dish.recipe_ingredients ?? []).length > 0 && !usesRecipe(dish.recipe_ingredients, self)).map((dish) => {
    const batch = batchOf(dish.recipe_ingredients);
    const { quantity, unitName } = dish.cost.main;
    const item = dish.asIngredient;
    return {
      id: dish.id, name: item?.name ?? dish.name, itemId: item?.id ?? null,
      cost: tidy(batch.cost, 6), missing: batch.missing, grams: batch.grams, weighed: batch.weighed, makes: { quantity, unitName },
      size: item ? { quantity: String(item.quantity), unit: item.unit } : usualSize({ quantity, unitName }, batch, unitSystem),
      hasExtras: Boolean(dish.cost.pricedInFull), usedIn: dish.usedIn?.length ?? 0,
    };
  }).sort((a, b) => a.name.localeCompare(b.name));
}

/** A picked recipe as a row of the dish form. The amount used is left for the person. */
export const recipeRow = (choice) => ({
  name: choice.name, buyPrice: String(choice.cost), buyQty: choice.size.quantity, buyUnit: choice.size.unit,
  useQty: '', useUnit: defaultUsedUnit(choice.size.unit), wastePercent: '', recipeId: choice.id,
});

/** Another unit for what one batch makes: the same amount when it converts, the ingredients' weight when that is known, else empty to type. */
export function changeSizeUnit(row, unit, choice) {
  const quantity = parseQuantity(row.buyQty);
  const same = quantity > 0 ? convertQuantity(quantity, row.buyUnit, unit) : null;
  if (same != null) return String(tidy(same, 3));
  if (unitFamily(unit) === 'weight' && choice?.weighed) return String(tidy(convertQuantity(choice.grams, 'g', unit), 2));
  if (['piece', 'each'].includes(unit) && choice?.makes.quantity > 1) return String(choice.makes.quantity);
  return '';
}

/** A name no other Library item has. A recipe never takes over an ingredient that happens to be called the same. */
export function freeName(name, taken) {
  const keys = new Set(taken.map(nameKey));
  for (let n = 1; ; n += 1) {
    const next = n === 1 ? name : `${name} (${n === 2 ? 'my recipe' : `my recipe ${n - 1}`})`;
    if (!keys.has(nameKey(next))) return next;
  }
}

// ---- Making a batch ----

/**
 * The recipes to make first, added up over the plan: [{ id, name, item, factor, usedFor: [names], rows }]. One that goes into another comes before it.
 * plan: [{ dish, factor }]. factor: how many times the recipe is made.
 */
export function innerRecipes(plan) {
  const found = new Map();
  function visit(rows, factor, parent) {
    for (const row of rows ?? []) {
      const made = row.ingredient?.made;
      const share = made?.rows.length ? batchShare(row, true) : null;
      if (!share) continue;
      const entry = found.get(made.recipeId) ?? { id: made.recipeId, name: row.ingredient.name, item: row.ingredient, factor: 0, usedFor: [], rows: made.rows };
      entry.factor += share * factor;
      if (!entry.usedFor.includes(parent)) entry.usedFor.push(parent);
      found.set(made.recipeId, entry);
      visit(made.rows, share * factor, row.ingredient.name);
    }
  }
  for (const { dish, factor } of plan) visit(dish.recipe_ingredients, factor, dish.name);
  const depth = (rows) => Math.max(0, ...rows.map((row) => (row.ingredient?.made ? 1 + depth(row.ingredient.made.rows) : 0)));
  return [...found.values()].sort((a, b) => depth(a.rows) - depth(b.rows));
}
