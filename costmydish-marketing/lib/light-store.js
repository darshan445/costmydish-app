'use client';

// Recipes without prices: a website-only table, so they never show up as dishes, here or in the mobile app.

import { track } from '@/lib/analytics';
import { labelRecord, labelStart } from '@/lib/dish-label';
import { LabelTooLongError, loadDishLabel, loadLabelSettings, saveDishLabel, saveLabelSettings } from '@/lib/dish-label-store';
import { loadDishNutrition, saveDishNutrition } from '@/lib/dish-nutrition-store';
import { loadDish } from '@/lib/dashboard-data';
import { jsonbSize } from '@/lib/jsonb-size';
import { carriedLabel, carriedNutrition, sharesIngredients, tidyLightRows } from '@/lib/light-recipe';
import { getSupabase } from '@/lib/supabase';

const FIELDS = 'id, name, rows, label, nutrition, dish_id, created_at, updated_at';
const table = () => getSupabase().from('web_light_recipes');

function ensure({ data, error }) {
  if (error) throw error;
  return data;
}

/** The plan's number of recipes without prices is used up. */
export class LightLimitError extends Error {}

/** Recipes that haven't become a dish, the last changed first. */
export async function loadLightRecipes() {
  return ensure(await table().select(FIELDS).is('dish_id', null).order('updated_at', { ascending: false })) ?? [];
}

export async function loadLightRecipe(id) {
  return ensure(await table().select(FIELDS).eq('id', id).maybeSingle());
}

/** id: null for a new one. Returns the id. */
export async function saveLightRecipe({ id = null, name, rows }) {
  const values = { name: name.trim().slice(0, 120), rows: tidyLightRows(rows) };
  if (id) {
    ensure(await table().update(values).eq('id', id));
    return id;
  }
  const { data, error } = await table().insert(values).select('id').single();
  if (error?.message?.includes('plan_limit_light_recipes')) throw new LightLimitError();
  if (error) throw error;
  track('unpriced_recipe_saved', { ingredient_count: values.rows.length });
  return data.id;
}

export async function deleteLightRecipe(id) {
  ensure(await table().delete().eq('id', id));
}

/** Same call as saveDishLabel. "Made of" stays with the recipe, because its ingredients aren't in the Library. */
export async function saveLightLabel({ userId, dish, values, before }) {
  const next = labelRecord(dish, values);
  const label = { label: next.label, madeOf: next.madeOf, recipe_fingerprint: next.confirmed ? next.fingerprint : null, checked_at: next.confirmed ? new Date().toISOString() : null };
  if (next.tooLong || jsonbSize(label) > 32000) throw new LabelTooLongError();
  await saveLabelSettings(userId, next.settings, before.settings);
  ensure(await table().update({ label }).eq('id', dish.id));
  track('dish_label_saved', { ingredient_count: values.rows.length, confirmed: next.confirmed, sheet: values.sheetId, unpriced: true });
  return next;
}

/** Same call as saveDishNutrition. */
export async function saveLightNutrition({ dishId, all, next }) {
  ensure(await table().update({ nutrition: { record: next, rows: all.map(({ ingredient_id, source, fdc_id, per_100g, unit_grams }) => ({ ingredient_id, source, fdc_id, per_100g, unit_grams })) } }).eq('id', dishId));
  track('dish_nutrition_saved', { ingredient_count: all.length, checked: Boolean(next.checked_at), label: Boolean(next.label_made_at), unpriced: true });
}

/**
 * The recipe got prices and is a dish now: its label and nutrition move to the dish, then the recipe is linked and leaves the lists.
 * Linking is last, so after an error this can run again. Returns false when the dish is something else.
 */
export async function moveToDish(id, dishId) {
  const recipe = await loadLightRecipe(id);
  if (!recipe) return false;
  if (recipe.dish_id) return recipe.dish_id === dishId;
  const dish = await loadDish(dishId);
  if (!sharesIngredients(recipe, dish)) return false;
  const { data: { session } } = await getSupabase().auth.getSession();
  const userId = session.user.id;
  const [saved, settings, nutrition] = await Promise.all([loadDishLabel(dish), loadLabelSettings(userId), loadDishNutrition(dish)]);
  const values = saved.record ? null : carriedLabel(recipe, dish, { madeOf: saved.madeOf, settings });
  if (values) await saveDishLabel({ userId, dish, values, before: labelRecord(dish, labelStart(dish, { madeOf: saved.madeOf, settings }).values) });
  const facts = nutrition.record ? null : carriedNutrition(recipe, dish, nutrition.rows);
  if (facts) await saveDishNutrition({ userId, dishId, ...facts });
  ensure(await table().update({ dish_id: dishId }).eq('id', id));
  track('unpriced_recipe_priced', { had_label: Boolean(values), had_nutrition: Boolean(facts) });
  return true;
}
