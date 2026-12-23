'use client';

// The wholesale price of a dish: a website-only table, so the mobile app never sees it.

import { track } from '@/lib/analytics';
import { getSupabase } from '@/lib/supabase';

const table = () => getSupabase().from('web_dish_prices');

/** The dish's wholesale price as a number, or null when it has none. Throws when it can't be loaded. */
export async function loadWholesale(recipeId) {
  const { data, error } = await table().select('wholesale_price').eq('recipe_id', recipeId).maybeSingle();
  if (error) throw error;
  return data ? Number(data.wholesale_price) : null;
}

/** Map of dish id → wholesale price. Empty when they can't be loaded, because quotes work without them; strict: throws instead. */
export async function loadAllWholesale({ strict = false } = {}) {
  const { data, error } = await table().select('recipe_id, wholesale_price');
  if (error && strict) throw error;
  return new Map((error ? [] : data ?? []).map((row) => [row.recipe_id, Number(row.wholesale_price)]));
}

/** price: null takes it away. */
export async function saveWholesale({ userId, recipeId, price }) {
  const { error } = price == null
    ? await table().delete().eq('recipe_id', recipeId)
    : await table().upsert({ recipe_id: recipeId, user_id: userId, wholesale_price: price }, { onConflict: 'recipe_id' });
  if (error) throw error;
  track('wholesale_price_saved', { removed: price == null });
}
