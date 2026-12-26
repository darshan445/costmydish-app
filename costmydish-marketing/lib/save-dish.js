'use client';

// Saves a dish for the signed-in user exactly like the CostMyDish app's Calculate screen
// (app/recipe/create.jsx + stores/recipeStore.js): new ingredients go into the Library first,
// then the save_recipe RPC writes the dish, its ingredient lines and how it is sold.

import { parseDecimal, parsePositive, SELLING_UNITS } from '@/lib/food-cost';
import { savedRow, typedNote } from '@/lib/dish-rows';
import { saveMadeIngredient } from '@/lib/dashboard-data';
import { nameKey, normalizeName } from '@/lib/library-match';
import { freeName } from '@/lib/made-recipes';
import { sizeFormats } from '@/lib/sizes';
import { UPGRADE_HINT, overIngredientLimit, planLimits, planOf, recipesFull } from '@/lib/plans';
import { getSupabase } from '@/lib/supabase';

const DEFAULT_CATEGORY = 'main_course';
const DEFAULT_DISH_NAME = 'Untitled dish';

export class DishSaveError extends Error {
  /** code: 'not_signed_in' | 'dish_limit' | 'ingredient_limit' | 'invalid' | 'failed' */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

// ---- Selling format name: same as the app's utils/sellingFormat.js ----

const INVARIANT_WORDS = new Set(['dozen', 'each', 'other']);

function pluralWord(word) {
  if (INVARIANT_WORDS.has(word.toLowerCase())) return word;
  if (/(s|x|z|ch|sh)$/i.test(word)) return `${word}es`;
  if (/[^aeiou]y$/i.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
}

function pluralizeUnitWord(word, qty) {
  const w = String(word ?? '').trim();
  if (!w || parseFloat(qty) === 1) return w;
  return w.replace(/(\S+)$/, pluralWord);
}

/** e.g. "24 pieces (Chocolate chip cookies)", "1 whole dish (Banana bread)" */
export function sellingFormatName(sellingUnit, qty, dishName) {
  const label = SELLING_UNITS.find(([value]) => value === sellingUnit)?.[1] ?? sellingUnit;
  const lower = String(label ?? '').trim().toLowerCase() || 'unit';
  const word = lower === 'whole' ? 'whole dish' : lower;
  const q = parseFloat(qty) || 1;
  const base = `${q} ${pluralizeUnitWord(word, q)}`;
  const dish = normalizeName(dishName);
  if (!dish) return base;
  const short = dish.length > 48 ? `${dish.slice(0, 45).trimEnd()}…` : dish;
  return `${base} (${short})`;
}

// ---- Library matching ----

function sameLibraryItem(existing, row) {
  return (
    Number(existing.purchase_price) === row.purchasePrice
    && Number(existing.purchase_quantity) === row.purchaseQuantity
    && existing.purchase_unit === row.purchaseUnit
    && Number(existing.waste_percent ?? 0) === row.wastePercent
  );
}

function toLibraryRow(typed) {
  // Cups of something bought by weight are saved in grams, so the phone app can cost them too. The cups stay in the row's notes
  const ingredient = savedRow(typed) ?? { ...typed, useQty: '' };
  return {
    key: typed.recipeId ? `recipe:${typed.recipeId}` : nameKey(ingredient.name),
    ...(typed.recipeId ? { recipeId: typed.recipeId, grams: typed.batchGrams, makes: typed.batchMakes } : {}),
    name: normalizeName(ingredient.name),
    purchasePrice: parsePositive(ingredient.buyPrice),
    purchaseQuantity: parsePositive(ingredient.buyQty),
    purchaseUnit: ingredient.buyUnit,
    wastePercent: parseDecimal(ingredient.wastePercent) || 0,
    useQuantity: parsePositive(ingredient.useQty),
    useUnit: ingredient.useUnit,
    typed: typedNote(typed),
  };
}

async function requireUserId(supabase) {
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user?.id;
  if (!userId) throw new DishSaveError('not_signed_in', 'Please sign in to save this recipe.');
  return userId;
}

/** unpricedId: the recipe without prices that becomes this dish, so it doesn't count twice. */
async function loadAccountState(supabase, userId, unpricedId = null) {
  const unpriced = supabase.from('web_light_recipes').select('id', { count: 'exact', head: true }).is('dish_id', null);
  const [profile, dishes, library, made, others] = await Promise.all([
    supabase.from('profiles').select('subscription_tier, subscription_product_id').eq('id', userId).maybeSingle(),
    supabase.from('recipes').select('id', { count: 'exact', head: true }).eq('is_archived', false),
    supabase
      .from('ingredients')
      .select('id, name, purchase_price, purchase_quantity, purchase_unit, waste_percent')
      .eq('is_archived', false),
    supabase.from('web_made_ingredients').select('ingredient_id, recipe_id'),
    unpricedId ? unpriced.neq('id', unpricedId) : unpriced,
  ]);
  const failed = [profile, dishes, library, made].find((result) => result.error);
  if (failed) throw new DishSaveError('failed', 'Could not reach your account. Please try again.');
  return {
    tier: planOf(profile.data),
    counts: { dishes: dishes.count ?? 0, unpriced: others.count ?? 0 },
    library: library.data ?? [],
    links: made.data ?? [],
  };
}

/** The Library item a row stands for: the one made from its recipe, else the one with its name. */
function existingItem(row, { library, links }) {
  if (!row.recipeId) return library.find((item) => nameKey(item.name) === row.key);
  const link = links.find((item) => item.recipe_id === row.recipeId);
  return link && library.find((item) => item.id === link.ingredient_id);
}

/** A dish can't contain itself, not even through another recipe: its cost would never end. */
async function assertNoLoop(supabase, recipeId, rows, links) {
  const made = new Map(links.map((link) => [link.ingredient_id, link.recipe_id]));
  if (made.size === 0) return;
  const { data, error } = await supabase.from('recipe_ingredients').select('recipe_id, ingredient_id').in('ingredient_id', [...made.keys()]);
  if (error) throw new DishSaveError('failed', 'Could not reach your account. Please try again.');
  const reaches = (id, seen = new Set()) => id === recipeId || (!seen.has(id) && Boolean(seen.add(id)) && data.some((row) => row.recipe_id === id && reaches(made.get(row.ingredient_id), seen)));
  const loop = rows.find((row) => reaches(row.recipeId ?? made.get(row.itemId)));
  if (loop) throw new DishSaveError('invalid', `“${loop.name}” is made with this recipe, so it can’t be an ingredient of it.`);
}

/**
 * Compares the dish's ingredients with the user's Library before saving.
 * Returns { currency, matches: [{ name, libraryId, samePrice }], newCount } so the UI can ask
 * whether to keep the Library price or update it when they differ.
 */
export async function previewDishSave(dish, { recipeId = null, unpricedId = null } = {}) {
  const supabase = getSupabase();
  const userId = await requireUserId(supabase);
  const [{ tier, counts, library, links }, settings] = await Promise.all([
    loadAccountState(supabase, userId, unpricedId),
    supabase.from('user_settings').select('currency').eq('user_id', userId).maybeSingle(),
  ]);
  const recipes = new Set(links.map((link) => link.ingredient_id));
  const seen = new Set();
  const matches = [];
  let newCount = 0;
  for (const ingredient of dish.ingredients.map(toLibraryRow)) {
    if (seen.has(ingredient.key)) continue;
    seen.add(ingredient.key);
    const existing = existingItem(ingredient, { library, links });
    // The price of the person's own recipe is never asked about: it is what its ingredients cost
    if (existing) matches.push({ name: existing.name, libraryId: existing.id, samePrice: recipes.has(existing.id) || sameLibraryItem(existing, ingredient) });
    else newCount += 1;
  }
  return {
    tier,
    currency: settings.data?.currency ?? null,
    libraryCount: library.length,
    matches,
    newCount,
    dishLimitReached: !recipeId && recipesFull(tier, counts),
    ingredientLimitReached: overIngredientLimit({ tier, libraryCount: library.length, newCount, editing: Boolean(recipeId) }),
  };
}

function validateDish(dish) {
  if (!Array.isArray(dish.ingredients) || dish.ingredients.length === 0) {
    throw new DishSaveError('invalid', 'Add at least one ingredient before saving.');
  }
  const rows = dish.ingredients.map(toLibraryRow);
  const incomplete = rows.some(
    (row) => !row.name || !row.purchasePrice || !row.purchaseQuantity || !row.purchaseUnit || !row.useQuantity || !row.useUnit
      || row.wastePercent < 0 || row.wastePercent >= 100,
  );
  if (incomplete) throw new DishSaveError('invalid', 'Fix the highlighted ingredient fields before saving.');
  const firstByKey = new Map();
  for (const row of rows) {
    const first = firstByKey.get(row.key);
    if (!first) firstByKey.set(row.key, row);
    else if (first.purchasePrice !== row.purchasePrice || first.purchaseQuantity !== row.purchaseQuantity
      || first.purchaseUnit !== row.purchaseUnit || first.wastePercent !== row.wastePercent) {
      throw new DishSaveError('invalid', `“${row.name}” is in this recipe twice with different prices. Use one price for both.`);
    }
  }
  if (!SELLING_UNITS.some(([value]) => value === dish.yieldUnit)) {
    throw new DishSaveError('invalid', 'Choose how you sell this recipe.');
  }
  return rows;
}

/**
 * Saves the dish to the signed-in user's account.
 *
 * dish: {
 *   name, yieldQty, yieldUnit (selling unit, e.g. 'piece'), targetPercent,
 *   sellingPrice (optional: without one the dish has no price),
 *   extras.sizes: the other sizes it is sold in (lib/sizes.js), saved as selling formats. Without extras the extraFormats are kept
 *   ingredients: [{ name, buyPrice, buyQty, buyUnit, wastePercent, useQty, useUnit }]
 *     one of the person's own recipes also has recipeId, batchGrams and batchMakes (see lib/made-recipes.js)
 * }
 * updateLibrary: Library ingredient ids whose price should be replaced with the dish's price;
 *   other name matches reuse the Library item as it is.
 * recipeId: update this dish instead of creating one (its category and description stay).
 * unpricedId: the recipe without prices this one was made from.
 * extraFormats: the dish's other selling formats to keep when updating,
 *   [{ unitName, unitQuantity, sellingPrice }]; they are renamed for the dish name like the app does.
 *
 * Returns { recipeId, userId }. Throws DishSaveError with a user-friendly message.
 */
export async function saveDish(dish, { updateLibrary = [], recipeId = null, extraFormats = [], unpricedId = null } = {}) {
  const rows = validateDish(dish);
  const supabase = getSupabase();
  const userId = await requireUserId(supabase);
  const { tier, counts, library, links } = await loadAccountState(supabase, userId, unpricedId);
  if (recipeId) await assertNoLoop(supabase, recipeId, rows.map((row) => ({ ...row, itemId: existingItem(row, { library, links })?.id })), links);
  const plan = planLimits(tier);

  if (!recipeId && recipesFull(tier, counts)) {
    throw new DishSaveError('dish_limit', `The ${plan.name} plan includes ${plan.dishes} recipes. ${UPGRADE_HINT}`);
  }

  const madeIds = new Set(links.map((link) => link.ingredient_id));
  const idByKey = new Map();
  const toCreate = [];
  const toUpdate = [];
  // The person's own recipes: the Library item is made on the first use, and changed when a batch makes something else now
  const toMake = new Map();
  for (const row of rows) {
    if (idByKey.has(row.key) || toMake.has(row.key) || toCreate.some((item) => nameKey(item.name) === row.key)) continue;
    const existing = existingItem(row, { library, links });
    if (row.recipeId) {
      if (existing) idByKey.set(row.key, existing.id);
      if (!existing || Number(existing.purchase_quantity) !== row.purchaseQuantity || existing.purchase_unit !== row.purchaseUnit) toMake.set(row.key, { row, existing });
    } else if (existing && madeIds.has(existing.id)) {
      idByKey.set(row.key, existing.id);
    } else if (existing) {
      idByKey.set(row.key, existing.id);
      if (updateLibrary.includes(existing.id) && !sameLibraryItem(existing, row)) toUpdate.push({ id: existing.id, row });
    } else {
      toCreate.push({
        user_id: userId,
        category_id: null,
        name: row.name,
        purchase_price: row.purchasePrice,
        purchase_quantity: row.purchaseQuantity,
        purchase_unit: row.purchaseUnit,
        waste_percent: row.wastePercent,
        notes: null,
      });
    }
  }

  if (overIngredientLimit({ tier, libraryCount: library.length, newCount: toCreate.length + [...toMake.values()].filter(({ existing }) => !existing).length, editing: Boolean(recipeId) })) {
    throw new DishSaveError(
      'ingredient_limit',
      `The ${plan.name} plan includes ${plan.ingredients} ingredients. ${UPGRADE_HINT}`,
    );
  }

  try {
    if (toCreate.length > 0) {
      const { data, error } = await supabase.from('ingredients').insert(toCreate).select('id, name');
      if (error) throw error;
      for (const item of data) idByKey.set(nameKey(item.name), item.id);
    }

    for (const { id, row } of toUpdate) {
      const { error } = await supabase
        .from('ingredients')
        .update({
          purchase_price: row.purchasePrice,
          purchase_quantity: row.purchaseQuantity,
          purchase_unit: row.purchaseUnit,
          waste_percent: row.wastePercent,
        })
        .eq('id', id);
      if (error) throw error;
    }

    const names = [...library, ...toCreate].map((item) => item.name);
    for (const [key, { row, existing }] of toMake) {
      const name = existing?.name ?? freeName(row.name, names);
      names.push(name);
      idByKey.set(key, await saveMadeIngredient({ recipeId: row.recipeId, name, cost: row.purchasePrice, quantity: row.purchaseQuantity, unit: row.purchaseUnit, grams: row.grams, makes: row.makes }));
    }

    const { data: units, error: unitsError } = await supabase.from('selling_units').select('id, name');
    if (unitsError) throw unitsError;
    const sellingUnitId = units.find((unit) => unit.name === dish.yieldUnit)?.id;
    if (!sellingUnitId) throw new Error('Unknown selling unit');

    const dishName = normalizeName(dish.name) || DEFAULT_DISH_NAME;
    const yieldQuantity = parsePositive(dish.yieldQty) ?? 1;
    // A suggestion never becomes her price by itself
    const price = parsePositive(dish.sellingPrice);

    const keptFormats = (dish.extras ? sizeFormats(dish.extras.sizes, yieldQuantity) : extraFormats).map((format) => {
      const unitId = units.find((unit) => unit.name === format.unitName)?.id;
      if (!unitId) throw new Error('Unknown selling unit');
      const quantity = parsePositive(String(format.unitQuantity)) ?? 1;
      return {
        name: sellingFormatName(format.unitName, quantity, dishName),
        selling_unit_id: unitId,
        unit_quantity: quantity,
        selling_price: format.sellingPrice ?? null,
        is_default: false,
      };
    });

    const recipeFields = { name: dishName, target_food_cost_percent: parsePositive(dish.targetPercent) ?? 30 };
    const { data: savedId, error } = await supabase.rpc('save_recipe', {
      p_recipe_id: recipeId,
      p_recipe: recipeId ? recipeFields : { ...recipeFields, description: null, category: DEFAULT_CATEGORY },
      p_ingredients: rows.map((row) => ({
        ingredient_id: idByKey.get(row.key),
        quantity: row.useQuantity,
        unit: row.useUnit,
        ...(row.typed ? { notes: row.typed } : {}),
      })),
      p_formats: [
        {
          name: sellingFormatName(dish.yieldUnit, yieldQuantity, dishName),
          selling_unit_id: sellingUnitId,
          unit_quantity: yieldQuantity,
          selling_price: price,
          is_default: true,
        },
        ...keptFormats,
      ],
    });
    if (error) throw error;
    return { recipeId: savedId, userId };
  } catch (error) {
    if (error instanceof DishSaveError) throw error;
    if (error?.code === '23505') {
      throw new DishSaveError('failed', 'An ingredient with one of these names already exists. Please try again.');
    }
    throw new DishSaveError('failed', 'Couldn’t save this recipe. Please try again.');
  }
}
