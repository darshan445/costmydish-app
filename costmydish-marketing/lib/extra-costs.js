'use client';

// Packaging, labour and overhead of a dish: website-only tables, so the mobile app never sees them.

import { track } from '@/lib/analytics';
import { extrasFromRecord, extrasToRecord, hasExtras } from '@/lib/full-cost';
import { rememberPackaging } from '@/lib/packaging-store';
import { getSupabase } from '@/lib/supabase';

const FIELDS = 'packaging, labour_minutes, labour_hourly_rate, overhead_type, overhead_value';

/** The dish's extra costs in the form shape, or null when it has none. Throws when they can't be loaded. */
export async function loadExtraCosts(recipeId) {
  const { data, error } = await getSupabase().from('recipe_extra_costs').select(FIELDS).eq('recipe_id', recipeId).maybeSingle();
  if (error) throw error;
  return data ? extrasFromRecord(data) : null;
}

/** Extra costs of all the user's dishes: Map of dish id → form shape. Throws when they can't be loaded. */
export async function loadAllExtraCosts() {
  const { data, error } = await getSupabase().from('recipe_extra_costs').select(`recipe_id, ${FIELDS}`);
  if (error) throw error;
  return new Map((data ?? []).map((record) => [record.recipe_id, extrasFromRecord(record)]));
}

/** The hourly rate saved with an earlier dish, or ''. */
export async function loadHourlyRate(userId) {
  try {
    const { data } = await getSupabase().from('web_cost_settings').select('labour_hourly_rate').eq('user_id', userId).maybeSingle();
    return data?.labour_hourly_rate == null ? '' : String(Number(data.labour_hourly_rate));
  } catch {
    return '';
  }
}

/**
 * Saves the extra costs after the dish itself. saved: what the dish had before (null when nothing).
 * startRate: the rate the form opened with; only a rate the user changed becomes the one for new dishes.
 */
export async function saveExtraCosts({ userId, recipeId, extras, saved = null, startRate = '' }) {
  const supabase = getSupabase();
  const record = extrasToRecord(extras);
  const filled = hasExtras(extras);
  if (filled ? saved && JSON.stringify(extrasToRecord(saved)) === JSON.stringify(record) : !saved) return;

  const { error } = filled
    ? await supabase.from('recipe_extra_costs').upsert({ recipe_id: recipeId, user_id: userId, ...record }, { onConflict: 'recipe_id' })
    : await supabase.from('recipe_extra_costs').delete().eq('recipe_id', recipeId);
  if (error) throw error;
  await rememberPackaging(userId, record.packaging);

  if (record.labour_hourly_rate != null && extras.labourRate !== startRate) {
    // Only a convenience for the next dish: this dish already has its rate
    await supabase.from('web_cost_settings').upsert({ user_id: userId, labour_hourly_rate: record.labour_hourly_rate }, { onConflict: 'user_id' });
  }
  track('extra_costs_saved', {
    packaging_count: record.packaging.length,
    has_labour: Boolean(record.labour_minutes && record.labour_hourly_rate),
    has_overhead: Boolean(record.overhead_value),
    overhead_type: record.overhead_type,
    removed: !filled,
    editing: saved != null,
  });
}
