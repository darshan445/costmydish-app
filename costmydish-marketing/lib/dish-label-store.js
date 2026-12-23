'use client';

// The label of a saved dish: website-only tables, so the mobile app never sees them.

import { track } from '@/lib/analytics';
import { labelRecord } from '@/lib/dish-label';
import { loadQuoteBusiness } from '@/lib/quote-store';
import { getSupabase } from '@/lib/supabase';

function ensure({ data, error }) {
  if (error) throw error;
  return data;
}

/** The label holds more text than the table takes. */
export class LabelTooLongError extends Error {}

/** { record, madeOf } for one dish. Throws when they can't be loaded. */
export async function loadDishLabel(dish) {
  const supabase = getSupabase();
  const ids = [...new Set((dish.recipe_ingredients ?? []).map((row) => row.ingredient?.id).filter(Boolean))];
  const [record, info] = await Promise.all([
    supabase.from('recipe_labels').select('label, recipe_fingerprint, checked_at').eq('recipe_id', dish.id).maybeSingle().then(ensure),
    ids.length ? supabase.from('ingredient_label_info').select('ingredient_id, made_of').in('ingredient_id', ids).then(ensure) : [],
  ]);
  return { record, madeOf: Object.fromEntries((info ?? []).map((row) => [row.ingredient_id, row.made_of])) };
}

/** Business name, address and home-kitchen wording, or null when nothing is saved yet. Without a business here, the one typed on a quote, until something else is typed on a label. */
export async function loadLabelSettings(userId) {
  const own = ensure(await getSupabase().from('web_label_settings').select('business, home_kitchen, statement').eq('user_id', userId).maybeSingle());
  if (own?.business) return own;
  const quote = await loadQuoteBusiness(userId).catch(() => null);
  return quote?.details ? { ...own, business: quote.details } : own;
}

export async function saveLabelSettings(userId, settings, before) {
  if (JSON.stringify(settings) === JSON.stringify(before)) return;
  ensure(await getSupabase().from('web_label_settings').upsert({ user_id: userId, ...settings }, { onConflict: 'user_id' }));
}

/** Everything the list of labels shows: { records: Map of dish id → row, madeOf }. */
export async function loadAllLabels() {
  const supabase = getSupabase();
  const [records, info] = await Promise.all([
    supabase.from('recipe_labels').select('recipe_id, label, recipe_fingerprint, checked_at').then(ensure),
    supabase.from('ingredient_label_info').select('ingredient_id, made_of').then(ensure),
  ]);
  return { records: new Map((records ?? []).map((row) => [row.recipe_id, row])), madeOf: Object.fromEntries((info ?? []).map((row) => [row.ingredient_id, row.made_of])) };
}

/**
 * Saves what the form holds. before: the labelRecord of what is stored now, so only what changed is written.
 * The label goes last: when anything fails, its recipe check doesn't count as done.
 */
export async function saveDishLabel({ userId, dish, values, before }) {
  const supabase = getSupabase();
  const next = labelRecord(dish, values);
  if (next.tooLong) throw new LabelTooLongError();
  const info = Object.entries(next.madeOf).filter(([id, value]) => value !== (before.madeOf[id] ?? ''));
  if (info.length) {
    ensure(await supabase.from('ingredient_label_info').upsert(info.map(([id, value]) => ({ ingredient_id: id, user_id: userId, made_of: value })), { onConflict: 'ingredient_id' }));
  }
  await saveLabelSettings(userId, next.settings, before.settings);
  ensure(await supabase.from('recipe_labels').upsert({
    recipe_id: dish.id,
    user_id: userId,
    label: next.label,
    recipe_fingerprint: next.confirmed ? next.fingerprint : null,
    checked_at: next.confirmed ? new Date().toISOString() : null,
  }, { onConflict: 'recipe_id' }));
  track('dish_label_saved', { ingredient_count: values.rows.length, confirmed: next.confirmed, sheet: values.sheetId });
  return next;
}
