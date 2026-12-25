'use client';

// Stock counts: website-only tables, so the mobile app never sees them. Nothing else depends on them loading.

import { track } from '@/lib/analytics';
import { nameKey, normalizeName } from '@/lib/library-match';
import { afterSaving, readPending, writePending } from '@/lib/stock-pending';
import { getSupabase } from '@/lib/supabase';

function ensure({ data, error }) {
  if (error) throw error;
  return data;
}

const numberOrNull = (value) => (value == null ? null : Number(value));

/** Map of ingredient id → { quantity, unit, low_level, counted_at }. Throws when it can't be loaded. */
export async function loadStock() {
  const rows = ensure(await getSupabase().from('ingredient_stock').select('ingredient_id, quantity, unit, low_level, counted_at')) ?? [];
  return new Map(rows.map(({ ingredient_id: id, ...entry }) => [id, { ...entry, quantity: numberOrNull(entry.quantity), low_level: numberOrNull(entry.low_level) }]));
}

/** What can be counted: the Library without the person's own recipes, because making a batch takes their ingredients off the shelf. */
export async function loadStockItems() {
  const [items, made] = await Promise.all([
    getSupabase().from('ingredients').select('id, name, purchase_price, purchase_quantity, purchase_unit, waste_percent').eq('is_archived', false).order('name').then(ensure),
    getSupabase().from('web_made_ingredients').select('ingredient_id').then(ensure),
  ]);
  const own = new Set((made ?? []).map((row) => row.ingredient_id));
  return (items ?? []).filter((item) => !own.has(item.id));
}

/** entries: { ingredientId: { quantity, unit, low_level, counted_at } } */
export async function saveStock(userId, entries) {
  const rows = Object.entries(entries).map(([id, { quantity, unit, low_level, counted_at }]) => ({ ingredient_id: id, user_id: userId, quantity, unit, low_level, counted_at }));
  if (rows.length) ensure(await getSupabase().from('ingredient_stock').upsert(rows, { onConflict: 'ingredient_id' }));
}

/**
 * Saves the counts waiting in this browser. Returns { waiting, saved }: the entries still not saved (the connection is down)
 * and the ones that went through. Counts of an ingredient deleted somewhere else are dropped, or they would block the rest for ever.
 */
export async function flushPending(userId) {
  let sent = readPending(userId);
  if (Object.keys(sent).length === 0) return { waiting: {}, saved: {} };
  try {
    try {
      await saveStock(userId, sent);
    } catch (error) {
      if (!['23503', '42501'].includes(error?.code)) throw error;
      const known = new Set((await loadStockItems()).map((item) => item.id));
      const gone = Object.fromEntries(Object.entries(sent).filter(([id]) => !known.has(id)));
      if (Object.keys(gone).length === 0) throw error;
      writePending(userId, afterSaving(readPending(userId), gone));
      sent = Object.fromEntries(Object.entries(sent).filter(([id]) => known.has(id)));
      await saveStock(userId, sent);
    }
  } catch {
    return { waiting: readPending(userId), saved: {} };
  }
  const waiting = afterSaving(readPending(userId), sent);
  writePending(userId, waiting);
  return { waiting, saved: sent };
}

/** One saved count per day: counting again that day replaces it. count: from snapshot(). */
export async function saveCount(userId, count) {
  ensure(await getSupabase().from('stock_counts').upsert({ user_id: userId, ...count }, { onConflict: 'user_id,counted_on' }));
  track('stock_count_finished', { item_count: count.items.length });
}

/** Saved counts without their items, newest first. */
export async function loadCounts() {
  return ensure(await getSupabase().from('stock_counts').select('id, counted_on, total_value').order('counted_on', { ascending: false })) ?? [];
}

export async function loadCountItems(id) {
  const row = ensure(await getSupabase().from('stock_counts').select('items').eq('id', id).maybeSingle());
  return Array.isArray(row?.items) ? row.items : [];
}

/**
 * Saves a count made without an account: new ingredients go into the Library, then the counts.
 * rows: [{ name, price, packQty, packUnit, libraryId, entry }], libraryId null for a new ingredient.
 */
export async function importCount(userId, rows) {
  const supabase = getSupabase();
  const fresh = rows.filter((row) => !row.libraryId);
  const ids = new Map();
  if (fresh.length) {
    const created = ensure(await supabase.from('ingredients').insert(fresh.map((row) => ({
      user_id: userId, category_id: null, name: normalizeName(row.name), purchase_price: row.price, purchase_quantity: row.packQty, purchase_unit: row.packUnit, waste_percent: 0, notes: null,
    }))).select('id, name'));
    for (const item of created) ids.set(nameKey(item.name), item.id);
  }
  await saveStock(userId, Object.fromEntries(rows.map((row) => [row.libraryId ?? ids.get(nameKey(row.name)), row.entry])));
  track('stock_count_imported', { item_count: rows.length, new_count: fresh.length });
}
