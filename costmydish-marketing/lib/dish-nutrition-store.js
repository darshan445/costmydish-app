'use client';

// Nutrition of a saved dish: website-only tables, so the mobile app never sees them.

import { track } from '@/lib/analytics';
import { choicesFromRows, linesFromDish, nutritionFingerprint, nutritionSource } from '@/lib/nutrition-recipe';
import { getSupabase } from '@/lib/supabase';

function ensure({ data, error }) {
  if (error) throw error;
  return data;
}

/** { record, rows } for one dish: its recipe_nutrition row or null, and the ingredient_nutrition rows. Throws when they can't be loaded. */
export async function loadDishNutrition(dish) {
  const supabase = getSupabase();
  const ids = [...new Set(linesFromDish(dish).map((line) => line.key))];
  const [record, rows] = await Promise.all([
    supabase.from('recipe_nutrition').select('servings, finished_grams, label, recipe_fingerprint, checked_at, label_made_at').eq('recipe_id', dish.id).maybeSingle().then(ensure),
    ids.length ? supabase.from('ingredient_nutrition').select('ingredient_id, source, fdc_id, per_100g, unit_grams').in('ingredient_id', ids).then(ensure) : [],
  ]);
  return { record, rows: rows ?? [] };
}

/** Another dish or recipe of this account that already has a nutrition label (free accounts: one). id: the one that is open. */
export async function hasOtherLabel(id) {
  const supabase = getSupabase();
  const [rows, unpriced] = await Promise.all([
    supabase.from('recipe_nutrition').select('recipe_id, label_made_at').then(ensure),
    supabase.from('web_light_recipes').select('id, nutrition').is('dish_id', null).then(ensure).catch(() => []),
  ]);
  return (rows ?? []).some((row) => row.recipe_id !== id && row.label_made_at) || (unpriced ?? []).some((row) => row.id !== id && row.nutrition?.record?.label_made_at);
}

/** Everything the list of nutrition facts shows: { records: Map of dish id → row, rows }. */
export async function loadAllNutrition() {
  const supabase = getSupabase();
  const [records, rows] = await Promise.all([
    supabase.from('recipe_nutrition').select('recipe_id, servings, finished_grams, label, recipe_fingerprint, checked_at, label_made_at').then(ensure),
    supabase.from('ingredient_nutrition').select('ingredient_id, source, fdc_id, per_100g, unit_grams').then(ensure),
  ]);
  return { records: new Map((records ?? []).map((row) => [row.recipe_id, row])), rows: rows ?? [] };
}

/** 'none' | 'saved' (no checked label) | 'label' (checked and up to date) | 'changed' (the recipe is different now) */
export function nutritionState(dish, { record, rows }) {
  if (!record) return rows.length ? 'saved' : 'none';
  if (!record.checked_at) return 'saved';
  const source = nutritionSource(dish, choicesFromRows(rows));
  return record.recipe_fingerprint === nutritionFingerprint(source, numbersOf(record)) ? 'label' : 'changed';
}

const numberOrNull = (value) => (value == null ? null : Number(value));
const numbersOf = (record) => ({ servings: numberOrNull(record?.servings), finished: numberOrNull(record?.finished_grams) });

/** The checked label of a dish as printed data { servings, size, grams, facts, layout }, or null when there is none or it is out of date. */
export function currentLabel(dish, loaded) {
  const facts = loaded.record?.label?.facts;
  return facts && nutritionState(dish, loaded) === 'label' ? { ...facts, layout: loaded.record.label.layout ?? 'vertical' } : null;
}

/**
 * Saves ingredient choices first, the dish last: when anything fails, its check doesn't count as done.
 * rows: { ingredientId: row } only for ingredients that changed · next: { servings, finished_grams, label, recipe_fingerprint, checked_at, label_made_at }
 */
export async function saveDishNutrition({ userId, dishId, rows, next }) {
  const supabase = getSupabase();
  const entries = Object.entries(rows);
  if (entries.length) {
    ensure(await supabase.from('ingredient_nutrition').upsert(entries.map(([id, row]) => ({ ingredient_id: id, user_id: userId, ...row })), { onConflict: 'ingredient_id' }));
  }
  ensure(await supabase.from('recipe_nutrition').upsert({ recipe_id: dishId, user_id: userId, ...next }, { onConflict: 'recipe_id' }));
  track('dish_nutrition_saved', { ingredient_count: entries.length, checked: Boolean(next.checked_at), label: Boolean(next.label_made_at) });
}
