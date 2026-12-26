'use client';

// Packaging, labour, overhead, selling fees and the profit she wants of a dish: website-only tables, so the mobile app never sees them.

import { track } from '@/lib/analytics';
import { extrasFromRecord, extrasToRecord, hasExtras, profitGoal } from '@/lib/full-cost';
import { rememberPackaging } from '@/lib/packaging-store';
import { feesFromRecord } from '@/lib/selling-fees';
import { getSupabase } from '@/lib/supabase';

const FIELDS = 'packaging, labour_minutes, labour_hourly_rate, overhead_type, overhead_value, profit_type, profit_value, sizes, fees';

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

/** What an earlier dish left for the next one, in the form shape: { labourRate, fees to pick from, and profitType with profitValue when she chose a profit }. */
export async function loadCostDefaults(userId) {
  try {
    const { data } = await getSupabase().from('web_cost_settings').select('labour_hourly_rate, profit_type, profit_value, fees').eq('user_id', userId).maybeSingle();
    return {
      labourRate: data?.labour_hourly_rate == null ? '' : String(Number(data.labour_hourly_rate)),
      fees: feesFromRecord(data?.fees),
      ...(data?.profit_type ? { profitType: data.profit_type, profitValue: String(Number(data.profit_value)) } : {}),
    };
  } catch {
    return { labourRate: '', fees: [] };
  }
}

/** Her fees at the market or on Etsy are the same for every recipe, so the next one can take them over in one tap. */
async function rememberFees(userId, fees) {
  if (!fees.length) return;
  await getSupabase().from('web_cost_settings').upsert({ user_id: userId, fees }, { onConflict: 'user_id' }).then(() => {}, () => {});
}

async function rememberGoal(userId, goal, startGoal) {
  if (startGoal === undefined || (goal?.type === startGoal?.type && goal?.value === startGoal?.value)) return;
  // Only a convenience for the next dish: this one has its own
  await getSupabase().from('web_cost_settings').upsert({ user_id: userId, profit_type: goal?.type ?? null, profit_value: goal?.value ?? null }, { onConflict: 'user_id' }).then(() => {}, () => {});
}

/**
 * Saves the extra costs after the dish itself. saved: what the dish had before (null when nothing).
 * startRate, startGoal: the rate and the profit (see profitGoal) the form opened with; only one the user changed is kept for new dishes.
 * startGoal is undefined where no profit can be chosen.
 */
export async function saveExtraCosts({ userId, recipeId, extras, saved = null, startRate = '', startGoal }) {
  const supabase = getSupabase();
  const record = extrasToRecord(extras);
  const goal = profitGoal(extras);
  const filled = hasExtras(extras) || goal != null || record.sizes.length > 0;
  await rememberGoal(userId, goal, startGoal);
  if (filled ? saved && JSON.stringify(extrasToRecord(saved)) === JSON.stringify(record) : !saved) return;

  const { error } = filled
    ? await supabase.from('recipe_extra_costs').upsert({ recipe_id: recipeId, user_id: userId, ...record }, { onConflict: 'recipe_id' })
    : await supabase.from('recipe_extra_costs').delete().eq('recipe_id', recipeId);
  if (error) throw error;
  if (JSON.stringify(record.fees) !== JSON.stringify(saved ? extrasToRecord(saved).fees : [])) await rememberFees(userId, record.fees);
  await rememberPackaging(userId, [...record.packaging, ...record.sizes.flatMap((size) => size.packaging)]);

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
    profit_type: goal?.type ?? null,
    size_count: record.sizes.length,
    fee_count: record.fees.length,
    editing: saved != null,
  });
}
