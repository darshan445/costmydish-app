'use client';

// Packaging saved once: a website-only table, so the mobile app never sees it.

import { track } from '@/lib/analytics';
import { newPackaging } from '@/lib/packaging';
import { getSupabase } from '@/lib/supabase';

const FAILED = 'Couldn’t save this packaging. Please try again.';

/** The person's packaging by name. Throws when it can't be loaded. */
export async function loadPackaging() {
  const { data, error } = await getSupabase().from('web_packaging').select('id, name, cost, pack_price, pack_quantity').order('name');
  if (error) throw error;
  return data ?? [];
}

/** values: { name, cost, pack_price, pack_quantity }. id null adds it. Throws an Error with a message for the person. A changed price also changes the dishes that follow it. */
export async function savePackaging(userId, id, values) {
  const table = getSupabase().from('web_packaging');
  const { error } = id ? await table.update(values).eq('id', id) : await table.insert({ user_id: userId, ...values });
  if (error) throw new Error(error.code === '23505' ? `You already have packaging named “${values.name}”.` : FAILED);
  track('packaging_saved', { editing: Boolean(id), has_pack: values.pack_quantity > 1 });
}

/** The dishes keep the cost they have. */
export async function deletePackaging(id) {
  const { error } = await getSupabase().from('web_packaging').delete().eq('id', id);
  if (error) throw new Error('Couldn’t delete this packaging. Please try again.');
}

/** Packaging typed on a dish is there for the next one. Only a convenience: the dish has it already, so an error doesn't matter. */
export async function rememberPackaging(userId, record) {
  try {
    const fresh = record.length ? newPackaging(record, await loadPackaging()) : [];
    if (fresh.length) await getSupabase().from('web_packaging').insert(fresh.map((row) => ({ user_id: userId, ...row })));
  } catch {
    // It can be typed again
  }
}
