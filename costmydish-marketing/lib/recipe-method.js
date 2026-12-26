'use client';

// The steps and the photo of a recipe: a website-only table, so the mobile app never sees it.

import { getSupabase } from '@/lib/supabase';

const table = () => getSupabase().from('web_recipe_method');

/** { steps, photo }: text with a step per line, and a data URL or null. Throws when it can't be loaded. */
export async function loadMethod(recipeId) {
  const { data, error } = await table().select('steps, photo').eq('recipe_id', recipeId).maybeSingle();
  if (error) throw error;
  return { steps: data?.steps ?? '', photo: data?.photo ?? null };
}

/** The steps alone, for the form: a photo is much bigger. */
export async function loadSteps(recipeId) {
  const { data, error } = await table().select('steps').eq('recipe_id', recipeId).maybeSingle();
  if (error) throw error;
  return data?.steps ?? '';
}

/** Steps of every recipe: Map of recipe id → { steps, photo }. photos: with the pictures, which are much bigger. */
export async function loadAllMethods({ photos = false } = {}) {
  const { data, error } = await table().select(photos ? 'recipe_id, steps, photo' : 'recipe_id, steps');
  if (error) throw error;
  return new Map((data ?? []).map((row) => [row.recipe_id, { steps: row.steps ?? '', photo: row.photo ?? null }]));
}

/** patch: { steps }, { photo } or { category }; the others stay. category null: worked out from the name again. */
export async function saveMethod(userId, recipeId, patch) {
  const { error } = await table().upsert({ recipe_id: recipeId, user_id: userId, ...patch }, { onConflict: 'recipe_id' });
  if (error) throw error;
}

/** The categories she made or picked before, by name. */
export async function loadOwnCategories() {
  const { data } = await table().select('category');
  return [...new Set((data ?? []).map((row) => row.category).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}
